import logging
import time
from urllib.parse import quote

import requests

logger = logging.getLogger(__name__)


class APIClient:
    # OpenSea v2 allows up to 200 items per page on the account NFTs endpoint.
    PAGE_LIMIT = 200
    # Safety cap so a misbehaving cursor can't loop forever (200 * 50 = 10k NFTs).
    MAX_PAGES = 50
    MAX_ATTEMPTS = 3

    def __init__(self, base_url: str = "https://api.opensea.io/api/v2", api_key: str = "",
                 timeout: float = 10.0):
        self.base_url = base_url
        self.api_key = api_key
        self.timeout = timeout

    def get_assets(self, wallet: str) -> dict:
        """Fetch every NFT owned by `wallet`, following OpenSea's `next` cursor.

        Returns a dict of the form {"nfts": [...]} containing all pages combined.
        """
        url = f"{self.base_url}/chain/ethereum/account/{wallet}/nfts"
        nfts = []
        cursor = None

        for _ in range(self.MAX_PAGES):
            params = {"limit": self.PAGE_LIMIT}
            if cursor:
                params["next"] = cursor

            page = self._get(url, params)
            nfts.extend(page.get("nfts", []))

            cursor = page.get("next")
            if not cursor:
                break
        else:
            logger.warning("Stopped paginating %s after %d pages", wallet, self.MAX_PAGES)

        return {"nfts": nfts}

    def get_collection(self, slug: str) -> dict:
        """Fetch a collection by its slug: its name, owner address and creation date."""
        return self._get(f"{self.base_url}/collections/{quote(slug, safe='')}", {})

    def get_account(self, address: str) -> dict:
        """Fetch an OpenSea account: its username, among others."""
        return self._get(f"{self.base_url}/accounts/{quote(address, safe='')}", {})

    def _get(self, url: str, params: dict) -> dict:
        """GET a single page, retrying on rate limits (429) and timeouts."""
        headers = {
            "accept": "application/json",
            "x-api-key": self.api_key,
        }

        for attempt in range(self.MAX_ATTEMPTS):
            last_attempt = attempt == self.MAX_ATTEMPTS - 1
            try:
                response = requests.get(url, headers=headers, params=params, timeout=self.timeout)
            except requests.exceptions.Timeout:
                if last_attempt:
                    raise
                logger.warning("Request to OpenSea timed out. Retrying...")
                time.sleep(2 ** attempt)
                continue

            if response.status_code == 200:
                return response.json()
            if response.status_code == 429:
                if last_attempt:
                    break
                logger.warning("Rate limit reached. Retrying...")
                time.sleep(2 ** attempt)  # Exponential backoff
                continue
            response.raise_for_status()
            raise requests.exceptions.RequestException(
                f"Unexpected status {response.status_code} from OpenSea")

        raise requests.exceptions.RequestException("Failed to fetch assets after retries.")
