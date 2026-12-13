from typing import List, Dict
from src.services.nft_fetcher import NFTFetcher
from src.models.nft_metadata import NFTMetadata

class ArtExhibitor:
    def __init__(self, api_key: str):
        self.wallets: List[str] = []
        self.nft_data: Dict[str, List[NFTMetadata]] = {}
        self.fetcher = NFTFetcher(api_key)

    def add_wallet(self, address: str):
        if address not in self.wallets:
            self.wallets.append(address)

    def remove_wallet(self, address: str) -> bool:
        if address in self.wallets:
            self.wallets.remove(address)
            self.nft_data.pop(address, None)
            return True
        return False

    def get_wallets(self) -> List[str]:
        return self.wallets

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
        if address not in self.nft_data:
            nfts = self.fetcher.fetch_nfts(address)
            self.add_wallet(address)
            self.nft_data[address] = nfts
        return self.nft_data[address]
