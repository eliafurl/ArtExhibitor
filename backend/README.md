# Art Exhibitor — Backend

Flask API that fetches NFTs owned by Ethereum wallets from the OpenSea v2 API and serves them to the frontend. It also serves the built frontend itself, so the page and the API share one address.

---

## Running

From the `backend/` directory, with the virtual environment active:

```bash
python -m src.application.app
```

The server listens on `http://127.0.0.1:5001`. The API is under `/api/`; every other address serves the built frontend from `frontend/build/` (made by `npm run build` in `frontend/`, which `python3 start.py` runs when the frontend's files change). Until it's built, the page says how to build it. Files under `/assets/` have a content hash in their name and are cached by browsers for a year; the page itself is always checked for a newer build.

The page and the API share the same address, so browsers need no CORS for them. CORS still allows `/api/*` from `http://localhost:3000` by default, for a frontend run elsewhere with `VITE_API_URL` (see `frontend/README.md`).

Wallets, display settings and collections are saved in an SQLite database, `backend/data/art_exhibitor.db` by default, so they survive restarts. The folder is created on first start and is ignored by git. NFT data isn't saved: it's fetched from OpenSea again after a restart, so it stays current.

### Editing from other devices (e.g. a phone)

The API has **no login**: anyone who can reach it can change wallets, settings and collections. To allow other devices on your network, start it in remote mode (`python3 start.py --remote` from the project root does this for you):

```bash
ART_EXHIBITOR_REMOTE=1 python -m src.application.app
```

In remote mode the server listens on every network interface, so a phone opens the page and the API at `http://<computer-ip>:5001`. CORS also accepts pages opened from a private network address on port 3000 (`192.168.x.x`, `10.x.x.x`, `172.16–31.x.x`, or a `.local` name). `FLASK_HOST` and `CORS_ORIGINS` still override this if needed.

The server refuses to start when `FLASK_DEBUG` is on and `FLASK_HOST` isn't local: the debugger would let anyone on the network run code.

### Configuration

Values are read from a `.env` file (see the root README) or from the environment.

| Variable          | Required | Description |
|-------------------|----------|-------------|
| `OPENSEA_API_KEY` | Yes      | OpenSea API key, sent as the `x-api-key` header. |
| `TEST_WALLET_1`   | Yes      | Wallet with NFTs, used by the live-API tests. |
| `TEST_WALLET_2`   | Yes      | Second wallet, used by the live-API tests. |
| `FLASK_DEBUG`     | No       | `1` to enable Flask debug mode. Off by default. |
| `ART_EXHIBITOR_REMOTE` | No  | `1` to let other devices on the network use the API (see above). Off by default. |
| `FLASK_HOST`      | No       | Interface to bind. Defaults to `127.0.0.1`, or `0.0.0.0` in remote mode. Refused with `FLASK_DEBUG=1` unless local. |
| `CORS_ORIGINS`    | No       | Comma-separated browser origins allowed to call the API. Defaults to `http://localhost:3000` and `http://127.0.0.1:3000`; remote mode adds private network addresses. |
| `ART_EXHIBITOR_DB` | No      | Path of the SQLite database. Defaults to `backend/data/art_exhibitor.db`. Tests use a temporary file. |
| `ART_EXHIBITOR_FRONTEND` | No | Folder of the built frontend to serve. Defaults to `frontend/build`. |

### Tests

```bash
./run_tests.sh
# or
pytest --cov=src --cov-report=term-missing
```

`tests/test_real_data.py` and `TestAPIClient.test_real_data` call the live OpenSea API and need a valid `OPENSEA_API_KEY`. To run only the offline tests:

```bash
pytest --ignore=tests/test_real_data.py -k "not test_real_data"
```

---

## Architecture

```
app.py (Flask routes) → ArtExhibitor → NFTFetcher → APIClient → OpenSea v2
   │  │                     │             ↓
   │  │                     ↓        NFTMetadata
   │  └──────────────────→ Store (SQLite: wallets, settings, collections)
   └→ validation.py (checks every input)
```

### `ArtExhibitor` — `src/application/art_exhibitor.py`

Tracks wallets and caches their NFTs. Wallets are saved through the `Store` and reloaded on start; NFT data is cached in memory only. Addresses are matched case-insensitively and kept as first entered.

- **Attributes**
  - `wallets`: tracked wallet addresses, in the order they were added.
  - `nft_data`: maps a wallet address to its cached list of `NFTMetadata`.
  - `fetcher`: the `NFTFetcher` used to load NFTs.
- **Methods**
  - `get_nfts(address)`: returns the wallet's NFTs. On a cache miss it fetches **only that wallet**, and the wallet is tracked only if the fetch succeeds. Later calls return the cached list.
  - `add_wallet(address)`: tracks a wallet without fetching. Duplicates are ignored.
  - `remove_wallet(address)`: stops tracking a wallet and drops its cache. Returns `False` if the wallet wasn't tracked.
  - `get_wallets()`: returns the tracked wallets.
  - `refresh_wallet(address)`: re-fetches one wallet, updates its cache and returns whether its list changed.
  - `refresh_nfts()`: re-fetches every tracked wallet. One that fails keeps the NFTs it had; returns the wallets that failed. The server calls it every hour.
  - `nfts_version`: changes whenever a refresh finds a different list.

### `NFTFetcher` — `src/services/nft_fetcher.py`

- `fetch_nfts(wallet)`: gets the raw NFTs from `APIClient` and converts each one with `NFTMetadata.from_api_response`.

### `APIClient` — `src/services/api_client.py`

Low-level HTTP client for `GET /chain/ethereum/account/{wallet}/nfts`.

- **Constructor**: `APIClient(base_url="https://api.opensea.io/api/v2", api_key="", timeout=10.0)`
- `get_assets(wallet)`: returns `{"nfts": [...]}` with **all** of the wallet's NFTs.
  - **Pagination**: requests 200 NFTs per page (`PAGE_LIMIT`) and follows the `next` cursor. Stops after `MAX_PAGES` (50) pages and logs a warning.
  - **Timeouts**: each request times out after `timeout` seconds.
  - **Retries**: rate limits (HTTP 429) and timeouts are retried with exponential backoff (1 s, 2 s), up to `MAX_ATTEMPTS` (3) per page.
  - **Errors**: other HTTP errors raise `requests.exceptions.HTTPError` immediately.
- Only Ethereum mainnet is supported.

### `NFTMetadata` — `src/models/nft_metadata.py`

| Attribute          | OpenSea v2 source                                | Default when missing or `null` |
|--------------------|--------------------------------------------------|--------------------------------|
| `name`             | `name`                                           | `"Unknown"` |
| `description`      | `description`                                    | `""` |
| `image_url`        | `image_url`, falling back to `display_image_url` | `""` |
| `contract_address` | `contract`                                       | `""` |
| `token_id`         | `identifier`                                     | `""` |

- `from_api_response(data)`: builds an instance from one OpenSea v2 NFT object.
- `to_dict()`: serializes the attributes above for JSON responses.

The wallet endpoint doesn't return an artist or creator name, so the API doesn't provide one.

---

### `Store` — `src/storage/store.py`

SQLite storage (standard library only). Tables: `wallets`, `settings` (JSON values), `collections` and `collection_items` (ordered NFT keys, deleted with their collection). A lock serialises access from Flask's request threads.

### Validation — `src/application/validation.py`

Every write is checked before it's stored, since anyone on the network may call the API:

- **Wallets:** `0x` followed by 40 hexadecimal characters.
- **Settings:** `interval` is an integer from 1000 to 3 600 000 ms; `background` is a `#rrggbb` color (stored lowercase); `panelSize` and `textSize` (of the NFT details) are `small`, `medium` or `large`. Unknown keys are rejected.
- **Collections:**
  - `id`: letters, digits, `-` and `_`, up to 64 characters (generated when omitted);
  - `name`: non-empty, trimmed, cut to 60 characters;
  - `items`: up to 1000 NFT keys of the form `<lowercase contract>:<token id>`, duplicates dropped;
  - a collection without items is never enabled;
  - at most 200 collections.
- **Request size:** bodies over 256 KB are refused with `413`.

## API reference

Errors are returned as JSON: `{"error": "<message>"}`. Invalid input gets `400`.

### `GET /api/state`

Everything the frontend needs on load, in one request:

```json
{
  "wallets": ["0x23C3…857DE"],
  "settings": { "interval": 3000, "background": "#ffffff" },
  "collections": [
    { "id": "col-night", "name": "Night", "enabled": true, "items": ["0x244c…70c2:1"] }
  ],
  "showNow": null,
  "nftsVersion": "5f0c9a1be2d3"
}
```

`nftsVersion` changes when a refresh finds new or missing NFTs: reload them from `/api/nfts`.

### `GET /api/events`
A [Server-Sent Events](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events) stream that stays open and sends a `change` event each time the setup is saved or the NFT lists change. The event has no data: reload `/api/state` to get the new setup.

### `GET /api/`

Health check. Returns the plain-text body `ArtExhibitor is running!` with status `200`.

### `GET /api/nfts?wallet=<address>`

Returns the NFTs owned by `wallet`. If the wallet isn't tracked yet, it's fetched from OpenSea and tracked from then on. Later calls are served from the cache.

| Parameter | Type   | Required | Description |
|-----------|--------|----------|-------------|
| `wallet`  | string | Yes      | Ethereum wallet address. |

**200 OK**

```json
[
  {
    "name": "Mermaid",
    "description": "…",
    "image_url": "https://i2c.seadn.io/ethereum/…",
    "contract_address": "0x244cd893da409ef84addce7cfe49a3b9ddbc70c2",
    "token_id": "1",
    "video_url": ""
  }
]
```

The example is shortened. `video_url` links to OpenSea's MP4 of an animated NFT, and is empty when the NFT has no video file.

| Status | Meaning |
|--------|---------|
| `400`  | `wallet` is missing or isn't a valid address. |
| `500`  | The OpenSea request failed (bad key, timeout, rate limit after retries, …). The body carries the exception message, and the wallet isn't tracked. |

### `GET /api/wallets`

Returns the tracked wallet addresses, for example `["0xabc…", "0xdef…"]`, with status `200`.

### `POST /api/wallets`

Adds a wallet: `{"address": "0x…"}`. Its NFTs are fetched first, so only wallets that load are saved.

| Status | Meaning |
|--------|---------|
| `201`  | Added: `{"address": "0x…"}` |
| `200`  | Already tracked (any capitalization); returns the tracked spelling. |
| `400`  | Not a valid address. |
| `502`  | The NFTs couldn't be loaded; the wallet isn't saved. |

### `DELETE /api/wallets/<address>`

Stops tracking a wallet and drops its cached NFTs.

| Status | Meaning |
|--------|---------|
| `204`  | Removed. The body is empty. |
| `404`  | The wallet wasn't tracked: `{"error": "Wallet not found"}` |
| `500`  | Unexpected error. |

### `POST /api/refresh`

Fetches the NFTs of every wallet again, now (the server also does this every hour). Returns the wallets that couldn't be fetched, which keep the NFTs they had: `{"failed": []}`.

### `GET /api/settings`, `PATCH /api/settings`

`GET` returns `{"interval": 3000, "background": "#ffffff", …, "paused": false}`. `paused` stops the slideshow on the NFT it shows, and `showPosition: false` hides the text in its bottom-right corner (collection, position and "Paused"). `videos: false` shows animated NFTs as their still image instead of playing their video. `PATCH` changes any subset, e.g. `{"interval": 5000}`, and returns all settings.

### `POST /api/show-now`
Asks the displays to jump to an NFT: `{"key": "0x244c…70c2:1", "collection": "col-night"}` (`collection` is `null` or left out when no collection is playing). Returns the request with a new `id`, which is also `showNow` in `/api/state` until the next request or a restart.

### `GET /api/collections`

The collections in display order: `[{"id", "name", "enabled", "items"}, …]`.

### `POST /api/collections`

Creates `{"id"?, "name", "enabled"?, "items"?}` at the end of the list. The client may choose the `id` (so the UI can show the collection immediately); otherwise one is generated.

| Status | Meaning |
|--------|---------|
| `201`  | Created; returns the stored collection. |
| `400`  | Invalid input, or the 200-collection limit is reached. |
| `409`  | The `id` is already used. |

### `PATCH /api/collections/<id>`

Changes any of `name`, `enabled`, `items` (items replace the list, in the given order). Emptying a collection disables it. `404` if the collection doesn't exist.

### `DELETE /api/collections/<id>`

`204` when deleted, `404` if it doesn't exist.
