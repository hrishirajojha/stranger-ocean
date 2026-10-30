# Identity per-device rate limit (3/hour per X-Device-Id) + heavy letter crisis flow + core regression
import os, uuid
import pytest
import requests
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")


def new_identity(device=None):
    return requests.post(f"{BASE_URL}/api/identity", headers={"X-Device-Id": device or f"TEST_{uuid.uuid4()}"}, timeout=30)


# --- Identity creation & per-device limit ---
class TestIdentityLimit:
    def test_create_identity_shape(self):
        r = new_identity()
        assert r.status_code == 200
        d = r.json()
        assert isinstance(d["token"], str) and len(d["token"]) > 20
        assert d["stranger_id"].startswith("Stranger #")
        me = requests.get(f"{BASE_URL}/api/me", headers={"X-Stranger-Token": d["token"]}, timeout=30)
        assert me.status_code == 200 and me.json()["stranger_id"] == d["stranger_id"]

    def test_same_device_4th_is_429(self):
        dev = f"TEST_dev_{uuid.uuid4()}"
        codes = [new_identity(dev).status_code for _ in range(3)]
        assert codes == [200, 200, 200]
        r = new_identity(dev)
        assert r.status_code == 429
        assert "Please try again in a few minutes" in r.json()["detail"]

    def test_different_devices_ok(self):
        codes = [new_identity().status_code for _ in range(4)]
        assert codes == [200, 200, 200, 200]


# --- Heavy (crisis) letter is flagged for other readers ---
class TestHeavyLetter:
    def test_crisis_letter_flags(self):
        a = new_identity().json()["token"]; b = new_identity().json()["token"]
        r = requests.post(f"{BASE_URL}/api/letters", headers={"X-Stranger-Token": a}, timeout=90,
                          json={"title": "TEST_heavy_rl", "content": "Some nights I dont want to be alive anymore. I am so tired of everything.", "crisis_choice": "send"})
        assert r.status_code == 200, r.text
        lid = r.json()["id"]
        g = requests.get(f"{BASE_URL}/api/letters/{lid}", headers={"X-Stranger-Token": b}, timeout=30)
        assert g.status_code == 200
        d = g.json()
        assert d["heavy"] is True and d["crisis"] is True and d["is_mine"] is False
        pytest.heavy_id = lid

    def test_ocean_and_random(self):
        t = new_identity().json()["token"]
        o = requests.get(f"{BASE_URL}/api/letters/ocean", headers={"X-Stranger-Token": t}, timeout=30)
        assert o.status_code == 200 and isinstance(o.json(), list) and len(o.json()) > 0
        rnd = requests.get(f"{BASE_URL}/api/letters/random", headers={"X-Stranger-Token": t}, timeout=30)
        assert rnd.status_code == 200 and rnd.json()["content"]
