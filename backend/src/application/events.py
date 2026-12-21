"""Tells connected pages that the setup changed, with Server-Sent Events.

An event carries no data: a page that receives one reloads /api/state, so there is a
single way of reading the setup and a missed event does no harm.
"""
import threading
from typing import Iterator

# How often to write to a quiet connection, so one whose page is gone gets noticed
# (the write fails) and its thread ends.
HEARTBEAT_SECONDS = 15


class ChangeFeed:
    def __init__(self):
        self._changed = threading.Condition()
        self._version = 0

    def publish(self) -> None:
        """Wakes every connected page."""
        with self._changed:
            self._version += 1
            self._changed.notify_all()

    def stream(self, heartbeat: float = HEARTBEAT_SECONDS) -> Iterator[str]:
        """Server-Sent Events for one page, covering every change made after this call.
        Changes made in quick succession may arrive as one event."""
        with self._changed:
            seen = self._version
        return self._events(seen, heartbeat)

    def _events(self, seen: int, heartbeat: float) -> Iterator[str]:
        # Sent straight away, so the browser knows it's connected; reconnect after 2 s.
        yield "retry: 2000\n\n"
        while True:
            with self._changed:
                changed = self._changed.wait_for(lambda seen=seen: self._version != seen, timeout=heartbeat)
                seen = self._version
            yield "event: change\ndata: {}\n\n" if changed else ": still here\n\n"
