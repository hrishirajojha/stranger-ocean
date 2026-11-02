# Iteration 9 - stamp collecting: POST /api/stamps/collect, GET /api/stamps aggregation, own/test/404 rules, DELETE /api/me
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


def H(tok):
    return {"X-Stranger-Token": tok, "Content-Type": "application/json"}


def ident():
    r = requests.post(f"{API}/identity")
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def tok():
    return ident()


@pytest.fixture(scope="module")
def demo_letters(tok):
    r = requests.get(f"{API}/letters/ocean", headers=H(tok))
    assert r.status_code == 200, r.text
    data = r.json()
    items = data if isinstance(data, list) else data.get("letters") or data.get("items") or []
    full = [requests.get(f"{API}/letters/{x['id']}", headers=H(tok)).json() for x in items]
    demos = [x for x in full if x.get("id") and not x.get("is_mine")]
    assert len(demos) >= 3, f"need demo letters, got {len(items)}"
    # pick 3 different countries
    by_c = {}
    for d in demos:
        by_c.setdefault(d.get("country"), d)
    assert len(by_c) >= 3, f"demo countries: {list(by_c)}"
    return list(by_c.values())[:3], demos


# Stamps: empty book
def test_empty_book(tok):
    r = requests.get(f"{API}/stamps", headers=H(tok))
    assert r.status_code == 200
    assert r.json() == []


# Stamps: first collect true, repeat false
def test_collect_once(tok, demo_letters):
    L = demo_letters[0][0]
    r = requests.post(f"{API}/stamps/collect", json={"letter_id": L["id"]}, headers=H(tok))
    assert r.status_code == 200, r.text
    assert r.json()["collected"] is True
    assert r.json()["country"] == L["country"]
    r2 = requests.post(f"{API}/stamps/collect", json={"letter_id": L["id"]}, headers=H(tok))
    assert r2.status_code == 200
    assert r2.json()["collected"] is False


# Stamps: aggregation across 3 countries + repeat counts in same country
def test_aggregation(tok, demo_letters):
    three, demos = demo_letters
    for L in three[1:]:
        r = requests.post(f"{API}/stamps/collect", json={"letter_id": L["id"]}, headers=H(tok))
        assert r.json()["collected"] is True
    # a second letter from same country as three[0] if exists
    extra = next((d for d in demos if d["country"] == three[0]["country"] and d["id"] != three[0]["id"]), None)
    if extra:
        assert requests.post(f"{API}/stamps/collect", json={"letter_id": extra["id"]}, headers=H(tok)).json()["collected"] is True
    book = requests.get(f"{API}/stamps", headers=H(tok)).json()
    by = {b["country"]: b for b in book}
    assert set(L["country"] for L in three) <= set(by)
    for b in book:
        assert b["count"] == len(b["letter_ids"]) == len(b["letters"])
        assert isinstance(b["first_collected"], str)
        for l in b["letters"]:
            assert l["id"] in b["letter_ids"]
            assert isinstance(l["first_line"], str) and l["first_line"]
    if extra:
        assert by[three[0]["country"]]["count"] == 2


# Stamps: own letter refused
def test_own_letter(tok):
    r = requests.post(f"{API}/letters", json={"title": "TEST_ stamp own", "content": "TEST_ This is my own letter about the sea and the quiet nights, written for testing stamps.", "category": "Life"}, headers=H(tok))
    assert r.status_code in (200, 201), r.text
    lid = r.json()["id"]
    c = requests.post(f"{API}/stamps/collect", json={"letter_id": lid}, headers=H(tok))
    assert c.status_code == 200
    assert c.json() == {"collected": False, "reason": "own"}


# Stamps: test letter (from other test identity) refused
def test_test_letter(tok):
    other = ident()
    r = requests.post(f"{API}/letters", json={"title": "TEST_ other", "content": "TEST_ A letter from another test stranger about the morning light on the water.", "category": "Life"}, headers=H(other))
    lid = r.json()["id"]
    c = requests.post(f"{API}/stamps/collect", json={"letter_id": lid}, headers=H(tok))
    assert c.json()["collected"] is False and c.json()["reason"] == "test"


# Stamps: unknown id 404, no token 401
def test_unknown_and_unauth(tok):
    assert requests.post(f"{API}/stamps/collect", json={"letter_id": "nope-xyz"}, headers=H(tok)).status_code == 404
    assert requests.get(f"{API}/stamps").status_code in (401, 403)
    assert requests.post(f"{API}/stamps/collect", json={}, headers=H(tok)).status_code == 422


# Stamps: DELETE /api/me removes stamps
def test_delete_me_removes_stamps(demo_letters):
    from pymongo import MongoClient
    from dotenv import dotenv_values
    env = dotenv_values("/app/backend/.env")
    mdb = MongoClient(env["MONGO_URL"])[os.environ["DB_NAME"]]
    t = ident()
    me = requests.get(f"{API}/me", headers=H(t)).json()
    uid = me.get("id") or me.get("user", {}).get("id")
    L = demo_letters[0][0]
    assert requests.post(f"{API}/stamps/collect", json={"letter_id": L["id"]}, headers=H(t)).json()["collected"] is True
    if uid:
        assert mdb.stamps.count_documents({"user_id": uid}) == 1
    assert requests.delete(f"{API}/me", headers=H(t)).status_code == 200
    if uid:
        assert mdb.stamps.count_documents({"user_id": uid}) == 0
    assert requests.get(f"{API}/stamps", headers=H(t)).status_code in (401, 403)
