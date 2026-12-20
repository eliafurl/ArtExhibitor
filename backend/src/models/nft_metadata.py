from urllib.parse import urlparse

IPFS_GATEWAY = "https://ipfs.io/ipfs/"
# The kinds of file a browser plays in a <video> element. OpenSea's animation link
# can also be a web page (generative art) or a 3D model, which the slideshow can't show.
VIDEO_EXTENSIONS = (".mp4", ".webm", ".mov", ".m4v")
ARWEAVE_GATEWAY = "https://arweave.net/"


def to_http_url(url: str) -> str:
    """Return a URL a browser can load: ipfs:// and ar:// links go through a public gateway.

    Other values are returned unchanged; an empty value stays empty.
    """
    if not url:
        return ""
    lowered = url.lower()
    if lowered.startswith("ipfs://"):
        path = url[len("ipfs://"):]
        # Some links repeat the namespace: ipfs://ipfs/<cid>
        if path.lower().startswith("ipfs/"):
            path = path[len("ipfs/"):]
        return IPFS_GATEWAY + path
    if lowered.startswith("ar://"):
        return ARWEAVE_GATEWAY + url[len("ar://"):]
    return url


def video_url(url: str) -> str:
    """Return `url` if it links to a video file, else an empty string."""
    if not url:
        return ""
    path = urlparse(url).path.lower()
    return url if path.endswith(VIDEO_EXTENSIONS) else ""


class NFTMetadata:
    def __init__(self, name: str, description: str, image_url: str, contract_address: str, token_id: str,
                 original_image_url: str = "", collection_slug: str = "", collection_name: str = "",
                 artist: str = "", date: str = "", video_url: str = ""):
        self.name = name
        self.description = description
        self.image_url = image_url
        self.contract_address = contract_address
        self.token_id = token_id
        # The creator's own file, used by the frontend when OpenSea's copy fails to load.
        self.original_image_url = original_image_url
        # OpenSea's id for the NFT's collection; the details below come from it.
        self.collection_slug = collection_slug
        self.collection_name = collection_name
        # OpenSea has no artist or mint date per NFT. The artist is the OpenSea
        # username of the collection's owner, and the date (YYYY-MM-DD) is when the
        # collection was created. Both are empty when unknown.
        self.artist = artist
        self.date = date
        # OpenSea's copy of the NFT's video (MP4, often tens of MB), for animated
        # NFTs; empty for still images and for animations that aren't video files.
        self.video_url = video_url

    @staticmethod
    def from_api_response(data: dict):
        """Build an NFTMetadata from an OpenSea v2 NFT object.

        v2 exposes the contract as a plain string under "contract" and the token
        id under "identifier". Fields may be present with a null value, so
        fall back with `or` rather than relying on dict.get defaults.
        """
        return NFTMetadata(
            name=data.get("name") or "Unknown",
            description=data.get("description") or "",
            image_url=data.get("image_url") or data.get("display_image_url") or "",
            contract_address=data.get("contract") or "",
            token_id=str(data.get("identifier") or ""),
            original_image_url=to_http_url(data.get("original_image_url") or ""),
            collection_slug=data.get("collection") or "",
            video_url=video_url(data.get("display_animation_url") or ""),
        )

    def to_dict(self):
        """Convert NFTMetadata object to dictionary for JSON serialization."""
        return {
            "name": self.name,
            "description": self.description,
            "image_url": self.image_url,
            "original_image_url": self.original_image_url,
            "contract_address": self.contract_address,
            "token_id": self.token_id,
            "artist": self.artist,
            "collection_name": self.collection_name,
            "date": self.date,
            "video_url": self.video_url,
        }
