# Iteration 8 - emotion tagging at publish (Claude Haiku + keyword fallback), /letters/ocean includes emotion, live DB all tagged
import os
import asyncio
import pytest
import requests
from dotenv import dotenv_values
from pymongo import MongoClient

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
EMOTIONS = {"hopeful", "tender", "sad", "grieving", "joyful", "nostalgic", "anxious"}
_env = dotenv_values("/app/backend/.env")
mdb = MongoClient(_env["MONGO_URL"])[os.environ["DB_NAME"]]
live_db = MongoClient(_env["MONGO_URL"])[_env["DB_NAME"]]


def H(tok):
    return {"X-Stranger-Token": tok, "Content-Type": "application/json"}


def ident():
    r = requests.post(f"{API}/identity")
    assert r.status_code == 200, r.text
    return r.json()["token"]


SAMPLES = [
    ("grieving", "TEST_ My grandmother passed away last spring. I still set out two cups at breakfast and then remember the funeral and the quiet after."),
    ("joyful", "TEST_ Today was the best day. My little sister laughed so hard at the dog chasing bubbles that we all ended up on the grass, so happy and silly."),
    ("anxious", "TEST_ I am so worried about tomorrow's interview. My heart races and I keep panicking that I will freeze and forget every word I know."),
]


@pytest.fixture(scope="module")
def letters():
    a, b = ident(), ident()
    out = []
    for exp, content in SAMPLES:
        r = requests.post(f"{API}/letters", headers=H(a), json={"title": "TEST_emotion", "category": "Life", "content": content}, timeout=60)
        assert r.status_code == 200, r.text
        out.append((exp, r.json()))
    yield {"a": a, "b": b, "letters": out}
    for _, L in out:
        mdb.letters.delete_one({"id": L["id"]})


class TestEmotionPublish:
    def test_create_returns_emotion(self, letters):
        for exp, L in letters["letters"]:
            assert L.get("emotion") in EMOTIONS, L
            print(f"expected~{exp} got={L['emotion']}")

    def test_emotion_matches_obvious(self, letters):
        hits = sum(1 for exp, L in letters["letters"] if L["emotion"] == exp)
        assert hits >= 2, [(e, L["emotion"]) for e, L in letters["letters"]]

    def test_persisted(self, letters):
        for _, L in letters["letters"]:
            assert mdb.letters.find_one({"id": L["id"]})["emotion"] == L["emotion"]

    def test_get_letter_has_emotion(self, letters):
        _, L = letters["letters"][0]
        r = requests.get(f"{API}/letters/{L['id']}", headers=H(letters["b"]))
        assert r.status_code == 200
        assert r.json()["emotion"] == L["emotion"]

    def test_ocean_items_include_emotion(self, letters):
        r = requests.get(f"{API}/letters/ocean", headers=H(letters["b"]), params={"limit": 120})
        assert r.status_code == 200
        d = r.json()
        print("items with emotion key:", sum("emotion" in x for x in d), "/", len(d))
        mine = {L["id"]: L["emotion"] for _, L in letters["letters"]}
        found = [x for x in d if x["id"] in mine]
        assert found, "test letters not in ocean of other user"
        for x in found:
            assert x["emotion"] == mine[x["id"]]


class TestFallback:
    def test_keyword_fallback(self, monkeypatch):
        import sys
        sys.path.insert(0, "/app/backend")
        import moderation

        async def boom(*a, **k):
            raise RuntimeError("down")
        monkeypatch.setattr(moderation, "_ask", boom)
        assert asyncio.run(moderation.tag_emotion("She passed away and the funeral was grey")) == "grieving"
        assert asyncio.run(moderation.tag_emotion("I am so worried")) == "anxious"
        assert asyncio.run(moderation.tag_emotion("Just a note about clouds")) == "tender"


class TestLiveDB:
    def test_all_published_letters_tagged(self):
        q = {"status": "published", "is_test": {"$ne": True}}
        total = live_db.letters.count_documents(q)
        missing = live_db.letters.count_documents({**q, "emotion": {"$exists": False}})
        bad = live_db.letters.count_documents({**q, "emotion": {"$nin": list(EMOTIONS)}})
        demo = live_db.letters.count_documents({**q, "is_demo": True})
        dist = list(live_db.letters.aggregate([{"$match": q}, {"$group": {"_id": "$emotion", "n": {"$sum": 1}}}]))
        print(f"total={total} demo={demo} missing={missing} bad={bad} dist={dist}")
        assert total > 0 and missing == 0 and bad == 0
