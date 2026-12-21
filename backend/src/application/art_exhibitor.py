import logging
import secrets
import threading
from typing import Dict, List, Optional

from src.models.nft_metadata import NFTMetadata
from src.services.nft_fetcher import NFTFetcher
from src.storage.store import Store

logger = logging.getLogger(__name__)


class ArtExhibitor:
    """Tracks wallets and caches their NFTs.

    Wallets are persisted in `store` (in-memory by default) so they survive
    restarts; NFT data is cached in memory only and kept current by refresh_nfts.
    Addresses are matched case-insensitively and kept in their original form.
    """

    def __init__(self, api_key: str, store: Optional[Store] = None):
        self.store = store or Store()
        self.wallets: List[str] = self.store.list_wallets()
        self.nft_data: Dict[str, List[NFTMetadata]] = {}
        self.fetcher = NFTFetcher(api_key)
        # Changes whenever a refresh finds a different list, so pages know when to
        # reload the NFTs. Random, so it also differs after a restart.
        self.nfts_version = secrets.token_hex(6)
        self._refreshing = threading.Lock()

    def _find(self, address: str) -> Optional[str]:
        """The tracked spelling of `address`, if it is tracked."""
        lowered = address.lower()
        return next((w for w in self.wallets if w.lower() == lowered), None)

    def add_wallet(self, address: str) -> str:
        """Tracks a wallet (no fetch). Returns the address as tracked."""
        existing = self._find(address)
        if existing:
            return existing
        self.wallets.append(address)
        self.store.add_wallet(address)
        return address

    def remove_wallet(self, address: str) -> bool:
        existing = self._find(address)
        if not existing:
            return False
        self.wallets.remove(existing)
        self.nft_data.pop(existing, None)
        self.store.remove_wallet(existing)
        return True

    def get_wallets(self) -> List[str]:
        return list(self.wallets)

    def refresh_wallet(self, address: str) -> bool:
        """Re-fetch the NFTs of a tracked wallet. Returns whether its list changed."""
        nfts = self.fetcher.fetch_nfts(address)
        if address not in self.wallets:  # removed while its NFTs were being fetched
            return False
        before = self.nft_data.get(address)
        self.nft_data[address] = nfts
        if before is not None and [n.to_dict() for n in before] == [n.to_dict() for n in nfts]:
            return False
        self.nfts_version = secrets.token_hex(6)
        return True

    def refresh_nfts(self) -> List[str]:
        """Re-fetch the NFTs of every tracked wallet, one refresh at a time.

        A wallet that can't be fetched keeps the NFTs it had. Returns those wallets.
        """
        failed = []
        with self._refreshing:
            for wallet in self.get_wallets():
                try:
                    self.refresh_wallet(wallet)
                except Exception:
                    logger.warning("Couldn't refresh the NFTs of %s", wallet, exc_info=True)
                    failed.append(wallet)
        return failed

    def get_nfts(self, address: str) -> List[NFTMetadata]:
        """Return the NFTs for `address`, fetching only that wallet on a cache miss.

        The wallet is tracked only once its fetch succeeds, so a failed lookup
        doesn't leave an empty wallet behind.
        """
        wallet = self._find(address) or address
        if wallet not in self.nft_data:
            nfts = self.fetcher.fetch_nfts(wallet)
            wallet = self.add_wallet(wallet)
            self.nft_data[wallet] = nfts
        return self.nft_data[wallet]
