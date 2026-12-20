import threading
import unittest

from src.application.events import ChangeFeed


class TestChangeFeed(unittest.TestCase):
    def setUp(self):
        self.feed = ChangeFeed()

    def test_a_change_made_after_connecting_is_announced(self):
        events = self.feed.stream()
        self.feed.publish()  # before the first read: must not be missed
        self.assertIn("retry:", next(events))
        self.assertIn("event: change", next(events))

    def test_a_waiting_page_is_woken(self):
        events = self.feed.stream()
        next(events)
        timer = threading.Timer(0.05, self.feed.publish)
        timer.start()
        self.addCleanup(timer.join)
        self.assertIn("event: change", next(events))

    def test_a_quiet_connection_gets_heartbeats(self):
        events = self.feed.stream(heartbeat=0.01)
        next(events)
        self.assertTrue(next(events).startswith(":"))

    def test_every_page_is_told(self):
        pages = [self.feed.stream(), self.feed.stream()]
        self.feed.publish()
        for page in pages:
            next(page)
            self.assertIn("event: change", next(page))
