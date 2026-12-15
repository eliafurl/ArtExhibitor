import unittest

from flask import Flask
from flask_cors import CORS

from src.application.network import LAN_ORIGIN, LOCAL_ORIGINS, bind_host, cors_origins, is_remote

REMOTE = {"ART_EXHIBITOR_REMOTE": "1"}


class TestModes(unittest.TestCase):
    def test_local_by_default(self):
        self.assertFalse(is_remote({}))
        self.assertEqual(bind_host({}), "127.0.0.1")
        self.assertEqual(cors_origins({}), LOCAL_ORIGINS)

    def test_remote_mode(self):
        for value in ("1", "true", "YES", "on"):
            self.assertTrue(is_remote({"ART_EXHIBITOR_REMOTE": value}), value)
        self.assertFalse(is_remote({"ART_EXHIBITOR_REMOTE": "0"}))
        self.assertEqual(bind_host(REMOTE), "0.0.0.0")
        self.assertEqual(cors_origins(REMOTE), LOCAL_ORIGINS + [LAN_ORIGIN])

    def test_flask_host_overrides_both_modes(self):
        self.assertEqual(bind_host({"FLASK_HOST": "0.0.0.0"}), "0.0.0.0")
        self.assertEqual(bind_host({**REMOTE, "FLASK_HOST": "127.0.0.1"}), "127.0.0.1")

    def test_cors_origins_replace_the_local_defaults(self):
        env = {"CORS_ORIGINS": " http://a:3000 , ,http://b:3000"}
        self.assertEqual(cors_origins(env), ["http://a:3000", "http://b:3000"])
        self.assertEqual(cors_origins({**env, **REMOTE}), ["http://a:3000", "http://b:3000", LAN_ORIGIN])


class TestLanOrigin(unittest.TestCase):
    def test_private_addresses_on_the_frontend_port(self):
        for origin in (
            "http://192.168.1.86:3000",
            "http://10.0.0.5:3000",
            "http://172.16.0.1:3000",
            "http://172.31.255.254:3000",
            "http://my-mac.local:3000",
        ):
            self.assertTrue(LAN_ORIGIN.match(origin), origin)

    def test_rejects_public_addresses_other_ports_and_lookalikes(self):
        for origin in (
            "http://8.8.8.8:3000",
            "http://172.32.0.1:3000",
            "http://192.168.1.86:4000",
            "http://192.168.1.86",
            "https://192.168.1.86:3000",
            "http://192.168.1.86.evil.com:3000",
            "http://192.168.1.300:3000",
            "http://evil.com:3000",
            "http://192.168.1.86:3000.evil.com",
        ):
            self.assertFalse(LAN_ORIGIN.match(origin), origin)


class TestCorsHeaders(unittest.TestCase):
    """The origins list works with flask-cors as the app uses it."""

    def client(self, env):
        app = Flask(__name__)
        CORS(app, resources={r"/api/*": {"origins": cors_origins(env)}})
        app.add_url_rule("/api/", "home", lambda: "ok")
        return app.test_client()

    def allowed(self, client, origin):
        response = client.get("/api/", headers={"Origin": origin})
        return response.headers.get("Access-Control-Allow-Origin") == origin

    def test_local_mode_allows_only_this_computer(self):
        client = self.client({})
        self.assertTrue(self.allowed(client, "http://localhost:3000"))
        self.assertFalse(self.allowed(client, "http://192.168.1.86:3000"))

    def test_remote_mode_allows_the_network(self):
        client = self.client(REMOTE)
        self.assertTrue(self.allowed(client, "http://localhost:3000"))
        self.assertTrue(self.allowed(client, "http://192.168.1.86:3000"))
        self.assertFalse(self.allowed(client, "http://evil.com:3000"))


if __name__ == "__main__":
    unittest.main()
