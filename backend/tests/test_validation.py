import unittest

from src.application.validation import (
    MAX_ITEMS,
    MAX_NAME_LENGTH,
    ValidationError,
    validate_collection_changes,
    validate_new_collection,
    validate_settings,
    validate_wallet,
)

WALLET = "0x" + "aB" * 20


class TestWallet(unittest.TestCase):
    def test_accepts_and_trims_a_valid_address(self):
        self.assertEqual(validate_wallet(f"  {WALLET} "), WALLET)

    def test_rejects_malformed_addresses(self):
        for bad in ["0x123", "abc", WALLET + "0", None, 42, "0x" + "zz" * 20]:
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                validate_wallet(bad)


class TestSettings(unittest.TestCase):
    def test_accepts_partial_updates_and_lowercases_colors(self):
        self.assertEqual(validate_settings({"interval": 5000}), {"interval": 5000})
        self.assertEqual(validate_settings({"background": "#1E3A8A"}), {"background": "#1e3a8a"})
        self.assertEqual(validate_settings({"details": {"date": False}}), {"details": {"date": False}})
        self.assertEqual(validate_settings({"paused": True, "showPosition": False, "videos": False}),
                         {"paused": True, "showPosition": False, "videos": False})
        self.assertEqual(validate_settings({"panelSize": "large", "textSize": "small"}),
                         {"panelSize": "large", "textSize": "small"})

    def test_rejects_bad_values(self):
        for bad in [
            {}, [], "x",
            {"interval": 500}, {"interval": 3_600_001}, {"interval": "5000"}, {"interval": True}, {"interval": 1.5},
            {"background": "red"}, {"background": "#fff"}, {"background": 0},
            {"volume": 3},
            {"details": {}}, {"details": []}, {"details": {"price": True}}, {"details": {"date": "no"}},
            {"panelSize": "huge"}, {"textSize": 2}, {"paused": "yes"}, {"paused": 0}, {"showPosition": None}, {"videos": "off"}, {"textSize": None}, {"panelSize": ["small"]},
        ]:
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                validate_settings(bad)


class TestNewCollection(unittest.TestCase):
    def test_cleans_a_collection(self):
        result = validate_new_collection(
            {"id": "col-1", "name": "  Night  ", "enabled": True, "items": ["0xa:1", "0xa:1", "0xb:22"]}
        )
        self.assertEqual(result, {"id": "col-1", "name": "Night", "enabled": True, "items": ["0xa:1", "0xb:22"]})

    def test_generates_an_id_and_defaults(self):
        result = validate_new_collection({"name": "x"})
        self.assertRegex(result["id"], r"^col-[0-9a-f]{12}$")
        self.assertEqual((result["enabled"], result["items"]), (False, []))

    def test_an_empty_collection_is_never_enabled(self):
        self.assertFalse(validate_new_collection({"name": "x", "enabled": True})["enabled"])

    def test_caps_the_name_length(self):
        self.assertEqual(len(validate_new_collection({"name": "x" * 100})["name"]), MAX_NAME_LENGTH)

    def test_rejects_bad_input(self):
        for bad in [
            None, [],
            {"name": ""}, {"name": "   "}, {"name": 5},
            {"name": "x", "id": "has space"}, {"name": "x", "id": "x" * 65},
            {"name": "x", "enabled": "yes"},
            {"name": "x", "items": "0xa:1"}, {"name": "x", "items": ["0xA:1"]}, {"name": "x", "items": ["0xa:abc"]},
            {"name": "x", "items": [f"0xa:{i}" for i in range(MAX_ITEMS + 1)]},
            {"name": "x", "extra": 1},
        ]:
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                validate_new_collection(bad)


class TestCollectionChanges(unittest.TestCase):
    def test_partial_changes(self):
        self.assertEqual(validate_collection_changes({"name": " New "}, ["0xa:1"]), {"name": "New"})
        self.assertEqual(validate_collection_changes({"enabled": True}, ["0xa:1"]), {"enabled": True})

    def test_emptying_or_enabling_an_empty_collection_disables_it(self):
        self.assertEqual(validate_collection_changes({"items": []}, ["0xa:1"]), {"items": [], "enabled": False})
        self.assertEqual(validate_collection_changes({"enabled": True}, []), {"enabled": False})

    def test_rejects_bad_changes(self):
        for bad in [{}, None, {"id": "other"}, {"enabled": 1}, {"items": [3]}]:
            with self.subTest(bad=bad), self.assertRaises(ValidationError):
                validate_collection_changes(bad, ["0xa:1"])


if __name__ == "__main__":
    unittest.main()
