# Helper: seed TEST_ identities in Mongo (bypasses global /identity rate limit) and a heavy letter for UI tests
import os, sys, uuid, secrets, random, datetime, json
import requests
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv("/app/frontend/.env"); load_dotenv("/app/backend/.env")
BASE = os.environ["REACT_APP_BACKEND_URL"].rstrip("/")
DB = MongoClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]


def ident():
    tok = secrets.token_urlsafe(32)
    DB.users.insert_one({"id": str(uuid.uuid4()), "token": tok, "stranger_number": random.randint(100000, 999999),
                         "is_demo": False, "test_user": True, "created_at": datetime.datetime.utcnow().isoformat(), "settings": {}})
    return tok


out = {k: ident() for k in sys.argv[1:] or ["a", "b", "c", "d"]}
r = requests.post(f"{BASE}/api/letters", headers={"X-Stranger-Token": out["a"]},
                  json={"title": "TEST_heavy", "content": "Some nights I dont want to be alive anymore. I am so tired.", "crisis_choice": "send"}, timeout=90)
out["heavy_id"] = r.json().get("id")
print(json.dumps(out))
