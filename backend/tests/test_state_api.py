"""Tests for the persisted-state endpoints, against a fresh in-memory store each time."""
import unittest
from unittest.mock import MagicMock, patch

import src.application.app as app_module
from src.application.app import app
from src.application.art_exhibitor import ArtExhibitor
from src.models.nft_metadata import NFTMetadata
from src.storage.store import Store

WALLET = "0x" + "ab" * 20
OTHER_WALLET = "0x" + "cd" * 20

ALL_DETAILS = {"title": True, "artist": True, "description": True, "collection": True, "date": True}
MEDIUM = {"panelSize": "medium", "textSize": "medium", "paused": False, "showPosition": True, "videos": True}



class StateApiTestCase(unittest.TestCase):
    def setUp(self):
        self.store = Store()
        self.exhibitor = ArtExhibitor("key", store=self.store)
        self.exhibitor.fetcher = MagicMock()
        self.exhibitor.fetcher.fetch_nfts.return_value = [NFTMetadata("Art", "", "x.png", "0xa", "1")]
        patches = [
            patch.object(app_module, "_store", self.store),
            patch.object(app_module, "_art_exhibitor", self.exhibitor),
            patch.object(app_module, "_show_now", None),
        ]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.client = app.test_client()


class TestState(StateApiTestCase):
    def test_state_combines_wallets_settings_and_collections(self):
        self.store.add_wallet(WALLET)
        self.exhibitor.wallets = self.store.list_wallets()
        self.store.create_collection({"id": "c1", "name": "Night", "enabled": False, "items": ["0xa:1"]})

        response = self.client.get("/api/state")

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {
            "wallets": [WALLET],
            "settings": {"interval": 3000, "background": "#ffffff", "details": ALL_DETAILS, **MEDIUM},
            "collections": [{"id": "c1", "name": "Night", "enabled": False, "items": ["0xa:1"]}],
            "showNow": None,
            "nftsVersion": self.exhibitor.nfts_version,
        })


class TestRefresh(StateApiTestCase):
    def setUp(self):
        super().setUp()
        self.client.post("/api/wallets", json={"address": WALLET})

    def version(self):
        return self.client.get("/api/state").json["nftsVersion"]

    def test_refresh_fetches_the_lists_again_and_changes_the_version(self):
        before = self.version()
        self.exhibitor.fetcher.fetch_nfts.return_value = [NFTMetadata("New", "", "y.png", "0xb", "2")]

        response = self.client.post("/api/refresh")

        self.assertEqual((response.status_code, response.json), (200, {"failed": []}))
        self.assertEqual(self.client.get(f"/api/nfts?wallet={WALLET}").json[0]["name"], "New")
        self.assertNotEqual(self.version(), before)

    def test_the_version_stays_when_nothing_changed(self):
        before = self.version()
        self.client.post("/api/refresh")
        self.assertEqual(self.version(), before)

    def test_a_failed_wallet_is_reported_and_keeps_its_nfts(self):
        self.exhibitor.fetcher.fetch_nfts.side_effect = RuntimeError("OpenSea down")
        with self.assertLogs("src.application.art_exhibitor", level="WARNING"):
            response = self.client.post("/api/refresh")
        self.assertEqual((response.status_code, response.json), (200, {"failed": [WALLET]}))
        self.assertEqual(self.client.get(f"/api/nfts?wallet={WALLET}").json[0]["name"], "Art")

    def run_regular_refresh(self, times):
        """Runs the background refresh `times` times, without waiting. Returns the announcements made."""
        stop = MagicMock()
        stop.wait.side_effect = [False] * times + [True]
        with patch.object(app_module, "_changes") as changes:
            app_module.refresh_regularly(stop)
        stop.wait.assert_called_with(60 * 60)
        return changes.publish.call_count

    def test_the_regular_refresh_announces_only_real_changes(self):
        self.assertEqual(self.run_regular_refresh(2), 0)
        self.exhibitor.fetcher.fetch_nfts.return_value = []
        self.assertEqual(self.run_regular_refresh(2), 1)

    def test_the_regular_refresh_goes_on_after_a_failure(self):
        self.exhibitor.fetcher.fetch_nfts.side_effect = [RuntimeError("OpenSea down"), []]
        with self.assertLogs("src.application.art_exhibitor", level="WARNING"):
            self.assertEqual(self.run_regular_refresh(2), 1)


class TestEvents(StateApiTestCase):
    def test_a_saved_change_is_announced(self):
        stream = self.client.get("/api/events")
        self.addCleanup(stream.close)
        self.assertEqual(stream.mimetype, "text/event-stream")
        self.client.patch("/api/settings", json={"interval": 4000})
        next(stream.response)
        self.assertIn("event: change", str(next(stream.response)))

    def test_reads_and_refused_changes_are_not_announced(self):
        with patch.object(app_module._changes, "publish") as publish:
            self.client.get("/api/state")
            self.client.patch("/api/settings", json={"interval": 1})
            publish.assert_not_called()
            self.client.patch("/api/settings", json={"interval": 4000})
            publish.assert_called_once()


class TestShowNow(StateApiTestCase):
    def test_the_request_is_part_of_the_state_and_announced(self):
        with patch.object(app_module._changes, "publish") as publish:
            response = self.client.post("/api/show-now", json={"key": "0xa:1", "collection": "c1"})
            publish.assert_called_once()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"id": response.json["id"], "key": "0xa:1", "collection": "c1"})
        self.assertEqual(self.client.get("/api/state").json["showNow"], response.json)

    def test_asking_for_the_same_nft_again_is_a_new_request(self):
        first, second = (self.client.post("/api/show-now", json={"key": "0xa:1"}).json for _ in range(2))
        self.assertIsNone(first["collection"])
        self.assertNotEqual(first["id"], second["id"])

    def test_refuses_invalid_requests(self):
        for body in ([], {}, {"key": "nope"}, {"key": 1}, {"key": "0xa:1", "collection": "a b"},
                     {"key": "0xa:1", "collection": 3}, {"key": "0xa:1", "id": "x"}):
            with self.subTest(body=body):
                self.assertEqual(self.client.post("/api/show-now", json=body).status_code, 400)
        self.assertIsNone(self.client.get("/api/state").json["showNow"])


class TestWallets(StateApiTestCase):
    def test_add_wallet_fetches_then_stores_it(self):
        response = self.client.post("/api/wallets", json={"address": WALLET})

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json, {"address": WALLET})
        self.assertEqual(self.store.list_wallets(), [WALLET])
        self.exhibitor.fetcher.fetch_nfts.assert_called_once_with(WALLET)

    def test_adding_a_tracked_wallet_again_ignores_case(self):
        self.client.post("/api/wallets", json={"address": WALLET})
        response = self.client.post("/api/wallets", json={"address": WALLET.upper().replace("0X", "0x")})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"address": WALLET})
        self.assertEqual(self.store.list_wallets(), [WALLET])

    def test_a_wallet_that_fails_to_load_is_not_stored(self):
        self.exhibitor.fetcher.fetch_nfts.side_effect = RuntimeError("OpenSea down")

        response = self.client.post("/api/wallets", json={"address": WALLET})

        self.assertEqual(response.status_code, 502)
        self.assertIn("OpenSea down", response.json["error"])
        self.assertEqual(self.store.list_wallets(), [])

    def test_rejects_malformed_wallets(self):
        for body in [{"address": "0x123"}, {}, ["0x"], None]:
            with self.subTest(body=body):
                response = self.client.post("/api/wallets", json=body)
                self.assertEqual(response.status_code, 400)

    def test_wallets_from_nfts_endpoint_are_stored_and_removable(self):
        self.client.get(f"/api/nfts?wallet={WALLET}")
        self.assertEqual(self.store.list_wallets(), [WALLET])

        response = self.client.delete(f"/api/wallets/{WALLET.upper().replace('0X', '0x')}")
        self.assertEqual(response.status_code, 204)
        self.assertEqual(self.store.list_wallets(), [])

    def test_wallets_survive_a_restart(self):
        self.client.post("/api/wallets", json={"address": WALLET})
        self.client.post("/api/wallets", json={"address": OTHER_WALLET})

        restarted = ArtExhibitor("key", store=self.store)
        self.assertEqual(restarted.get_wallets(), [WALLET, OTHER_WALLET])


class TestSettings(StateApiTestCase):
    def test_get_and_patch_settings(self):
        self.assertEqual(self.client.get("/api/settings").json,
                         {"interval": 3000, "background": "#ffffff", "details": ALL_DETAILS, **MEDIUM})

        response = self.client.patch("/api/settings", json={"background": "#1E3A8A"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json, {"interval": 3000, "background": "#1e3a8a", "details": ALL_DETAILS, **MEDIUM})
        self.assertEqual(self.store.get_settings()["background"], "#1e3a8a")

    def test_switches_details_one_at_a_time(self):
        self.client.patch("/api/settings", json={"details": {"date": False}})
        response = self.client.patch("/api/settings", json={"details": {"artist": False}})

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["details"], {**ALL_DETAILS, "artist": False, "date": False})

    def test_rejects_invalid_settings(self):
        response = self.client.patch("/api/settings", json={"interval": 10})
        self.assertEqual(response.status_code, 400)
        self.assertIn("interval", response.json["error"])
        self.assertEqual(self.store.get_settings()["interval"], 3000)

    def test_rejects_non_json_bodies(self):
        response = self.client.patch("/api/settings", data="interval=5000", content_type="text/plain")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json, {"error": "Expected a JSON body"})


class TestCollections(StateApiTestCase):
    def test_create_list_update_delete(self):
        created = self.client.post("/api/collections", json={"id": "c1", "name": "Night", "items": ["0xa:1"]})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(created.json, {"id": "c1", "name": "Night", "enabled": False, "items": ["0xa:1"]})

        updated = self.client.patch("/api/collections/c1", json={"enabled": True, "items": ["0xb:2", "0xa:1"]})
        self.assertEqual(updated.status_code, 200)
        self.assertEqual(updated.json["items"], ["0xb:2", "0xa:1"])
        self.assertTrue(updated.json["enabled"])

        self.assertEqual(self.client.get("/api/collections").json, [updated.json])

        self.assertEqual(self.client.delete("/api/collections/c1").status_code, 204)
        self.assertEqual(self.client.get("/api/collections").json, [])

    def test_server_generates_an_id_when_missing(self):
        response = self.client.post("/api/collections", json={"name": "x"})
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.json["id"].startswith("col-"))

    def test_duplicate_id_conflicts(self):
        self.client.post("/api/collections", json={"id": "c1", "name": "x"})
        self.assertEqual(self.client.post("/api/collections", json={"id": "c1", "name": "y"}).status_code, 409)

    def test_emptying_a_collection_disables_it(self):
        self.client.post("/api/collections", json={"id": "c1", "name": "x", "enabled": True, "items": ["0xa:1"]})
        response = self.client.patch("/api/collections/c1", json={"items": []})
        self.assertFalse(response.json["enabled"])

    def test_unknown_collection(self):
        self.assertEqual(self.client.patch("/api/collections/nope", json={"name": "x"}).status_code, 404)
        self.assertEqual(self.client.delete("/api/collections/nope").status_code, 404)

    def test_rejects_invalid_collections(self):
        response = self.client.post("/api/collections", json={"name": "x", "items": ["not-a-key"]})
        self.assertEqual(response.status_code, 400)
        self.assertIn("Invalid NFT key", response.json["error"])

    def test_limits_the_number_of_collections(self):
        with patch.object(app_module, "MAX_COLLECTIONS", 2):
            for i in range(2):
                self.assertEqual(self.client.post("/api/collections", json={"name": f"c{i}"}).status_code, 201)
            self.assertEqual(self.client.post("/api/collections", json={"name": "c3"}).status_code, 400)

    def test_rejects_oversized_requests(self):
        response = self.client.post("/api/collections", data="x" * (300 * 1024), content_type="application/json")
        self.assertEqual(response.status_code, 413)


if __name__ == "__main__":
    unittest.main()
