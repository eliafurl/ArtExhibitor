"""Test setup shared by all backend tests."""
import os
import tempfile

# The Flask app opens its SQLite database at import time. Point it at a throwaway
# file so tests never read or write the real backend/data/art_exhibitor.db.
os.environ["ART_EXHIBITOR_DB"] = os.path.join(tempfile.mkdtemp(prefix="art-exhibitor-tests-"), "test.db")
