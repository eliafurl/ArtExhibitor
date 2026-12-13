from typing import List, Dict, Optional
from src.services.nft_fetcher import NFTFetcher
from src.models.nft_metadata import NFTMetadata
from src.storage.store import Store


class ArtExhibitor:
    """Tracks wallets and caches their NFTs.

    Wallets are persisted in `store` (in-memory by default) so they survive
    restarts; NFT data is cached in memory only and re-fetched when needed.
    Addresses are matched case-insensitively and kept in their original form.
    """

    def __init__(self, api_key: str, store: Optional[Store] = None):
        self.store = store or Store()
        self.wallets: List[str] = self.store.list_wallets()
        self.nft_data: Dict[str, List[NFTMetadata]] = {}
        self.fetcher = NFTFetcher(api_key)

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

    def refresh_wallet(self, address: str):
        """Re-fetch and cache the NFTs for a single tracked wallet."""
        self.nft_data[address] = self.fetcher.fetch_nfts(address)

    def refresh_nfts(self):
        """Re-fetch and cache the NFTs for every tracked wallet."""
        for wallet in self.wallets:
            self.refresh_wallet(wallet)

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
