"""The backend serves the built frontend next to the API."""
import os
import tempfile
import unittest
from unittest.mock import patch

from src.application.app import app


class TestFrontend(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()
        self.build = tempfile.mkdtemp(prefix="art-exhibitor-build-")
        os.makedirs(os.path.join(self.build, "assets"))
        self.write("index.html", "<!DOCTYPE html><title>Art Exhibitor</title>")
        self.write("assets/index-abc123.js", "console.log('app')")
        self.write("favicon.svg", "<svg></svg>")
        patcher = patch("src.application.app.FRONTEND_BUILD", self.build)
        patcher.start()
        self.addCleanup(patcher.stop)

    def write(self, name, text):
        with open(os.path.join(self.build, name), "w") as f:
            f.write(text)

    def test_serves_the_page(self):
        response = self.client.get("/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"<title>Art Exhibitor</title>", response.data)
        self.assertEqual(response.headers["Cache-Control"], "no-cache")

    def test_serves_the_page_for_any_other_address(self):
        response = self.client.get("/some/where")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"<title>Art Exhibitor</title>", response.data)

    def test_serves_built_files_and_lets_browsers_keep_hashed_ones(self):
        response = self.client.get("/assets/index-abc123.js")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, b"console.log('app')")
        self.assertIn("immutable", response.headers["Cache-Control"])

        icon = self.client.get("/favicon.svg")
        self.assertEqual(icon.status_code, 200)
        self.assertNotIn("immutable", icon.headers.get("Cache-Control", ""))

    def test_never_serves_files_outside_the_build(self):
        secret = os.path.join(os.path.dirname(self.build), "art-exhibitor-secret.txt")
        with open(secret, "w") as f:
            f.write("secret")
        self.addCleanup(os.remove, secret)
        for path in ("/../art-exhibitor-secret.txt", "/%2e%2e/art-exhibitor-secret.txt", "/assets/../../art-exhibitor-secret.txt"):
            response = self.client.get(path)
            self.assertNotIn(b"secret", response.data, path)

    def test_unknown_api_addresses_are_not_found(self):
        for path in ("/api/nothing", "/api/wallets/0xabc/more"):
            response = self.client.get(path)
            self.assertEqual(response.status_code, 404, path)
            self.assertEqual(response.json, {"error": "Not found"})

    def test_the_api_still_answers(self):
        self.assertEqual(self.client.get("/api/").status_code, 200)

    def test_explains_when_the_page_is_not_built(self):
        os.remove(os.path.join(self.build, "index.html"))
        response = self.client.get("/")
        self.assertEqual(response.status_code, 503)
        self.assertIn(b"python3 start.py", response.data)


if __name__ == "__main__":
    unittest.main()
