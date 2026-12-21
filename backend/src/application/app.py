import logging
import os
import secrets
import threading
from flask import Flask, request, jsonify, Response, send_from_directory
from werkzeug.security import safe_join
from flask_cors import CORS
from werkzeug.exceptions import RequestEntityTooLarge
from src.application.art_exhibitor import ArtExhibitor
from src.application.events import ChangeFeed
from src.application.network import bind_host, cors_origins, is_remote
from src.application.validation import (
    MAX_COLLECTIONS,
    ValidationError,
    validate_collection_changes,
    validate_new_collection,
    validate_settings,
    validate_show_now,
    validate_wallet,
)
from src.storage.store import Store
from src.utils.setup_env import OPENSEA_API_KEY

logging.basicConfig(level=logging.INFO)

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
DEFAULT_DB_PATH = os.path.join(BACKEND_DIR, "data", "art_exhibitor.db")
# The built page, served at / (see frontend() below).
FRONTEND_BUILD = os.getenv(
    "ART_EXHIBITOR_FRONTEND", os.path.join(os.path.dirname(BACKEND_DIR), "frontend", "build"))

# No Flask static folder: the page's files are served by frontend() below.
app = Flask(__name__, static_folder=None)
# Requests are small JSON documents; refuse anything large.
app.config["MAX_CONTENT_LENGTH"] = 256 * 1024

# Pages allowed to call the API from a browser: this computer only, or also other
# devices on the network in remote mode (see network.py).
CORS_ORIGINS = cors_origins()
CORS(app, resources={r"/api/*": {"origins": CORS_ORIGINS}})

# Wallets, display settings and collections are stored in SQLite.
_store = Store(os.getenv("ART_EXHIBITOR_DB", DEFAULT_DB_PATH))
_art_exhibitor = ArtExhibitor(api_key=OPENSEA_API_KEY, store=_store)
# Open pages listen to this to show changes made on another device right away.
_changes = ChangeFeed()
# The last NFT someone asked to see right away. Not saved: it's a one-time request.
_show_now = None
# How often the NFT lists are fetched again, to follow what was bought and sold.
REFRESH_SECONDS = 60 * 60


@app.after_request
def announce_change(response: Response) -> Response:
    """Every successful write changes the setup, so tell the open pages."""
    if request.method in ("POST", "PATCH", "DELETE") and response.status_code < 300:
        _changes.publish()
    return response


@app.errorhandler(ValidationError)
def handle_validation_error(error: ValidationError):
    return jsonify({"error": str(error)}), 400


@app.errorhandler(RequestEntityTooLarge)
def handle_too_large(_error):
    return jsonify({"error": "Request body is too large"}), 413


def _json_body():
    data = request.get_json(silent=True)
    if data is None:
        raise ValidationError("Expected a JSON body")
    return data


# ---- state ---------------------------------------------------------------------------

@app.route('/api/state', methods=['GET'])
def get_state() -> Response:
    """Everything the frontend needs on load: wallets, display settings and collections.
    The NFTs themselves come from /api/nfts; nftsVersion changes when they do."""
    return jsonify({
        "wallets": _art_exhibitor.get_wallets(),
        "settings": _store.get_settings(),
        "collections": _store.list_collections(),
        "showNow": _show_now,
        "nftsVersion": _art_exhibitor.nfts_version,
    }), 200


@app.route('/api/events', methods=['GET'])
def get_events() -> Response:
    """Server-Sent Events: a "change" event each time the setup is saved."""
    return Response(_changes.stream(), mimetype="text/event-stream", headers={"Cache-Control": "no-cache"})


# ---- wallets and NFTs ----------------------------------------------------------------

@app.route('/api/nfts', methods=['GET'])
def get_nfts() -> Response:
    """
    Endpoint to retrieve NFTs for a specific wallet.
    Query Parameters:
        wallet (str): The wallet address to fetch NFTs for.
    Returns:
        Response: A JSON response containing the list of NFTs and a 200 OK status code,
                  or an error message with a 400 or 500 status code.
    """
    wallet = request.args.get('wallet')
    if not wallet:
        return jsonify({"error": "Wallet address is required"}), 400 # Bad request
    wallet = validate_wallet(wallet)

    try:
        nfts = _art_exhibitor.get_nfts(wallet)
        nft_data = [nft.to_dict() for nft in nfts]

        return jsonify(nft_data), 200 # OK
    except Exception as e:
        logging.exception(f"Exception in /api/nfts:")
        return jsonify({"error": str(e)}), 500 # Internal server error

@app.route('/api/wallets', methods=['GET'])
def get_wallets() -> Response:
    """
    Endpoint to retrieve a list of wallets.

    Returns:
        Response: A JSON response containing the list of wallets and a 200 OK status code.
    """
    wallets = _art_exhibitor.get_wallets()
    return jsonify(wallets), 200 # OK

@app.route('/api/wallets', methods=['POST'])
def add_wallet() -> Response:
    """Adds a wallet: {"address": "0x…"}. Its NFTs are fetched first, so only
    wallets OpenSea knows are stored. 201 when added, 200 if already tracked."""
    body = _json_body()
    address = validate_wallet(body.get("address") if isinstance(body, dict) else None)
    if address.lower() in (w.lower() for w in _art_exhibitor.get_wallets()):
        return jsonify({"address": _art_exhibitor.add_wallet(address)}), 200
    try:
        _art_exhibitor.get_nfts(address)
    except Exception as e:
        logging.exception("Exception in POST /api/wallets:")
        return jsonify({"error": f"Couldn't load the NFTs of this wallet: {e}"}), 502
    return jsonify({"address": _art_exhibitor.add_wallet(address)}), 201

@app.route('/api/wallets/<wallet>', methods=['DELETE'])
def delete_wallet(wallet) -> Response:
    """
    Delete a wallet from the ArtExhibitor system.

    Args:
        wallet (str): The wallet address to be removed.

    Returns:
        Empty response with HTTP 204 status code if successful,
        or 404 if the wallet was not found.
    """
    try:
        removed = _art_exhibitor.remove_wallet(wallet)
        if not removed:
            return jsonify({"error": "Wallet not found"}), 404
        return '', 204  # No content
    except Exception as e:
        logging.exception(f"Exception in /api/wallets/<wallet>:")
        return jsonify({"error": str(e)}), 500


@app.route('/api/refresh', methods=['POST'])
def refresh_nfts() -> Response:
    """Fetches every wallet's NFTs again, now. A wallet that fails keeps the NFTs it had."""
    return jsonify({"failed": _art_exhibitor.refresh_nfts()}), 200

def refresh_regularly(stop: threading.Event, every: float = REFRESH_SECONDS) -> None:
    """Refreshes the NFT lists until `stop` is set, telling the open pages when one changed."""
    while not stop.wait(every):
        before = _art_exhibitor.nfts_version
        _art_exhibitor.refresh_nfts()
        if _art_exhibitor.nfts_version != before:
            _changes.publish()


# ---- display settings ----------------------------------------------------------------

@app.route('/api/settings', methods=['GET'])
def get_settings() -> Response:
    return jsonify(_store.get_settings()), 200

@app.route('/api/settings', methods=['PATCH'])
def update_settings() -> Response:
    """Partial update, e.g. {"interval": 5000}, {"background": "#000000"} or {"details": {"date": false}}."""
    return jsonify(_store.update_settings(validate_settings(_json_body()))), 200


# ---- show an NFT now -------------------------------------------------------------------

@app.route('/api/show-now', methods=['POST'])
def show_now() -> Response:
    """Asks the displays to jump to an NFT: {"key": "0x…:1", "collection": "<id>" or null}.
    The new id tells them it's a new request, even for the same NFT as before."""
    global _show_now
    _show_now = {"id": secrets.token_hex(6), **validate_show_now(_json_body())}
    return jsonify(_show_now), 200


# ---- collections ---------------------------------------------------------------------

@app.route('/api/collections', methods=['GET'])
def list_collections() -> Response:
    return jsonify(_store.list_collections()), 200

@app.route('/api/collections', methods=['POST'])
def create_collection() -> Response:
    """Creates {"id"?, "name", "enabled"?, "items"?}; appended at the end of the list."""
    collection = validate_new_collection(_json_body())
    if _store.count_collections() >= MAX_COLLECTIONS:
        return jsonify({"error": f"At most {MAX_COLLECTIONS} collections are allowed"}), 400
    try:
        return jsonify(_store.create_collection(collection)), 201
    except KeyError:
        return jsonify({"error": "A collection with this id already exists"}), 409

@app.route('/api/collections/<collection_id>', methods=['PATCH'])
def update_collection(collection_id) -> Response:
    """Partial update of name / enabled / items."""
    current = _store.get_collection(collection_id)
    if current is None:
        return jsonify({"error": "Collection not found"}), 404
    changes = validate_collection_changes(_json_body(), current["items"])
    return jsonify(_store.update_collection(collection_id, changes)), 200

@app.route('/api/collections/<collection_id>', methods=['DELETE'])
def delete_collection(collection_id) -> Response:
    if not _store.delete_collection(collection_id):
        return jsonify({"error": "Collection not found"}), 404
    return '', 204


@app.route('/api/')
def home() -> Response:
    """ Home endpoint to check if the ArtExhibitor is running.
    Returns:
        Response: A simple message indicating the service is running with a 200 OK status code.
    """
    # This endpoint can be used to check if the service is running
    return "ArtExhibitor is running!", 200 # OK


# ---- the page --------------------------------------------------------------------------
# The built frontend (`npm run build` in frontend/, which start.py runs when needed) is
# served from here, so the page and the API share one address: http://localhost:5001.

@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def frontend(path: str) -> Response:
    """Serves a file of the built page, or the page itself for any other address."""
    if path == 'api' or path.startswith('api/'):
        return jsonify({"error": "Not found"}), 404
    index = os.path.join(FRONTEND_BUILD, 'index.html')
    if not os.path.isfile(index):
        return Response(
            "The page hasn't been built yet. Start Art Exhibitor with: python3 start.py\n"
            "(or build it with: cd frontend && npm run build)\n",
            status=503, mimetype="text/plain")
    if path and os.path.isfile(safe_join(FRONTEND_BUILD, path) or ''):
        response = send_from_directory(FRONTEND_BUILD, path)
        # Vite puts a hash of the content in these names: a new build means new names.
        if path.startswith('assets/'):
            response.headers['Cache-Control'] = 'public, max-age=31536000, immutable'
        return response
    response = send_from_directory(FRONTEND_BUILD, 'index.html')
    # Always check for a newer build, so an update shows on the next reload.
    response.headers['Cache-Control'] = 'no-cache'
    return response

if __name__ == '__main__':
    # Localhost only, unless remote mode or FLASK_HOST says otherwise. Debug mode (and
    # the Werkzeug interactive debugger) is opt-in via FLASK_DEBUG=1 and must never be
    # exposed on a network interface.
    debug = os.getenv("FLASK_DEBUG", "0").lower() in ("1", "true", "yes")
    host = bind_host()
    if debug and host not in ("127.0.0.1", "localhost"):
        raise SystemExit("Refusing to start: FLASK_DEBUG with FLASK_HOST exposed to the network allows remote code execution.")
    if is_remote():
        logging.info("Remote mode: devices on this network can use the API (there is no login).")
    # In debug mode Werkzeug runs this file twice; only the second process serves requests.
    if not debug or os.getenv("WERKZEUG_RUN_MAIN") == "true":
        threading.Thread(target=refresh_regularly, args=(threading.Event(),), daemon=True).start()
    app.run(host=host, port=5001, debug=debug)
