class NFTMetadata:
    def __init__(self, name: str, description: str, image_url: str, contract_address: str, token_id: str):
        self.name = name
        self.description = description
        self.image_url = image_url
        self.contract_address = contract_address
        self.token_id = token_id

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
        )

    def to_dict(self):
        """Convert NFTMetadata object to dictionary for JSON serialization."""
        return {
            "name": self.name,
            "description": self.description,
            "image_url": self.image_url,
            "contract_address": self.contract_address,
            "token_id": self.token_id,
        }
