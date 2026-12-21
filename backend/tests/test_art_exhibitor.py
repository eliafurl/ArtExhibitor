import unittest
from unittest.mock import MagicMock

from src.application.art_exhibitor import ArtExhibitor
from src.models.nft_metadata import NFTMetadata
from src.services.nft_fetcher import NFTFetcher


class TestArtExhibitor(unittest.TestCase):
    def setUp(self):
        mock_fetcher = MagicMock(spec=NFTFetcher)
        mock_fetcher.fetch_nfts.return_value = [
            NFTMetadata("Test NFT", "A test NFT", "http://example.com/nft.png", "0x12345", "123")
        ]
        self.exhibitor = ArtExhibitor("000")
        self.exhibitor.fetcher = mock_fetcher

    def test_add_wallet(self):
        self.exhibitor.add_wallet("0xTestWallet")
        self.assertIn("0xTestWallet", self.exhibitor.wallets)

    def test_remove_wallet(self):
        self.exhibitor.add_wallet("0xTestWallet")
        result = self.exhibitor.remove_wallet("0xTestWallet")
        self.assertTrue(result)
        self.assertNotIn("0xTestWallet", self.exhibitor.wallets)
    
    def test_remove_nonexistent_wallet(self):
        self.exhibitor.add_wallet("0xTestWallet")
        result = self.exhibitor.remove_wallet("0xNonExistentWallet")
        self.assertFalse(result)
        self.assertIn("0xTestWallet", self.exhibitor.wallets)

    def test_get_wallets(self):
        self.exhibitor.add_wallet("0xTestWallet")
        self.exhibitor.add_wallet("0xTestWallet2")
        self.assertEqual(self.exhibitor.get_wallets(), ["0xTestWallet", "0xTestWallet2"])

    def test_refresh_nfts(self):
        self.exhibitor.add_wallet("0xTestWallet")
        self.exhibitor.refresh_nfts()
        self.assertEqual(len(self.exhibitor.get_nfts("0xTestWallet")), 1)

    def test_get_nfts_with_data(self):
        self.exhibitor.add_wallet("0xTestWallet")
        self.exhibitor.refresh_nfts()
        nfts = self.exhibitor.get_nfts("0xTestWallet")
        self.assertEqual(len(nfts), 1)
        self.assertEqual(nfts[0].name, "Test NFT")
        self.assertEqual(nfts[0].description, "A test NFT")
        self.assertEqual(nfts[0].image_url, "http://example.com/nft.png")
        self.assertEqual(nfts[0].contract_address, "0x12345")
        self.assertEqual(nfts[0].token_id, "123")

    def test_get_nfts_fetches_only_requested_wallet(self):
        self.exhibitor.get_nfts("0xWalletA")
        self.exhibitor.get_nfts("0xWalletB")

        fetched = [c.args[0] for c in self.exhibitor.fetcher.fetch_nfts.call_args_list]
        self.assertEqual(fetched, ["0xWalletA", "0xWalletB"])
        self.assertEqual(self.exhibitor.get_wallets(), ["0xWalletA", "0xWalletB"])

    def test_get_nfts_uses_cache(self):
        self.exhibitor.get_nfts("0xTestWallet")
        self.exhibitor.get_nfts("0xTestWallet")
        self.exhibitor.fetcher.fetch_nfts.assert_called_once_with("0xTestWallet")

    def test_get_nfts_caches_empty_wallet(self):
        self.exhibitor.fetcher.fetch_nfts.return_value = []
        self.assertEqual(self.exhibitor.get_nfts("0xEmptyWallet"), [])
        self.assertEqual(self.exhibitor.get_nfts("0xEmptyWallet"), [])
        self.exhibitor.fetcher.fetch_nfts.assert_called_once_with("0xEmptyWallet")

    def test_get_nfts_failure_does_not_track_wallet(self):
        self.exhibitor.fetcher.fetch_nfts.side_effect = RuntimeError("OpenSea down")
        with self.assertRaises(RuntimeError):
            self.exhibitor.get_nfts("0xBadWallet")
        self.assertNotIn("0xBadWallet", self.exhibitor.get_wallets())
        self.assertNotIn("0xBadWallet", self.exhibitor.nft_data)

    def test_refresh_wallet(self):
        self.exhibitor.add_wallet("0xTestWallet")
        self.exhibitor.add_wallet("0xOther")
        self.exhibitor.refresh_wallet("0xTestWallet")
        self.exhibitor.fetcher.fetch_nfts.assert_called_once_with("0xTestWallet")
        self.assertIn("0xTestWallet", self.exhibitor.nft_data)
        self.assertNotIn("0xOther", self.exhibitor.nft_data)

    def test_refresh_continues_after_a_wallet_that_fails(self):
        self.exhibitor.add_wallet("0xBad")
        self.exhibitor.add_wallet("0xGood")
        self.exhibitor.fetcher.fetch_nfts.side_effect = [RuntimeError("OpenSea down"), []]
        with self.assertLogs("src.application.art_exhibitor", level="WARNING"):
            self.assertEqual(self.exhibitor.refresh_nfts(), ["0xBad"])
        self.assertEqual(self.exhibitor.nft_data, {"0xGood": []})

    def test_a_wallet_removed_during_its_refresh_stays_removed(self):
        self.exhibitor.add_wallet("0xTestWallet")

        def remove_then_answer(wallet):
            self.exhibitor.remove_wallet(wallet)
            return []
        self.exhibitor.fetcher.fetch_nfts.side_effect = remove_then_answer

        self.assertFalse(self.exhibitor.refresh_wallet("0xTestWallet"))
        self.assertNotIn("0xTestWallet", self.exhibitor.nft_data)

    def test_wallets_are_persisted_and_reloaded(self):
        from src.storage.store import Store
        store = Store()
        first = ArtExhibitor("000", store=store)
        first.fetcher = self.exhibitor.fetcher
        first.get_nfts("0xAbC")
        first.add_wallet("0xDef")

        second = ArtExhibitor("000", store=store)
        self.assertEqual(second.get_wallets(), ["0xAbC", "0xDef"])

        second.remove_wallet("0xabc")
        self.assertEqual(store.list_wallets(), ["0xDef"])

    def test_wallets_match_case_insensitively(self):
        self.exhibitor.get_nfts("0xAbC")
        self.exhibitor.get_nfts("0xabc")  # same wallet: served from cache

        self.assertEqual(self.exhibitor.get_wallets(), ["0xAbC"])
        self.exhibitor.fetcher.fetch_nfts.assert_called_once_with("0xAbC")
        self.assertEqual(self.exhibitor.add_wallet("0XABC".replace("0X", "0x")), "0xAbC")

if __name__ == "__main__":
    unittest.main()
