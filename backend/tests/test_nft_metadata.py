import unittest

from src.models.nft_metadata import NFTMetadata, to_http_url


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
        self.assertEqual(metadata.original_image_url, "")

    def test_keeps_the_original_image(self):
        metadata = NFTMetadata.from_api_response({
            "image_url": "https://i2c.seadn.io/ethereum/0xabc/1.png",
            "original_image_url": "ipfs://bafyabc/1.png",
        })

        self.assertEqual(metadata.original_image_url, "https://ipfs.io/ipfs/bafyabc/1.png")
        self.assertEqual(metadata.to_dict()["original_image_url"], "https://ipfs.io/ipfs/bafyabc/1.png")

    def test_keeps_the_collection_slug_and_exports_the_details(self):
        metadata = NFTMetadata.from_api_response({"collection": "editionsxguido"})
        self.assertEqual(metadata.collection_slug, "editionsxguido")

        metadata.collection_name, metadata.artist, metadata.date = "Editions x Guido", "Guido_D", "2022-02-03"
        exported = metadata.to_dict()
        self.assertEqual(exported["collection_name"], "Editions x Guido")
        self.assertEqual(exported["artist"], "Guido_D")
        self.assertEqual(exported["date"], "2022-02-03")
        self.assertNotIn("collection_slug", exported)

    def test_keeps_the_video_link_of_animated_nfts(self):
        video = "https://raw2.seadn.io/ethereum/0xabc/def/1.mp4"
        metadata = NFTMetadata.from_api_response({
            "display_animation_url": video,
            "original_animation_url": "https://arweave.net/abc",
        })
        self.assertEqual(metadata.video_url, video)
        self.assertEqual(metadata.to_dict()["video_url"], video)

    def test_leaves_out_animations_that_are_not_videos(self):
        for url in [None, "", "https://generator.artblocks.io/0xabc/1", "https://raw2.seadn.io/0xabc/model.glb",
                    "https://raw2.seadn.io/0xabc/index.html?file=a.mp4"]:
            with self.subTest(url=url):
                metadata = NFTMetadata.from_api_response({"display_animation_url": url})
                self.assertEqual(metadata.video_url, "")
        upper = "https://example.com/clip.MP4?v=2"
        self.assertEqual(NFTMetadata.from_api_response({"display_animation_url": upper}).video_url, upper)


class TestToHttpUrl(unittest.TestCase):
    def test_ipfs_links_use_a_gateway(self):
        self.assertEqual(to_http_url("ipfs://bafyabc"), "https://ipfs.io/ipfs/bafyabc")
        self.assertEqual(to_http_url("ipfs://ipfs/bafyabc/a.png"), "https://ipfs.io/ipfs/bafyabc/a.png")
        self.assertEqual(to_http_url("IPFS://bafyabc"), "https://ipfs.io/ipfs/bafyabc")

    def test_arweave_links_use_a_gateway(self):
        self.assertEqual(to_http_url("ar://txid123"), "https://arweave.net/txid123")

    def test_other_values_are_unchanged(self):
        self.assertEqual(to_http_url("https://arweave.net/x"), "https://arweave.net/x")
        self.assertEqual(to_http_url("data:image/svg+xml;base64,AAA"), "data:image/svg+xml;base64,AAA")
        self.assertEqual(to_http_url(""), "")

if __name__ == "__main__":
    unittest.main()
