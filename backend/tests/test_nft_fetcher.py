import unittest
from unittest.mock import MagicMock

from src.models.nft_metadata import NFTMetadata
from src.services.api_client import APIClient
from src.services.nft_fetcher import NFTFetcher


class TestNFTFetcher(unittest.TestCase):
    def setUp(self):
        self.mock_api_client = MagicMock(spec=APIClient)
        self.fetcher = NFTFetcher(api_key="000")
        self.fetcher.api_client = self.mock_api_client

    def test_fetch_nfts(self):
        # Mock response
        mock_response = {
            "nfts": [
                {
                    "name": "Test NFT",
                    "description": "A test NFT",
                    "image_url": "http://example.com/nft.png",
                    "contract": "0x12345",
                    "identifier": "123"
                }
            ]
        }

        self.mock_api_client.get_assets.return_value = mock_response

        # Call the method
        wallet = "0xTestWallet"
        nfts = self.fetcher.fetch_nfts(wallet)

        # Assertions
        self.assertEqual(len(nfts), 1)
        self.assertIsInstance(nfts[0], NFTMetadata)
        self.assertEqual(nfts[0].name, "Test NFT")
        self.assertEqual(nfts[0].contract_address, "0x12345")

        self.mock_api_client.get_assets.assert_called_once_with(wallet)

    def test_adds_the_collection_details(self):
        self.mock_api_client.get_assets.return_value = {"nfts": [
            {"name": "A", "contract": "0x1", "identifier": "1", "collection": "editionsxguido"},
            {"name": "B", "contract": "0x1", "identifier": "2", "collection": "editionsxguido"},
        ]}
        self.mock_api_client.get_collection.return_value = {
            "name": "Editions x Guido", "owner": "0xowner", "created_date": "2022-02-03T10:00:00",
        }
        self.mock_api_client.get_account.return_value = {"username": "Guido_D"}

        nfts = self.fetcher.fetch_nfts("0xWallet")

        for nft in nfts:
            self.assertEqual(nft.collection_name, "Editions x Guido")
            self.assertEqual(nft.artist, "Guido_D")
            self.assertEqual(nft.date, "2022-02-03")
        # Looked up once for both NFTs, and not again on the next fetch.
        self.fetcher.fetch_nfts("0xWallet")
        self.mock_api_client.get_collection.assert_called_once_with("editionsxguido")
        self.mock_api_client.get_account.assert_called_once_with("0xowner")

    def test_collection_without_owner_has_no_artist(self):
        self.mock_api_client.get_assets.return_value = {"nfts": [{"name": "A", "collection": "batch-one1"}]}
        self.mock_api_client.get_collection.return_value = {"name": "batch one", "owner": "", "created_date": None}

        nft = self.fetcher.fetch_nfts("0xWallet")[0]

        self.assertEqual((nft.collection_name, nft.artist, nft.date), ("batch one", "", ""))
        self.mock_api_client.get_account.assert_not_called()

    def test_failed_lookup_still_returns_the_nfts_and_retries_later(self):
        self.mock_api_client.get_assets.return_value = {"nfts": [{"name": "A", "collection": "slug"}]}
        self.mock_api_client.get_collection.side_effect = [Exception("rate limited"), {"name": "Slug", "owner": ""}]

        with self.assertLogs("src.services.nft_fetcher", level="WARNING"):
            first = self.fetcher.fetch_nfts("0xWallet")
        self.assertEqual(first[0].name, "A")
        self.assertEqual(first[0].collection_name, "")

        self.assertEqual(self.fetcher.fetch_nfts("0xWallet")[0].collection_name, "Slug")

    def test_failed_owner_lookup_keeps_the_rest_and_retries_later(self):
        self.mock_api_client.get_assets.return_value = {"nfts": [{"name": "A", "collection": "slug"}]}
        self.mock_api_client.get_collection.return_value = {"name": "Slug", "owner": "0xowner", "created_date": "2023-01-01"}
        self.mock_api_client.get_account.side_effect = [Exception("timeout"), {"username": "artist"}]

        with self.assertLogs("src.services.nft_fetcher", level="WARNING"):
            first = self.fetcher.fetch_nfts("0xWallet")[0]
        self.assertEqual((first.collection_name, first.artist, first.date), ("Slug", "", "2023-01-01"))

        self.assertEqual(self.fetcher.fetch_nfts("0xWallet")[0].artist, "artist")


if __name__ == "__main__":
    unittest.main()