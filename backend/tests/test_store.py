import os
import tempfile
import unittest

from src.storage.store import DEFAULT_SETTINGS, Store


def collection(cid, items=("0xa:1",), name=None, enabled=False):
    return {"id": cid, "name": name or f"Col {cid}", "enabled": enabled, "items": list(items)}


class TestStore(unittest.TestCase):
    def setUp(self):
        self.store = Store()

    def tearDown(self):
        self.store.close()

    # wallets
    def test_wallets_keep_insertion_order_and_ignore_duplicates(self):
        self.store.add_wallet("0xB")
        self.store.add_wallet("0xA")
        self.store.add_wallet("0xB")
        self.assertEqual(self.store.list_wallets(), ["0xB", "0xA"])

    def test_remove_wallet(self):
        self.store.add_wallet("0xA")
        self.assertTrue(self.store.remove_wallet("0xA"))
        self.assertFalse(self.store.remove_wallet("0xA"))
        self.assertEqual(self.store.list_wallets(), [])

    # settings
    def test_settings_default_then_partial_updates(self):
        self.assertEqual(self.store.get_settings(), DEFAULT_SETTINGS)
        self.store.update_settings({"interval": 5000})
        self.assertEqual(self.store.update_settings({"background": "#000000"}),
                         {**DEFAULT_SETTINGS, "interval": 5000, "background": "#000000"})

    def test_details_update_one_at_a_time(self):
        self.store.update_settings({"details": {"date": False}})
        details = self.store.update_settings({"details": {"title": False}})["details"]
        self.assertEqual(details, {**DEFAULT_SETTINGS["details"], "title": False, "date": False})

    def test_details_missing_from_a_saved_setup_use_their_default(self):
        with self.store._lock, self.store._db:
            self.store._db.execute("INSERT INTO settings (key, value) VALUES ('details', '{\"date\": false}')")
        self.assertEqual(self.store.get_settings()["details"], {**DEFAULT_SETTINGS["details"], "date": False})

    # collections
    def test_create_and_list_collections_in_order(self):
        self.store.create_collection(collection("b", items=["0xb:1", "0xa:2"]))
        self.store.create_collection(collection("a", enabled=True))
        self.assertEqual(self.store.list_collections(), [
            {"id": "b", "name": "Col b", "enabled": False, "items": ["0xb:1", "0xa:2"]},
            {"id": "a", "name": "Col a", "enabled": True, "items": ["0xa:1"]},
        ])
        self.assertEqual(self.store.count_collections(), 2)

    def test_create_rejects_duplicate_id(self):
        self.store.create_collection(collection("a"))
        with self.assertRaises(KeyError):
            self.store.create_collection(collection("a"))

    def test_update_collection_fields_and_item_order(self):
        self.store.create_collection(collection("a", items=["0xa:1", "0xa:2"]))
        updated = self.store.update_collection("a", {"name": "New", "enabled": True, "items": ["0xa:2", "0xc:3"]})
        self.assertEqual(updated, {"id": "a", "name": "New", "enabled": True, "items": ["0xa:2", "0xc:3"]})
        self.assertIsNone(self.store.update_collection("missing", {"name": "x"}))

    def test_delete_collection_removes_its_items(self):
        self.store.create_collection(collection("a"))
        self.assertTrue(self.store.delete_collection("a"))
        self.assertFalse(self.store.delete_collection("a"))
        count = self.store._db.execute("SELECT COUNT(*) FROM collection_items").fetchone()[0]
        self.assertEqual(count, 0)

    def test_data_survives_reopening_the_file(self):
        path = os.path.join(tempfile.mkdtemp(), "nested", "db.sqlite")
        first = Store(path)
        first.add_wallet("0xA")
        first.update_settings({"interval": 7000})
        first.create_collection(collection("a", enabled=True))
        first.close()

        second = Store(path)
        self.assertEqual(second.list_wallets(), ["0xA"])
        self.assertEqual(second.get_settings()["interval"], 7000)
        self.assertEqual(second.list_collections()[0]["id"], "a")
        second.close()


if __name__ == "__main__":
    unittest.main()
