import unittest
from src.models.nft_metadata import NFTMetadata

class TestNFTMetadata(unittest.TestCase):
    def test_from_api_response(self):
        # Mock API response
        api_response = {
            "name": "Test NFT",
            "description": "A test NFT",
            "image_url": "http://example.com/nft.png",
            "contract": "0x12345",
            "identifier": "123"
        }

        # Create metadata
        metadata = NFTMetadata.from_api_response(api_response)

        # Assertions
        self.assertEqual(metadata.name, "Test NFT")
        self.assertEqual(metadata.description, "A test NFT")
        self.assertEqual(metadata.image_url, "http://example.com/nft.png")
        self.assertEqual(metadata.contract_address, "0x12345")
        self.assertEqual(metadata.token_id, "123")

    def test_from_api_response_handles_nulls(self):
        # OpenSea v2 returns explicit nulls for missing fields
        api_response = {
            "name": None,
            "description": None,
            "image_url": None,
            "display_image_url": "http://example.com/display.png",
            "contract": "0xabc",
            "identifier": "7",
        }

        metadata = NFTMetadata.from_api_response(api_response)

        self.assertEqual(metadata.name, "Unknown")
        self.assertEqual(metadata.description, "")
        self.assertEqual(metadata.image_url, "http://example.com/display.png")
        self.assertEqual(metadata.contract_address, "0xabc")
        self.assertEqual(metadata.token_id, "7")

if __name__ == "__main__":
    unittest.main()