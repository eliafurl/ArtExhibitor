# Art Exhibitor — Backend

Flask API that fetches NFTs owned by Ethereum wallets from the OpenSea v2 API and serves them to the frontend.

---

## Running

From the `backend/` directory, with the virtual environment active:

```bash
python -m src.application.app
```

The server listens on `http://127.0.0.1:5001`. CORS allows requests to `/api/*` from `http://localhost:3000` (the React dev server).

### Configuration

Values are read from a `.env` file (see the root README) or from the environment.

| Variable          | Required | Description |
|-------------------|----------|-------------|
| `OPENSEA_API_KEY` | Yes      | OpenSea API key, sent as the `x-api-key` header. |
| `TEST_WALLET_1`   | Yes      | Wallet with NFTs, used by the live-API tests. |
| `TEST_WALLET_2`   | Yes      | Second wallet, used by the live-API tests. |
| `FLASK_DEBUG`     | No       | `1` to enable Flask debug mode. Off by default. |
| `FLASK_HOST`      | No       | Interface to bind. Defaults to `127.0.0.1`. Never combine `0.0.0.0` with `FLASK_DEBUG=1`: the debugger allows remote code execution. |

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
                                         ↓
                                    NFTMetadata
```

### `ArtExhibitor` — `src/application/art_exhibitor.py`

Tracks wallets and caches their NFTs in memory. State is lost when the server restarts.

- **Attributes**
  - `wallets`: tracked wallet addresses, in the order they were added.
  - `nft_data`: maps a wallet address to its cached list of `NFTMetadata`.
  - `fetcher`: the `NFTFetcher` used to load NFTs.
- **Methods**
  - `get_nfts(address)`: returns the wallet's NFTs. On a cache miss it fetches **only that wallet**, and the wallet is tracked only if the fetch succeeds. Later calls return the cached list.
  - `add_wallet(address)`: tracks a wallet without fetching. Duplicates are ignored.
  - `remove_wallet(address)`: stops tracking a wallet and drops its cache. Returns `False` if the wallet wasn't tracked.
  - `get_wallets()`: returns the tracked wallets.
  - `refresh_wallet(address)`: re-fetches one wallet and updates its cache.
  - `refresh_nfts()`: re-fetches every tracked wallet.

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

## API reference

Errors are returned as JSON: `{"error": "<message>"}`.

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
    "token_id": "1"
  }
]
```

| Status | Meaning |
|--------|---------|
| `400`  | `wallet` is missing: `{"error": "Wallet address is required"}` |
| `500`  | The OpenSea request failed (bad key, timeout, rate limit after retries, …). The body carries the exception message, and the wallet isn't tracked. |

### `GET /api/wallets`

Returns the tracked wallet addresses, for example `["0xabc…", "0xdef…"]`, with status `200`.

### `DELETE /api/wallets/<address>`

Stops tracking a wallet and drops its cached NFTs.

| Status | Meaning |
|--------|---------|
| `204`  | Removed. The body is empty. |
| `404`  | The wallet wasn't tracked: `{"error": "Wallet not found"}` |
| `500`  | Unexpected error. |
