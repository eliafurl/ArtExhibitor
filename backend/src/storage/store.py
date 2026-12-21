"""SQLite storage for the user's setup: wallets, display settings and collections.

NFT data itself is not stored: it is fetched from OpenSea and cached in memory, so
it stays current. Everything here is small, so each call opens no long transactions
and a single lock serialises access from Flask's request threads.
"""
import json
import os
import sqlite3
import threading
from typing import Dict, List, Optional

SCHEMA_VERSION = 1

# The NFT details shown next to the artwork, each switched on or off.
DETAIL_KEYS = ("title", "artist", "description", "collection", "date")
# How much of the screen the details take, and how large their text is.
SIZES = ("small", "medium", "large")
DEFAULT_SETTINGS = {
    "interval": 3000,
    "background": "#ffffff",
    "details": {key: True for key in DETAIL_KEYS},
    "panelSize": "medium",
    "textSize": "medium",
    # Paused from the Play tab: the display stays on the NFT it shows.
    "paused": False,
    # The text in the bottom-right corner: collection, position and "Paused".
    "showPosition": True,
    # Animated NFTs play their video; off, they show their still image (for slow connections).
    "videos": True,
}

_SCHEMA = """
CREATE TABLE IF NOT EXISTS wallets (
    address  TEXT PRIMARY KEY,
    position INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL             -- JSON-encoded
);
CREATE TABLE IF NOT EXISTS collections (
    id       TEXT PRIMARY KEY,
    name     TEXT NOT NULL,
    enabled  INTEGER NOT NULL,
    position INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS collection_items (
    collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
    position      INTEGER NOT NULL,
    nft_key       TEXT NOT NULL,
    PRIMARY KEY (collection_id, nft_key)
);
"""


class Store:
    def __init__(self, path: str = ":memory:"):
        if path != ":memory:":
            directory = os.path.dirname(os.path.abspath(path))
            os.makedirs(directory, exist_ok=True)
        self._lock = threading.Lock()
        self._db = sqlite3.connect(path, check_same_thread=False)
        self._db.row_factory = sqlite3.Row
        self._db.execute("PRAGMA foreign_keys = ON")
        with self._db:
            self._db.executescript(_SCHEMA)
            self._db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")

    def close(self):
        with self._lock:
            self._db.close()

    # ---- wallets -----------------------------------------------------------------

    def list_wallets(self) -> List[str]:
        with self._lock:
            rows = self._db.execute("SELECT address FROM wallets ORDER BY position").fetchall()
        return [r["address"] for r in rows]

    def add_wallet(self, address: str) -> None:
        """Appends a wallet; does nothing if it is already stored."""
        with self._lock, self._db:
            self._db.execute(
                "INSERT OR IGNORE INTO wallets (address, position) "
                "VALUES (?, (SELECT COALESCE(MAX(position), -1) + 1 FROM wallets))",
                (address,),
            )

    def remove_wallet(self, address: str) -> bool:
        with self._lock, self._db:
            cur = self._db.execute("DELETE FROM wallets WHERE address = ?", (address,))
        return cur.rowcount > 0

    # ---- settings ----------------------------------------------------------------

    def get_settings(self) -> Dict:
        with self._lock:
            rows = self._db.execute("SELECT key, value FROM settings").fetchall()
        stored = {r["key"]: json.loads(r["value"]) for r in rows}
        settings = {**DEFAULT_SETTINGS, **{k: v for k, v in stored.items() if k in DEFAULT_SETTINGS}}
        # Details added in a later version start with their default.
        settings["details"] = {**DEFAULT_SETTINGS["details"], **settings["details"]}
        return settings

    def update_settings(self, changes: Dict) -> Dict:
        """Saves `changes`. "details" may name only the details that change."""
        if "details" in changes:
            changes = {**changes, "details": {**self.get_settings()["details"], **changes["details"]}}
        with self._lock, self._db:
            self._db.executemany(
                "INSERT INTO settings (key, value) VALUES (?, ?) "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                [(k, json.dumps(v)) for k, v in changes.items()],
            )
        return self.get_settings()

    # ---- collections -------------------------------------------------------------

    def list_collections(self) -> List[Dict]:
        with self._lock:
            cols = self._db.execute(
                "SELECT id, name, enabled FROM collections ORDER BY position"
            ).fetchall()
            items = self._db.execute(
                "SELECT collection_id, nft_key FROM collection_items ORDER BY collection_id, position"
            ).fetchall()
        by_collection: Dict[str, List[str]] = {}
        for row in items:
            by_collection.setdefault(row["collection_id"], []).append(row["nft_key"])
        return [
            {"id": c["id"], "name": c["name"], "enabled": bool(c["enabled"]), "items": by_collection.get(c["id"], [])}
            for c in cols
        ]

    def get_collection(self, collection_id: str) -> Optional[Dict]:
        return next((c for c in self.list_collections() if c["id"] == collection_id), None)

    def count_collections(self) -> int:
        with self._lock:
            return self._db.execute("SELECT COUNT(*) FROM collections").fetchone()[0]

    def create_collection(self, collection: Dict) -> Dict:
        """Appends a collection. Raises KeyError if the id is already taken."""
        with self._lock, self._db:
            try:
                self._db.execute(
                    "INSERT INTO collections (id, name, enabled, position) "
                    "VALUES (?, ?, ?, (SELECT COALESCE(MAX(position), -1) + 1 FROM collections))",
                    (collection["id"], collection["name"], int(collection["enabled"])),
                )
            except sqlite3.IntegrityError:
                raise KeyError(collection["id"]) from None
            self._write_items(collection["id"], collection["items"])
        return self.get_collection(collection["id"])

    def update_collection(self, collection_id: str, changes: Dict) -> Optional[Dict]:
        """Applies name / enabled / items changes. Returns None if the id is unknown."""
        with self._lock, self._db:
            exists = self._db.execute("SELECT 1 FROM collections WHERE id = ?", (collection_id,)).fetchone()
            if not exists:
                return None
            if "name" in changes:
                self._db.execute("UPDATE collections SET name = ? WHERE id = ?", (changes["name"], collection_id))
            if "enabled" in changes:
                self._db.execute(
                    "UPDATE collections SET enabled = ? WHERE id = ?", (int(changes["enabled"]), collection_id)
                )
            if "items" in changes:
                self._db.execute("DELETE FROM collection_items WHERE collection_id = ?", (collection_id,))
                self._write_items(collection_id, changes["items"])
        return self.get_collection(collection_id)

    def delete_collection(self, collection_id: str) -> bool:
        with self._lock, self._db:
            cur = self._db.execute("DELETE FROM collections WHERE id = ?", (collection_id,))
        return cur.rowcount > 0

    def _write_items(self, collection_id: str, items: List[str]) -> None:
        # Caller holds the lock and the transaction.
        self._db.executemany(
            "INSERT INTO collection_items (collection_id, position, nft_key) VALUES (?, ?, ?)",
            [(collection_id, i, key) for i, key in enumerate(items)],
        )
