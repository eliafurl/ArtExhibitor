"""Which network interface the backend listens on, and which pages may call it.

Two modes:
- local (default): only this computer can reach the server.
- remote (ART_EXHIBITOR_REMOTE=1): other devices on the same network can too, e.g. a
  phone used as a remote. The server listens on every interface.

The server serves the page itself, so the page and the API share an address and need
no CORS. CORS is for a page served from elsewhere (VITE_API_URL): from
http://localhost:3000, and in remote mode from a private network address (192.168.x.x,
10.x.x.x, 172.16–31.x.x) or a .local name on port 3000.

FLASK_HOST and CORS_ORIGINS still work in both modes, to override or add to these.
"""
import os
import re
from typing import List, Mapping, Optional, Union

FRONTEND_PORT = 3000
LOCAL_ORIGINS = [f"http://localhost:{FRONTEND_PORT}", f"http://127.0.0.1:{FRONTEND_PORT}"]

_OCTET = r"(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)"
_PRIVATE_HOST = (
    rf"(10\.{_OCTET}\.{_OCTET}\.{_OCTET}"
    rf"|192\.168\.{_OCTET}\.{_OCTET}"
    rf"|172\.(1[6-9]|2\d|3[01])\.{_OCTET}\.{_OCTET}"
    r"|[A-Za-z0-9-]+\.local)"
)
# A page opened from another device on the network, e.g. http://192.168.1.20:3000
LAN_ORIGIN = re.compile(rf"^http://{_PRIVATE_HOST}:{FRONTEND_PORT}$")

Origin = Union[str, "re.Pattern[str]"]


def _truthy(value: Optional[str]) -> bool:
    return (value or "").strip().lower() in ("1", "true", "yes", "on")


def is_remote(env: Mapping[str, str] = os.environ) -> bool:
    """True when other devices on the network should be able to use the API."""
    return _truthy(env.get("ART_EXHIBITOR_REMOTE"))


def bind_host(env: Mapping[str, str] = os.environ) -> str:
    """The interface to listen on: FLASK_HOST if set, else all interfaces in remote mode."""
    return env.get("FLASK_HOST") or ("0.0.0.0" if is_remote(env) else "127.0.0.1")


def cors_origins(env: Mapping[str, str] = os.environ) -> List[Origin]:
    """Browser origins allowed to call the API.

    CORS_ORIGINS (comma-separated) replaces the local defaults when set; remote mode
    adds every private network address on the frontend's port.
    """
    configured = [o.strip() for o in env.get("CORS_ORIGINS", "").split(",") if o.strip()]
    origins: List[Origin] = configured or list(LOCAL_ORIGINS)
    if is_remote(env):
        origins.append(LAN_ORIGIN)
    return origins
