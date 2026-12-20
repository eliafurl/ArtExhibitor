"""Input validation for the API. The API is open to the local network (anyone on it
can edit the setup), so every value is checked before it is stored."""
import re
import secrets
from typing import Dict, List

from src.storage.store import DETAIL_KEYS, SIZES

WALLET_RE = re.compile(r"^0x[0-9a-fA-F]{40}$")
COLLECTION_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
# Matches the frontend's nftKey(): "<lowercased contract>:<token id>".
NFT_KEY_RE = re.compile(r"^0x[0-9a-f]{1,64}:[0-9]{1,80}$")
COLOR_RE = re.compile(r"^#[0-9a-f]{6}$")

MAX_NAME_LENGTH = 60
MAX_ITEMS = 1000
MAX_COLLECTIONS = 200
MIN_INTERVAL_MS = 1000
MAX_INTERVAL_MS = 3_600_000  # 1 hour


class ValidationError(ValueError):
    """Raised with a message that is safe to return to the client."""


def validate_wallet(address) -> str:
    if not isinstance(address, str) or not WALLET_RE.match(address.strip()):
        raise ValidationError("Wallet address must be 0x followed by 40 hexadecimal characters")
    return address.strip()


def validate_settings(data) -> Dict:
    """Validates a partial settings update; returns the cleaned values."""
    if not isinstance(data, dict) or not data:
        raise ValidationError("Expected a JSON object with settings to change")
    unknown = set(data) - {"interval", "background", "details", "panelSize", "textSize", "paused", "showPosition", "videos"}
    if unknown:
        raise ValidationError(f"Unknown settings: {', '.join(sorted(unknown))}")

    cleaned = {}
    if "interval" in data:
        interval = data["interval"]
        # bool is an int subclass; reject it explicitly.
        if isinstance(interval, bool) or not isinstance(interval, int):
            raise ValidationError("interval must be an integer number of milliseconds")
        if not MIN_INTERVAL_MS <= interval <= MAX_INTERVAL_MS:
            raise ValidationError(f"interval must be between {MIN_INTERVAL_MS} and {MAX_INTERVAL_MS} ms")
        cleaned["interval"] = interval
    if "background" in data:
        background = data["background"]
        if not isinstance(background, str) or not COLOR_RE.match(background.lower()):
            raise ValidationError("background must be a color like #1e3a8a")
        cleaned["background"] = background.lower()
    if "details" in data:
        details = data["details"]
        if not isinstance(details, dict) or not details:
            raise ValidationError("details must be an object like {\"artist\": false}")
        unknown_details = set(details) - set(DETAIL_KEYS)
        if unknown_details:
            raise ValidationError(f"Unknown details: {', '.join(sorted(map(str, unknown_details)))}")
        if not all(isinstance(on, bool) for on in details.values()):
            raise ValidationError("Each detail must be true or false")
        cleaned["details"] = dict(details)
    for key in ("panelSize", "textSize"):
        if key in data:
            if data[key] not in SIZES:
                raise ValidationError(f"{key} must be one of: {', '.join(SIZES)}")
            cleaned[key] = data[key]
    for key in ("paused", "showPosition", "videos"):
        if key in data:
            if not isinstance(data[key], bool):
                raise ValidationError(f"{key} must be true or false")
            cleaned[key] = data[key]
    return cleaned


def _validate_name(name) -> str:
    if not isinstance(name, str) or not name.strip():
        raise ValidationError("name must be a non-empty string")
    return name.strip()[:MAX_NAME_LENGTH]


def _validate_items(items) -> List[str]:
    if not isinstance(items, list):
        raise ValidationError("items must be a list of NFT keys")
    if len(items) > MAX_ITEMS:
        raise ValidationError(f"A collection can hold at most {MAX_ITEMS} NFTs")
    cleaned, seen = [], set()
    for key in items:
        if not isinstance(key, str) or not NFT_KEY_RE.match(key):
            raise ValidationError(f"Invalid NFT key: {str(key)[:100]!r}")
        if key not in seen:  # drop duplicates, keep order
            seen.add(key)
            cleaned.append(key)
    return cleaned


def validate_show_now(data) -> Dict:
    """Validates the NFT to jump to: its key, and the collection it's played from, if any."""
    if not isinstance(data, dict):
        raise ValidationError("Expected a JSON object")
    unknown = set(data) - {"key", "collection"}
    if unknown:
        raise ValidationError(f"Unknown fields: {', '.join(sorted(unknown))}")
    key, collection = data.get("key"), data.get("collection")
    if not isinstance(key, str) or not NFT_KEY_RE.match(key):
        raise ValidationError("key must be an NFT key like 0x…:1")
    if collection is not None and (not isinstance(collection, str) or not COLLECTION_ID_RE.match(collection)):
        raise ValidationError("collection must be a collection id or null")
    return {"key": key, "collection": collection}


def validate_new_collection(data) -> Dict:
    """Validates a collection to create. The id may be chosen by the client (so the
    UI can show it immediately) or is generated here."""
    if not isinstance(data, dict):
        raise ValidationError("Expected a JSON object")
    unknown = set(data) - {"id", "name", "enabled", "items"}
    if unknown:
        raise ValidationError(f"Unknown fields: {', '.join(sorted(unknown))}")

    collection_id = data.get("id") or f"col-{secrets.token_hex(6)}"
    if not isinstance(collection_id, str) or not COLLECTION_ID_RE.match(collection_id):
        raise ValidationError("id may only contain letters, digits, '-' and '_' (max 64)")
    enabled = data.get("enabled", False)
    if not isinstance(enabled, bool):
        raise ValidationError("enabled must be true or false")
    items = _validate_items(data.get("items", []))
    return {
        "id": collection_id,
        "name": _validate_name(data.get("name")),
        # An empty collection would have nothing to show, so it can't be enabled.
        "enabled": enabled and len(items) > 0,
        "items": items,
    }


def validate_collection_changes(data, current_items: List[str]) -> Dict:
    """Validates a partial update of name / enabled / items."""
    if not isinstance(data, dict) or not data:
        raise ValidationError("Expected a JSON object with fields to change")
    unknown = set(data) - {"name", "enabled", "items"}
    if unknown:
        raise ValidationError(f"Unknown fields: {', '.join(sorted(unknown))}")

    changes = {}
    if "name" in data:
        changes["name"] = _validate_name(data["name"])
    if "items" in data:
        changes["items"] = _validate_items(data["items"])
    if "enabled" in data:
        if not isinstance(data["enabled"], bool):
            raise ValidationError("enabled must be true or false")
        changes["enabled"] = data["enabled"]

    items_after = changes.get("items", current_items)
    if not items_after:
        changes["enabled"] = False
    return changes
