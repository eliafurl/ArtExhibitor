import logging
from concurrent.futures import ThreadPoolExecutor
from typing import Dict, List

from src.models.nft_metadata import NFTMetadata
from src.services.api_client import APIClient

logger = logging.getLogger(__name__)


class CollectionDetails:
    """What the slideshow shows about an NFT's collection: its name, artist and date."""

    def __init__(self, name: str = "", artist: str = "", date: str = ""):
        self.name = name
        self.artist = artist
        self.date = date


class NFTFetcher:
    # Collections looked up at the same time; each takes two requests to OpenSea.
    LOOKUP_WORKERS = 4

    def __init__(self, api_key: str):
        self.api_client = APIClient(api_key=api_key)
        # Collection details rarely change, so each collection is looked up once
        # (two requests) and kept for as long as the backend runs.
        self._collections: Dict[str, CollectionDetails] = {}

    def fetch_nfts(self, wallet: str) -> List[NFTMetadata]:
        raw_data = self.api_client.get_assets(wallet)
        nfts = [NFTMetadata.from_api_response(nft) for nft in raw_data.get("nfts", [])]
        new_slugs = {nft.collection_slug for nft in nfts} - set(self._collections) - {""}
        with ThreadPoolExecutor(max_workers=self.LOOKUP_WORKERS) as pool:
            looked_up = dict(zip(new_slugs, pool.map(self.collection_details, new_slugs), strict=True))
        for nft in nfts:
            details = looked_up.get(nft.collection_slug) or self.collection_details(nft.collection_slug)
            nft.collection_name = details.name
            nft.artist = details.artist
            nft.date = details.date
        return nfts

    def collection_details(self, slug: str) -> CollectionDetails:
        """The details of collection `slug`, looked up once.

        The artist is the OpenSea username of the collection's owner, and the date
        is the day the collection was created. A failed lookup leaves the details
        empty, so the NFTs still load; it is tried again at the next fetch.
        """
        if not slug:
            return CollectionDetails()
        if slug in self._collections:
            return self._collections[slug]

        try:
            collection = self.api_client.get_collection(slug)
        except Exception:
            logger.warning("Couldn't load the details of collection %s", slug, exc_info=True)
            return CollectionDetails()

        details = CollectionDetails(
            name=collection.get("name") or "",
            date=(collection.get("created_date") or "")[:10],
        )
        owner = collection.get("owner") or ""
        if owner:
            try:
                details.artist = self.api_client.get_account(owner).get("username") or ""
            except Exception:
                logger.warning("Couldn't load the owner of collection %s", slug, exc_info=True)
                return details
        self._collections[slug] = details
        return details
