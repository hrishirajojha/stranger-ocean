# Iteration 12 - Map badge: GET/POST /api/stamps/seen (per identity, persisted, auth required) + stamps book regression
import os
import time
from datetime import datetime, timezone
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


def H(tok):
    return {"X-Stranger-Token": tok, "Content-Type": "application/json"}


def ident():
    r = requests.post(f"{API}/identity")
    assert r.status_code == 200, r.text
    return r.json()["token"]


def parse(s):
    d = datetime.fromisoformat(s.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


# seen: fresh identity has null seen_at
def test_seen_initially_null():
    t = ident()
    r = requests.get(f"{API}/stamps/seen", headers=H(t))
    assert r.status_code == 200, r.text
    assert r.json() == {"seen_at": None}


# seen: POST sets recent time and GET returns the same (persisted)
def test_mark_seen_persists():
    t = ident()
    r = requests.post(f"{API}/stamps/seen", headers=H(t))
    assert r.status_code == 200, r.text
    at = r.json()["seen_at"]
    assert isinstance(at, str)
    assert abs((datetime.now(timezone.utc) - parse(at)).total_seconds()) < 60
    g = requests.get(f"{API}/stamps/seen", headers=H(t)).json()
    assert g["seen_at"] == at
    time.sleep(1.1)
    at2 = requests.post(f"{API}/stamps/seen", headers=H(t)).json()["seen_at"]
    assert parse(at2) > parse(at)
    assert requests.get(f"{API}/stamps/seen", headers=H(t)).json()["seen_at"] == at2


# seen: isolated per identity
def test_seen_isolated():
    a, b = ident(), ident()
    requests.post(f"{API}/stamps/seen", headers=H(a))
    assert requests.get(f"{API}/stamps/seen", headers=H(b)).json()["seen_at"] is None


# seen: auth required
def test_seen_requires_token():
    r1 = requests.get(f"{API}/stamps/seen")
    r2 = requests.post(f"{API}/stamps/seen")
    assert r1.status_code in (401, 403), r1.status_code
    assert r2.status_code in (401, 403), r2.status_code


# seen vs collected_at: stamps collected after seen_at are newer (badge math)
def test_collect_after_seen_is_newer():
    t = ident()
    seen = requests.post(f"{API}/stamps/seen", headers=H(t)).json()["seen_at"]
    items = requests.get(f"{API}/letters/ocean", headers=H(t)).json()
    items = items if isinstance(items, list) else items.get("letters") or items.get("items") or []
    assert items, "no ocean letters"
    time.sleep(0.05)
    got = None
    for x in items:
        r = requests.post(f"{API}/stamps/collect", json={"letter_id": x["id"]}, headers=H(t))
        if r.status_code == 200 and r.json().get("collected"):
            got = r.json()
            break
    assert got, "could not collect any stamp"
    book = requests.get(f"{API}/stamps", headers=H(t)).json()
    letters = [l for b in book for l in b["letters"]]
    assert len(letters) == 1
    assert parse(letters[0]["collected_at"]) > parse(seen)
