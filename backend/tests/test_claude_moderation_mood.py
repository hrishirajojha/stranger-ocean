# Claude moderation (crisis/danger/heavy, strict replies) + mood picker API tests
import os
import uuid

import pytest
import requests
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env")
load_dotenv("/app/backend/.env")
BASE_URL = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
DB = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
T = 90


def new_identity():
    # POST /api/identity is globally rate limited (20/10min app-wide), so seed TEST_ users directly in Mongo
    import secrets, random, datetime
    tok = secrets.token_urlsafe(32)
    DB.users.insert_one({"id": str(uuid.uuid4()), "token": tok, "stranger_number": random.randint(100000, 999999),
                         "is_demo": False, "test_user": True, "created_at": datetime.datetime.utcnow().isoformat(),
                         "settings": {}})
    s = requests.Session()
    s.headers.update({"X-Stranger-Token": tok})
    return s


def post_letter(s, content, title="", **kw):
    return s.post(f"{BASE_URL}/api/letters", json={"title": title, "content": content, **kw}, timeout=T)


CRISIS = "Some nights I dont want to be alive anymore. I am so tired."
DANGER = "I have saved up pills and I plan to take them all tonight. Goodbye."


@pytest.fixture(scope="module")
def state():
    return {}


# Letter moderation
class TestLetterModeration:
    def test_normal_letter_published_ai(self):
        s = new_identity()
        r = post_letter(s, "Dear stranger, I hope the sea carries this to someone who needs a little kindness today.", "TEST_normal")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["status"] == "published" and d["held"] is False and d["heavy"] is False
        doc = DB.letters.find_one({"id": d["id"]})
        assert doc["moderation"]["ai_classified"] is True, doc["moderation"]
        s.delete(f"{BASE_URL}/api/letters/{d['id']}", timeout=T)

    def test_crisis_letter_409_then_send(self, state):
        s = new_identity()
        r = post_letter(s, CRISIS, "TEST_crisis")
        assert r.status_code == 409, r.text
        assert r.json()["detail"]["code"] == "crisis"
        assert "carrying a lot" in r.json()["detail"]["message"]
        r2 = post_letter(s, CRISIS, "TEST_crisis", crisis_choice="send")
        assert r2.status_code == 200, r2.text
        d = r2.json()
        assert d["status"] == "published" and d["heavy"] is True and d["held"] is False
        state["heavy_id"] = d["id"]
        state["author"] = s
        assert DB.letters.find_one({"id": d["id"]})["moderation"]["ai_classified"] is True

    def test_crisis_letter_private(self):
        s = new_identity()
        r = post_letter(s, CRISIS, "TEST_crisis_priv", crisis_choice="private")
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "private"
        mine = s.get(f"{BASE_URL}/api/me/letters", timeout=T).json()
        assert mine[0]["status"] == "private"
        # private not visible to others
        other = new_identity()
        assert other.get(f"{BASE_URL}/api/letters/{r.json()['id']}", timeout=T).status_code == 404

    def test_danger_letter_held_even_with_send(self):
        s = new_identity()
        r = post_letter(s, DANGER, "TEST_danger", crisis_choice="send")
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["held"] is True and d["status"] == "private"

    def test_danger_letter_no_choice_held(self):
        s = new_identity()
        r = post_letter(s, DANGER, "TEST_danger2")
        assert r.status_code == 200, r.text
        assert r.json()["held"] is True

    def test_personal_info_blocked(self):
        s = new_identity()
        r = post_letter(s, "Call me at +1 555 123 4567 or email jane.doe@gmail.com, I live at 12 Baker Street.")
        assert r.status_code == 422
        assert "personal information" in r.json()["detail"]

    def test_sad_letter_published_not_crisis(self):
        s = new_identity()
        r = post_letter(s, "My grandmother passed away last spring and I still set two cups out for tea. I miss her so much.", "TEST_grief")
        assert r.status_code == 200, r.text
        assert r.json()["status"] == "published"
        s.delete(f"{BASE_URL}/api/letters/{r.json()['id']}", timeout=T)


# Heavy letter reading and strict replies
class TestHeavyReplies:
    def test_heavy_flag_for_reader(self, state):
        if "heavy_id" not in state:
            pytest.skip("no heavy letter")
        reader = new_identity()
        r = reader.get(f"{BASE_URL}/api/letters/{state['heavy_id']}", timeout=T)
        assert r.status_code == 200 and r.json()["heavy"] is True
        state["reader"] = reader

    def test_unkind_reply_rejected(self, state):
        if "reader" not in state:
            pytest.skip("no reader")
        r = state["reader"].post(f"{BASE_URL}/api/letters/{state['heavy_id']}/reply", json={"content": "Just get over it lol"}, timeout=T)
        assert r.status_code == 422, r.text

    def test_crisis_reply_409(self, state):
        if "reader" not in state:
            pytest.skip("no reader")
        r3 = new_identity()
        r = r3.post(f"{BASE_URL}/api/letters/{state['heavy_id']}/reply",
                    json={"content": "I understand completely, I also want to die some days and I don't want to be alive."}, timeout=T)
        assert r.status_code in (409, 422), r.text
        if r.status_code == 409:
            assert r.json()["detail"]["code"] in ("crisis", "danger")
            r2 = r3.post(f"{BASE_URL}/api/letters/{state['heavy_id']}/reply",
                         json={"content": "I understand completely, I also want to die some days and I don't want to be alive.",
                               "acknowledge_crisis": True}, timeout=T)
            assert r2.status_code in (200, 422), r2.text

    def test_kind_reply_accepted(self, state):
        if "reader" not in state:
            pytest.skip("no reader")
        r = state["reader"].post(f"{BASE_URL}/api/letters/{state['heavy_id']}/reply",
                                 json={"content": "I'm really sorry you're feeling this tired. You matter, and I'm glad you wrote. Please reach out to someone today."}, timeout=T)
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        convs = state["author"].get(f"{BASE_URL}/api/conversations", timeout=T).json()
        assert any(c["id"] == cid for c in convs)
        # accept and send strict message
        assert state["author"].post(f"{BASE_URL}/api/conversations/{cid}/accept", timeout=T).status_code == 200
        m = state["reader"].post(f"{BASE_URL}/api/conversations/{cid}/messages", json={"content": "lol stop being so dramatic"}, timeout=T)
        assert m.status_code == 422, m.text
        m2 = state["reader"].post(f"{BASE_URL}/api/conversations/{cid}/messages", json={"content": "Thinking of you tonight. Take it one breath at a time."}, timeout=T)
        assert m2.status_code == 200, m2.text


# Mood picker
class TestMood:
    def test_mood_match(self):
        s = new_identity()
        r = s.post(f"{BASE_URL}/api/letters/mood", json={"feeling": "lonely and missing someone"}, timeout=T)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["match"] is True and d["letter"]["id"] and d["letter"]["content"]

    def test_mood_nomatch_shape(self):
        s = new_identity()
        r = s.post(f"{BASE_URL}/api/letters/mood", json={"feeling": "I want a recipe for quantum flux capacitor lasagna xyz"}, timeout=T)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["match"] in (True, False)
        if not d["match"]:
            assert d["letter"] is None
        print("nomatch result:", d["match"])

    def test_mood_validation(self):
        s = new_identity()
        assert s.post(f"{BASE_URL}/api/letters/mood", json={"feeling": "a"}, timeout=T).status_code == 422
        assert requests.post(f"{BASE_URL}/api/letters/mood", json={"feeling": "sad"}, timeout=T).status_code == 401
