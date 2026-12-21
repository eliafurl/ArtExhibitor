import unittest

from src.utils.setup_env import OPENSEA_API_KEY, TEST_WALLET_1

# For tests that call the real OpenSea API. They run when backend/.env sets an API key
# and a test wallet, and are skipped when those are empty, as in CI.
requires_opensea = unittest.skipUnless(
    OPENSEA_API_KEY and TEST_WALLET_1,
    "calls OpenSea: needs OPENSEA_API_KEY and TEST_WALLET_1 (a real wallet with NFTs)",
)
