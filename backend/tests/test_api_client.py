import unittest
import requests
from unittest.mock import patch, Mock
from src.services.api_client import APIClient
from src.utils.setup_env import OPENSEA_API_KEY
from src.utils.setup_env import TEST_WALLET_1
from tests import requires_opensea


def page(nfts, next_cursor=None):
    """Build a mocked 200 response for one OpenSea page."""
    body = {"nfts": nfts}
    if next_cursor:
        body["next"] = next_cursor
    return Mock(status_code=200, json=lambda: body)


class TestAPIClient(unittest.TestCase):
    def setUp(self):
        self.api_client = APIClient(base_url="https://api.opensea.io/api/v2", api_key=OPENSEA_API_KEY)

    @patch("requests.get")
    def test_get_assets_successful(self, mock_get):
        mock_get.return_value = page([{"identifier": "1"}])

        wallet = "0xTestWallet"
        response = self.api_client.get_assets(wallet)

        self.assertEqual(response, {"nfts": [{"identifier": "1"}]})
        mock_get.assert_called_once_with(
            f"https://api.opensea.io/api/v2/chain/ethereum/account/{wallet}/nfts",
            headers={"accept": "application/json", "x-api-key": OPENSEA_API_KEY},
            params={"limit": APIClient.PAGE_LIMIT},
            timeout=self.api_client.timeout,
        )

    @patch("requests.get")
    def test_get_collection_and_account(self, mock_get):
        mock_get.return_value = Mock(status_code=200, json=lambda: {"name": "Col"})

        self.assertEqual(self.api_client.get_collection("a slug/x"), {"name": "Col"})
        self.assertEqual(mock_get.call_args.args[0], "https://api.opensea.io/api/v2/collections/a%20slug%2Fx")
        self.api_client.get_account("0xabc")
        self.assertEqual(mock_get.call_args.args[0], "https://api.opensea.io/api/v2/accounts/0xabc")

    @patch("requests.get")
    def test_get_assets_follows_pagination(self, mock_get):
        mock_get.side_effect = [
            page([{"identifier": "1"}, {"identifier": "2"}], next_cursor="cursor-2"),
            page([{"identifier": "3"}], next_cursor="cursor-3"),
            page([{"identifier": "4"}]),
        ]

        response = self.api_client.get_assets("0xTestWallet")

        self.assertEqual([n["identifier"] for n in response["nfts"]], ["1", "2", "3", "4"])
        self.assertEqual(mock_get.call_count, 3)
        sent_cursors = [c.kwargs["params"].get("next") for c in mock_get.call_args_list]
        self.assertEqual(sent_cursors, [None, "cursor-2", "cursor-3"])

    @patch("requests.get")
    def test_get_assets_stops_at_max_pages(self, mock_get):
        mock_get.return_value = page([{"identifier": "x"}], next_cursor="loop")

        with patch.object(APIClient, "MAX_PAGES", 3):
            response = self.api_client.get_assets("0xTestWallet")

        self.assertEqual(mock_get.call_count, 3)
        self.assertEqual(len(response["nfts"]), 3)

    @patch("time.sleep")
    @patch("requests.get")
    def test_get_assets_rate_limit(self, mock_get, _sleep):
        mock_get.side_effect = [Mock(status_code=429), page([])]

        response = self.api_client.get_assets("0xTestWallet")

        self.assertEqual(response, {"nfts": []})
        self.assertEqual(mock_get.call_count, 2)

    @patch("time.sleep")
    @patch("requests.get")
    def test_get_assets_rate_limit_exhausted(self, mock_get, _sleep):
        mock_get.return_value = Mock(status_code=429)

        with self.assertRaises(requests.exceptions.RequestException):
            self.api_client.get_assets("0xTestWallet")
        self.assertEqual(mock_get.call_count, APIClient.MAX_ATTEMPTS)

    @patch("time.sleep")
    @patch("requests.get")
    def test_get_assets_retries_on_timeout(self, mock_get, _sleep):
        mock_get.side_effect = [requests.exceptions.Timeout(), page([{"identifier": "1"}])]

        response = self.api_client.get_assets("0xTestWallet")

        self.assertEqual(len(response["nfts"]), 1)
        self.assertEqual(mock_get.call_count, 2)

    @patch("time.sleep")
    @patch("requests.get")
    def test_get_assets_timeout_exhausted(self, mock_get, _sleep):
        mock_get.side_effect = requests.exceptions.Timeout()

        with self.assertRaises(requests.exceptions.Timeout):
            self.api_client.get_assets("0xTestWallet")
        self.assertEqual(mock_get.call_count, APIClient.MAX_ATTEMPTS)

    @patch("requests.get")
    def test_get_assets_failure(self, mock_get):
        mock_get.return_value.status_code = 403
        mock_get.return_value.raise_for_status.side_effect = requests.exceptions.HTTPError

        with self.assertRaises(requests.exceptions.HTTPError):
            self.api_client.get_assets("0xInvalidWallet")

    @requires_opensea
    def test_real_data(self):
        response = self.api_client.get_assets(TEST_WALLET_1)
        self.assertNotEqual(len(response.get("nfts")), 0)

if __name__ == "__main__":
    unittest.main()
