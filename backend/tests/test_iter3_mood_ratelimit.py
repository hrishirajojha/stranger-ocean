# Iteration 3 spot-checks: mood fallback, device rate limit, Mongo rate_hits, static assets
import os, uuid, time
import pytest, requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")


def _identity(device=None):
    h = {"X-Device-Id": device or f"TEST_{uuid.uuid4()}"}
    return requests.post(f"{BASE_URL}/api/identity", headers=h, timeout=20)


@pytest.fixture(scope="module")
def token():
    r = _identity()
    assert r.status_code == 200
    return r.json()["token"]


# Mood endpoint: always returns a letter
@pytest.mark.parametrize("feeling", ["I miss my grandmother", "qwzx blorp fnark 42 zzz"])
def test_mood_returns_letter(token, feeling):
    t = time.time()
    r = requests.post(f"{BASE_URL}/api/letters/mood", json={"feeling": feeling},
                      headers={"X-Stranger-Token": token}, timeout=30)
    el = time.time() - t
    print(feeling, r.status_code, el, r.json().get("match"))
    assert r.status_code == 200
    d = r.json()
    assert isinstance(d["match"], bool)
    assert d["letter"] and d["letter"].get("id") and d["letter"].get("content")
    assert el < 15


def test_mood_validation(token):
    r = requests.post(f"{BASE_URL}/api/letters/mood", json={"feeling": "a"},
                      headers={"X-Stranger-Token": token}, timeout=20)
    assert r.status_code == 422


# Device identity rate limit: 4th within an hour -> 429
def test_device_rate_limit_and_mongo():
    dev = f"TEST_{uuid.uuid4()}"
    for i in range(3):
        assert _identity(dev).status_code == 200
    r = _identity(dev)
    assert r.status_code == 429
    assert "little fast" in r.json()["detail"]
    c = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017"))
    db = c[os.environ.get("DB_NAME", "test_database")]
    assert db.rate_hits.count_documents({"k": dev, "a": "identity_device"}) == 3
    idx = db.rate_hits.index_information()
    assert any(v.get("expireAfterSeconds") == 0 for v in idx.values())


# Static assets
@pytest.mark.parametrize("path", ["/manifest.webmanifest", "/favicon.svg", "/favicon.ico", "/video/day-sea.mp4"])
def test_static(path):
    r = requests.get(f"{BASE_URL}{path}", timeout=30, stream=True)
    print(path, r.status_code, r.headers.get("content-type"), r.headers.get("content-length"))
    assert r.status_code == 200
    assert "text/html" not in r.headers.get("content-type", "")
