# Iteration 7 - live arrivals: /letters/ocean (unread-first + read flag), /letters/ocean/new (since polling), reads recording
import os
import time
from datetime import datetime, timezone, timedelta
import pytest
import requests
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"


def _env(key):
    for line in open("/app/backend/.env"):
        if line.startswith(key + "="):
            return line.split("=", 1)[1].strip().strip('"')


mdb = MongoClient(_env("MONGO_URL"))[os.environ["DB_NAME"]]


def H(tok):
    return {"X-Stranger-Token": tok, "Content-Type": "application/json"}


def ident():
    r = requests.post(f"{API}/identity")
    assert r.status_code == 200, r.text
    return r.json()["token"]


@pytest.fixture(scope="module")
def ctx():
    a, b = ident(), ident()
    since = datetime.now(timezone.utc).isoformat()
    time.sleep(1)
    r = requests.post(f"{API}/letters", headers=H(a), json={
        "title": "TEST_live arrival", "category": "Life",
        "content": "TEST_ I planted basil on my windowsill today. It is small, but it made the kitchen smell like summer."})
    assert r.status_code == 200, r.text
    L = r.json()
    assert L["status"] == "published", L
    yield {"a": a, "b": b, "since": since, "letter": L}
    requests.delete(f"{API}/letters/{L['id']}", headers=H(a))
    mdb.letters.delete_one({"id": L["id"]})
    mdb.reads.delete_many({"letter_id": L["id"]})


# --- /letters/ocean/new ---
class TestOceanNew:
    def test_new_contains_letter_for_other(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": ctx["since"]})
        assert r.status_code == 200, r.text
        d = r.json()
        assert "now" in d and isinstance(d["now"], str)
        assert len(d["letters"]) <= 5
        ids = [x["id"] for x in d["letters"]]
        assert ctx["letter"]["id"] in ids
        for x in d["letters"]:
            assert set(x.keys()) - {"emotion"} == {"id", "category", "created_at", "read"}
            assert x["read"] is False
            assert x["created_at"] > ctx["since"]
        cs = [x["created_at"] for x in d["letters"]]
        assert cs == sorted(cs, reverse=True)

    def test_z_suffix_since(self, ctx):
        s = datetime.fromisoformat(ctx["since"]).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": s})
        assert r.status_code == 200
        assert ctx["letter"]["id"] in [x["id"] for x in r.json()["letters"]]

    def test_own_excluded(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["a"]), params={"since": ctx["since"]})
        assert r.status_code == 200
        assert ctx["letter"]["id"] not in [x["id"] for x in r.json()["letters"]]

    def test_category_filter(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": ctx["since"], "category": "Life"})
        assert ctx["letter"]["id"] in [x["id"] for x in r.json()["letters"]]
        assert all(x["category"] == "Life" for x in r.json()["letters"])
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": ctx["since"], "category": "Hope"})
        assert ctx["letter"]["id"] not in [x["id"] for x in r.json()["letters"]]

    def test_since_now_empty_of_letter(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": ctx["since"]})
        now = r.json()["now"]
        r2 = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": now})
        assert ctx["letter"]["id"] not in [x["id"] for x in r2.json()["letters"]]

    def test_old_since_max5(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": "2000-01-01T00:00:00+00:00"})
        assert r.status_code == 200
        assert len(r.json()["letters"]) == 5
        assert r.json()["letters"][0]["id"] == ctx["letter"]["id"] or r.json()["letters"][0]["created_at"] >= ctx["letter"]["created_at"]

    def test_invalid_since_422(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]), params={"since": "not-a-date"})
        assert r.status_code == 422

    def test_missing_since_422(self, ctx):
        r = requests.get(f"{API}/letters/ocean/new", headers=H(ctx["b"]))
        assert r.status_code == 422

    def test_no_token_401(self):
        r = requests.get(f"{API}/letters/ocean/new", params={"since": "2000-01-01T00:00:00Z"})
        assert r.status_code == 401


# --- /letters/ocean unread-first ---
class TestOceanList:
    def test_shape_and_newest_first(self, ctx):
        r = requests.get(f"{API}/letters/ocean", headers=H(ctx["b"]), params={"limit": 120})
        assert r.status_code == 200, r.text
        d = r.json()
        assert 0 < len(d) <= 120
        for x in d:
            assert set(x.keys()) - {"emotion"} == {"id", "category", "created_at", "read"}
        assert len({x["id"] for x in d}) == len(d), "duplicate ids"
        head = d[:10]
        assert all(x["read"] is False for x in head)
        cs = [x["created_at"] for x in head]
        assert cs == sorted(cs, reverse=True)
        assert d[0]["id"] == ctx["letter"]["id"]
        assert ctx["letter"]["id"] not in [x["id"] for x in requests.get(
            f"{API}/letters/ocean", headers=H(ctx["a"]), params={"limit": 120}).json()]

    @pytest.mark.parametrize("limit", [1, 5, 10, 11])
    def test_small_limits(self, ctx, limit):
        r = requests.get(f"{API}/letters/ocean", headers=H(ctx["b"]), params={"limit": limit})
        assert r.status_code == 200, f"limit={limit}: {r.status_code} {r.text[:200]}"
        assert len(r.json()) <= limit

    def test_read_letter_marked_or_excluded(self, ctx):
        lid = ctx["letter"]["id"]
        r = requests.get(f"{API}/letters/{lid}", headers=H(ctx["b"]))
        assert r.status_code == 200
        assert r.json()["content"] == ctx["letter"]["content"]
        d = requests.get(f"{API}/letters/ocean", headers=H(ctx["b"]), params={"limit": 120}).json()
        hit = [x for x in d if x["id"] == lid]
        if hit:
            assert hit[0]["read"] is True
            idx = d.index(hit[0])
            assert all(x["read"] is False for x in d[:idx])
        assert all(x["id"] != lid for x in d[:10])
        # /new also no longer returns read? (spec: read:false always) - just ensure works
        total_unread = sum(1 for x in d if not x["read"])
        print(f"ocean items={len(d)} unread={total_unread} read_letter_present={bool(hit)}")


# --- reads recording ---
class TestReads:
    def test_read_count_once(self, ctx):
        lid = ctx["letter"]["id"]
        for _ in range(3):
            assert requests.get(f"{API}/letters/{lid}", headers=H(ctx["b"])).status_code == 200
        doc = mdb.letters.find_one({"id": lid})
        assert doc.get("read_count") == 1
        assert mdb.reads.count_documents({"letter_id": lid}) == 1

    def test_author_no_read(self, ctx):
        lid = ctx["letter"]["id"]
        assert requests.get(f"{API}/letters/{lid}", headers=H(ctx["a"])).status_code == 200
        a_id = mdb.users.find_one({"token": ctx["a"]})["id"]
        assert mdb.reads.count_documents({"letter_id": lid, "user_id": a_id}) == 0
        assert mdb.letters.find_one({"id": lid}).get("read_count") == 1

    def test_reads_unique_index(self):
        idx = mdb.reads.index_information()
        print("reads indexes:", idx)
        assert any(v.get("unique") for k, v in idx.items() if k != "_id_")
