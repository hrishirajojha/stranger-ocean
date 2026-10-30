# Iteration 4: unread-count letters_unread/bottles_unread (wax seals), audio file serving, notify_sound setting
import os, uuid
import pytest, requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL").rstrip("/")
SFX = ["bottle-lift", "cork-pop", "cork-close", "paper-slide", "paper-unroll", "paper-tuck", "glass-tink",
       "sun-shimmer", "bottle-splash", "letter-release", "chime-soft"]


def _ident():
    r = requests.post(f"{BASE_URL}/api/identity", headers={"X-Device-Id": f"TEST_{uuid.uuid4()}"}, timeout=20)
    assert r.status_code == 200, r.text
    return r.json()["token"]


def H(t):
    return {"X-Stranger-Token": t}


@pytest.fixture(scope="module")
def pair():
    a, b = _ident(), _ident()
    r = requests.post(f"{BASE_URL}/api/letters", headers=H(a), timeout=60, json={
        "title": "TEST_wax seal", "content": "Some evenings I sit by the window and wonder who else is watching the same sky tonight.",
        "category": "Hope"})
    assert r.status_code in (200, 201), r.text
    lid = r.json().get("id") or r.json().get("letter", {}).get("id")
    assert lid
    return a, b, lid


# Unread counts: shape for fresh identity
def test_unread_count_shape_fresh():
    t = _ident()
    r = requests.get(f"{BASE_URL}/api/notifications/unread-count", headers=H(t), timeout=20)
    assert r.status_code == 200
    d = r.json()
    for k in ("unread", "pending_requests", "letters_unread", "bottles_unread", "latest_id"):
        assert k in d
    assert d["letters_unread"] == 0 and d["bottles_unread"] == 0


# Reply from B -> A's letters_unread increments
def test_reply_increments_letters_unread(pair):
    a, b, lid = pair
    r = requests.post(f"{BASE_URL}/api/letters/{lid}/reply", headers=H(b), timeout=60,
                      json={"content": "Your letter found me on a quiet evening. I watch the same sky too."})
    assert r.status_code in (200, 201), r.text
    d = requests.get(f"{BASE_URL}/api/notifications/unread-count", headers=H(a), timeout=20).json()
    print(d)
    assert d["letters_unread"] >= 1
    assert d["pending_requests"] >= 1
    assert d["unread"] >= 1
    assert isinstance(d["latest_id"], str)


# "Touched" reaction -> bottles_unread
def test_touched_increments_bottles_unread(pair):
    a, b, lid = pair
    endpoints = [f"/api/letters/{lid}/touched", f"/api/letters/{lid}/react", f"/api/letters/{lid}/touch"]
    ok = False
    for ep in endpoints:
        r = requests.post(f"{BASE_URL}{ep}", headers=H(b), timeout=20, json={})
        if r.status_code in (200, 201):
            ok = True
            break
    if not ok:
        pytest.skip("touched endpoint path not found")
    d = requests.get(f"{BASE_URL}/api/notifications/unread-count", headers=H(a), timeout=20).json()
    print(d)
    assert d["bottles_unread"] >= 1


# Audio files served with audio content type
@pytest.mark.parametrize("path", ["/audio/ocean.mp3"] + [f"/audio/sfx/{n}.mp3" for n in SFX])
def test_audio_served(path):
    r = requests.get(f"{BASE_URL}{path}", timeout=30)
    assert r.status_code == 200
    assert r.headers.get("content-type", "").startswith("audio/"), r.headers.get("content-type")
    assert len(r.content) > 1000


# notify_sound setting persists
def test_notify_sound_setting():
    t = _ident()
    r = requests.patch(f"{BASE_URL}/api/me/settings", headers=H(t), json={"notify_sound": False}, timeout=20)
    assert r.status_code == 200
    assert r.json()["settings"]["notify_sound"] is False
    me = requests.get(f"{BASE_URL}/api/me", headers=H(t), timeout=20).json()
    assert me["settings"]["notify_sound"] is False
