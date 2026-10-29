# Letters to a Stranger - backend regression tests (identity, letters, moderation, conversations, safety, admin)
import os
import time
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
API = f"{BASE_URL}/api"
ADMIN_KEY = "FXQAUAwqW-Qyw8mNlg67vElU"


def new_identity():
    r = requests.post(f"{API}/identity")
    assert r.status_code == 200, r.text
    return r.json()


def H(tok):
    return {"X-Stranger-Token": tok, "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def A():
    return new_identity()


@pytest.fixture(scope="session")
def B():
    return new_identity()


@pytest.fixture(scope="session")
def letter_a(A):
    r = requests.post(f"{API}/letters", headers=H(A["token"]), json={
        "title": "TEST_ to the night sky", "content": "TEST_ Sometimes I wonder if anyone else watches the same stars and feels a little less alone.",
        "category": "Hope"})
    assert r.status_code == 200, r.text
    return r.json()


# --- identity ---
class TestIdentity:
    def test_create_and_me(self, A):
        assert A["stranger_id"].startswith("Stranger #")
        assert isinstance(A["token"], str) and len(A["token"]) > 20
        r = requests.get(f"{API}/me", headers=H(A["token"]))
        assert r.status_code == 200
        assert r.json()["stranger_number"] == A["stranger_number"]
        assert "token" not in r.json()

    def test_me_no_token(self):
        assert requests.get(f"{API}/me").status_code == 401
        assert requests.get(f"{API}/me", headers=H("bogus-token-xyz")).status_code == 401

    def test_settings_patch(self, A):
        r = requests.patch(f"{API}/me/settings", headers=H(A["token"]), json={"notify_sound": False})
        assert r.status_code == 200 and r.json()["settings"]["notify_sound"] is False
        assert requests.get(f"{API}/me", headers=H(A["token"])).json()["settings"]["notify_sound"] is False
        requests.patch(f"{API}/me/settings", headers=H(A["token"]), json={"notify_sound": True})

    def test_restore(self, A):
        r = requests.post(f"{API}/identity/restore", json={"token": A["token"]})
        assert r.status_code == 200 and r.json()["stranger_number"] == A["stranger_number"]
        assert requests.post(f"{API}/identity/restore", json={"token": "nonexistent-token-123"}).status_code == 404


# --- letters / discovery ---
class TestLetters:
    def test_ocean_and_list(self, A):
        r = requests.get(f"{API}/letters/ocean", headers=H(A["token"]))
        assert r.status_code == 200 and len(r.json()) >= 24
        assert "id" in r.json()[0] and "_id" not in r.json()[0]
        lst = requests.get(f"{API}/letters", headers=H(A["token"]), params={"limit": 50}).json()
        assert len([x for x in lst if x["is_demo"]]) >= 24

    def test_random_category_exclude(self, A):
        r = requests.get(f"{API}/letters/random", headers=H(A["token"]), params={"category": "Love"})
        assert r.status_code == 200 and r.json()["category"] == "Love"
        first = r.json()["id"]
        r2 = requests.get(f"{API}/letters/random", headers=H(A["token"]), params={"category": "Love", "exclude": first})
        assert r2.status_code == 200
        love_count = len(requests.get(f"{API}/letters", headers=H(A["token"]), params={"category": "Love"}).json())
        if love_count > 1:
            assert r2.json()["id"] != first

    def test_validation_min_chars(self, A):
        r = requests.post(f"{API}/letters", headers=H(A["token"]), json={"content": "too short"})
        assert r.status_code == 422

    def test_moderation_blocks_personal_info(self, B):
        r = requests.post(f"{API}/letters", headers=H(B["token"]), json={
            "content": "Text me anytime at 555-201-8899 or write to jane.doe@gmail.com, I live at 42 Oak Street."})
        assert r.status_code == 422
        assert "personal information" in r.json()["detail"]

    def test_create_and_visible_to_others_not_self(self, A, B, letter_a):
        assert letter_a["status"] == "published" and letter_a["is_mine"] is True
        g = requests.get(f"{API}/letters/{letter_a['id']}", headers=H(B["token"]))
        assert g.status_code == 200 and g.json()["is_mine"] is False and g.json()["author"] == A["stranger_id"]
        ids_b = [x["id"] for x in requests.get(f"{API}/letters", headers=H(B["token"]), params={"category": "Hope"}).json()]
        assert letter_a["id"] in ids_b
        for _ in range(8):
            r = requests.get(f"{API}/letters/random", headers=H(A["token"]), params={"category": "Hope"})
            assert r.status_code == 200 and r.json()["id"] != letter_a["id"]
        mine = requests.get(f"{API}/me/letters", headers=H(A["token"])).json()
        assert letter_a["id"] in [x["id"] for x in mine]

    def test_save_unsave_touch(self, A, B, letter_a):
        lid = letter_a["id"]
        assert requests.post(f"{API}/letters/{lid}/save", headers=H(B["token"])).json()["saved"] is True
        assert lid in [x["id"] for x in requests.get(f"{API}/me/saved", headers=H(B["token"])).json()]
        assert requests.delete(f"{API}/letters/{lid}/save", headers=H(B["token"])).json()["saved"] is False
        assert lid not in [x["id"] for x in requests.get(f"{API}/me/saved", headers=H(B["token"])).json()]
        assert requests.post(f"{API}/letters/{lid}/touch", headers=H(B["token"])).json()["touched"] is True
        assert requests.get(f"{API}/letters/{lid}", headers=H(B["token"])).json()["touched"] is True
        notes = requests.get(f"{API}/notifications", headers=H(A["token"])).json()
        assert any(n["type"] == "touched" for n in notes)
        assert requests.post(f"{API}/letters/{lid}/touch", headers=H(B["token"])).json()["touched"] is False


# --- conversation journey ---
class TestConversation:
    def test_full_journey(self, A, B, letter_a):
        lid = letter_a["id"]
        r = requests.post(f"{API}/letters/{lid}/reply", headers=H(B["token"]), json={"content": "TEST_ Your letter made me smile today."})
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        assert r.json()["status"] == "pending"
        # duplicate reply
        assert requests.post(f"{API}/letters/{lid}/reply", headers=H(B["token"]), json={"content": "again hello"}).status_code == 409
        # own letter reply
        assert requests.post(f"{API}/letters/{lid}/reply", headers=H(A["token"]), json={"content": "self reply"}).status_code == 400
        uc = requests.get(f"{API}/notifications/unread-count", headers=H(A["token"])).json()
        assert uc["pending_requests"] >= 1 and uc["unread"] >= 1
        convs = requests.get(f"{API}/conversations", headers=H(A["token"])).json()
        c = [x for x in convs if x["id"] == cid][0]
        assert c["status"] == "pending" and c["role"] == "author" and c["unread"] >= 1
        # B cannot message while pending
        assert requests.post(f"{API}/conversations/{cid}/messages", headers=H(B["token"]), json={"content": "hi"}).status_code == 400
        # B cannot accept
        assert requests.post(f"{API}/conversations/{cid}/accept", headers=H(B["token"])).status_code == 400
        assert requests.post(f"{API}/conversations/{cid}/accept", headers=H(A["token"])).json()["status"] == "active"
        m1 = requests.post(f"{API}/conversations/{cid}/messages", headers=H(A["token"]), json={"content": "Thank you, stranger."})
        assert m1.status_code == 200 and m1.json()["mine"] is True
        m2 = requests.post(f"{API}/conversations/{cid}/messages", headers=H(B["token"]), json={"content": "Glad to meet you."})
        assert m2.status_code == 200
        msgs_b = requests.get(f"{API}/conversations/{cid}/messages", headers=H(B["token"])).json()
        contents = [m["content"] for m in msgs_b]
        assert "Thank you, stranger." in contents and "Glad to meet you." in contents
        assert any(m["system"] for m in msgs_b)
        # after param
        after = requests.get(f"{API}/conversations/{cid}/messages", headers=H(B["token"]), params={"after": m1.json()["created_at"]}).json()
        assert [m["content"] for m in after] == ["Glad to meet you."]
        # unread for A & mark read
        ca = requests.get(f"{API}/conversations/{cid}", headers=H(A["token"])).json()
        assert ca["unread"] >= 1
        assert requests.post(f"{API}/conversations/{cid}/read", headers=H(A["token"])).status_code == 200
        assert requests.get(f"{API}/conversations/{cid}", headers=H(A["token"])).json()["unread"] == 0
        # allow_messages=false
        requests.patch(f"{API}/me/settings", headers=H(A["token"]), json={"allow_messages": False})
        assert requests.post(f"{API}/conversations/{cid}/messages", headers=H(B["token"]), json={"content": "hello?"}).status_code == 403
        requests.patch(f"{API}/me/settings", headers=H(A["token"]), json={"allow_messages": True})
        # report conversation
        assert requests.post(f"{API}/conversations/{cid}/report", headers=H(A["token"]), json={"reason": "TEST_ spam"}).status_code == 200
        # third party cannot read
        # leave
        assert requests.post(f"{API}/conversations/{cid}/leave", headers=H(B["token"])).json()["status"] == "closed"
        assert cid not in [x["id"] for x in requests.get(f"{API}/conversations", headers=H(B["token"])).json()]
        assert requests.post(f"{API}/conversations/{cid}/messages", headers=H(A["token"]), json={"content": "x"}).status_code == 400

    def test_accept_requests_false(self, A, B, letter_a):
        # second letter so no 409 from previous convo (it is closed now anyway)
        requests.patch(f"{API}/me/settings", headers=H(A["token"]), json={"accept_requests": False})
        r = requests.post(f"{API}/letters/{letter_a['id']}/reply", headers=H(B["token"]), json={"content": "TEST_ another reply"})
        requests.patch(f"{API}/me/settings", headers=H(A["token"]), json={"accept_requests": True})
        assert r.status_code == 403

    def test_decline(self, A, B, letter_a):
        r = requests.post(f"{API}/letters/{letter_a['id']}/reply", headers=H(B["token"]), json={"content": "TEST_ trying again kindly"})
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        assert requests.post(f"{API}/conversations/{cid}/decline", headers=H(A["token"])).json()["status"] == "declined"
        assert cid not in [x["id"] for x in requests.get(f"{API}/conversations", headers=H(A["token"])).json()]

    def test_block_from_conversation(self, A, B, letter_a):
        # need new active conv - previous declined, so reply again
        r = requests.post(f"{API}/letters/{letter_a['id']}/reply", headers=H(B["token"]), json={"content": "TEST_ one last hello"})
        assert r.status_code == 200, r.text
        cid = r.json()["id"]
        assert requests.post(f"{API}/conversations/{cid}/block", headers=H(A["token"])).status_code == 200
        blocks = requests.get(f"{API}/blocks", headers=H(A["token"])).json()
        assert B["stranger_number"] in [b["stranger_number"] for b in blocks]
        # B can't see A's letter, can't reply
        assert requests.get(f"{API}/letters/{letter_a['id']}", headers=H(B["token"])).status_code == 404
        r2 = requests.post(f"{API}/letters/{letter_a['id']}/reply", headers=H(B["token"]), json={"content": "TEST_ blocked attempt"})
        assert r2.status_code == 403
        # unblock
        requests.delete(f"{API}/blocks/{B['stranger_number']}", headers=H(A["token"]))
        assert requests.get(f"{API}/letters/{letter_a['id']}", headers=H(B["token"])).status_code == 200


# --- safety: report & block author ---
class TestSafety:
    def test_report_hides_letter(self, B):
        demo = requests.get(f"{API}/letters", headers=H(B["token"]), params={"category": "Dreams"}).json()[0]
        r = requests.post(f"{API}/letters/{demo['id']}/report", headers=H(B["token"]), json={"reason": "TEST_ other"})
        assert r.status_code == 200
        ids = [x["id"] for x in requests.get(f"{API}/letters", headers=H(B["token"]), params={"category": "Dreams", "limit": 50}).json()]
        assert demo["id"] not in ids

    def test_block_author(self, B):
        demo = requests.get(f"{API}/letters", headers=H(B["token"]), params={"category": "Family"}).json()[0]
        assert requests.post(f"{API}/letters/{demo['id']}/block-author", headers=H(B["token"])).status_code == 200
        ids = [x["id"] for x in requests.get(f"{API}/letters", headers=H(B["token"]), params={"limit": 50}).json()]
        assert demo["id"] not in ids
        assert requests.post(f"{API}/letters/{demo['id']}/reply", headers=H(B["token"]), json={"content": "hi there"}).status_code in (403, 404)
        num = int(demo["author"].split("#")[1])
        requests.delete(f"{API}/blocks/{num}", headers=H(B["token"]))


# --- admin moderation ---
class TestAdmin:
    def test_no_key(self):
        assert requests.get(f"{API}/moderation/queue").status_code == 403
        assert requests.get(f"{API}/moderation/queue", headers={"X-Admin-Key": "wrong"}).status_code == 403

    def test_queue_and_actions(self, A):
        k = {"X-Admin-Key": ADMIN_KEY}
        q = requests.get(f"{API}/moderation/queue", headers=k)
        assert q.status_code == 200
        d = q.json()
        assert set(d.keys()) == {"letters", "reports", "messages"}
        rep = [r for r in d["reports"] if r["reason"].startswith("TEST_")]
        assert rep, "TEST_ report should be in queue"
        assert requests.post(f"{API}/moderation/reports/{rep[0]['id']}/resolve", headers=k).status_code == 200
        assert rep[0]["id"] not in [r["id"] for r in requests.get(f"{API}/moderation/queue", headers=k).json()["reports"]]
        # remove/approve a TEST letter
        lt = requests.post(f"{API}/letters", headers=H(A["token"]), json={"content": "TEST_ a letter to be moderated by the admin team today."}).json()
        assert requests.post(f"{API}/moderation/letters/{lt['id']}/remove", headers=k).status_code == 200
        assert lt["id"] not in [x["id"] for x in requests.get(f"{API}/me/letters", headers=H(A["token"])).json()]
        assert requests.post(f"{API}/moderation/letters/{lt['id']}/approve", headers=k).status_code == 200
        assert requests.post(f"{API}/moderation/letters/{lt['id']}/bogus", headers=k).status_code == 400
        assert requests.delete(f"{API}/letters/{lt['id']}", headers=H(A["token"])).status_code == 200
        assert requests.get(f"{API}/letters/{lt['id']}", headers=H(A["token"])).status_code == 404


# --- delete identity (runs last) ---
class TestZDelete:
    def test_delete_me(self, A, B):
        for u in (A, B):
            assert requests.delete(f"{API}/me", headers=H(u["token"])).status_code == 200
            assert requests.get(f"{API}/me", headers=H(u["token"])).status_code == 401
