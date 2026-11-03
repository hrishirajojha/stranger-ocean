import asyncio
import httpx
import logging
import os
import random
import re
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal, Optional

from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, Header, HTTPException, Request
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

from moderation import moderate, pick_for_mood, tag_emotion  # noqa: E402
from seed import seed_countries, seed_demo, seed_mock  # noqa: E402
from maintenance import purge_once, purge_test_data  # noqa: E402

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]

app = FastAPI()
api = APIRouter(prefix="/api")
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")

CATEGORIES = ["Love", "Heartbreak", "Family", "Friendship", "Life", "Dreams", "Hope",
              "Regrets", "Unspoken Words", "Random Thoughts"]
DEFAULT_SETTINGS = {"accept_requests": True, "allow_messages": True,
                    "notify_replies": True, "notify_messages": True, "notify_sound": True}


def now_iso():
    return datetime.now(timezone.utc).isoformat()


def stranger(n):
    return f"Stranger #{n}"


# ---------- rate limiting ----------
LIMITS = {"letter": (5, 600), "reply": (10, 600), "message": (40, 60), "report": (20, 600), "identity_device": (3, 3600), "identity_ip": (100, 600), "mood": (20, 600)}


async def rate_limit(key: str, action: str):
    limit, window = LIMITS[action]
    now = datetime.now(timezone.utc)
    q = {"k": key, "a": action, "at": {"$gt": now - timedelta(seconds=window)}}
    if await db.rate_hits.count_documents(q, limit=limit) >= limit:
        raise HTTPException(429, "You're moving a little fast. Please try again in a few minutes.")
    await db.rate_hits.insert_one({"k": key, "a": action, "at": now, "exp": now + timedelta(seconds=window)})


# ---------- identity ----------
async def current_user(x_stranger_token: Optional[str] = Header(None), x_test_run: Optional[str] = Header(None)):
    if not x_stranger_token:
        raise HTTPException(401, "Missing identity")
    user = await db.users.find_one({"token": x_stranger_token, "is_demo": {"$ne": True}}, {"_id": 0})
    if not user:
        raise HTTPException(401, "Unknown identity")
    if x_test_run == "1" and not user.get("is_test"):
        await db.users.update_one({"id": user["id"]}, {"$set": {"is_test": True}})
        user["is_test"] = True
    return user


def me_out(u):
    return {"stranger_id": stranger(u["stranger_number"]), "stranger_number": u["stranger_number"],
            "created_at": u["created_at"], "settings": {**DEFAULT_SETTINGS, **u.get("settings", {})}}


async def new_number():
    for lo, hi in ((1000, 9999), (10000, 99999), (100000, 9999999)):
        for _ in range(12):
            n = random.randint(lo, hi)
            if not await db.users.find_one({"stranger_number": n}, {"_id": 1}):
                return n
    return random.randint(10_000_000, 99_999_999)


def client_ip(request: Request):
    fwd = request.headers.get("x-forwarded-for", "")
    return fwd.split(",")[-1].strip() or (request.client.host if request.client else "unknown")


@api.get("/geo/country")
async def geo_country(request: Request):
    """Country only, looked up on the fly; the IP is never stored or logged."""
    ip = request.headers.get("x-forwarded-for", "").split(",")[0].strip() or (request.client.host if request.client else "")
    try:
        async with httpx.AsyncClient(timeout=3) as c:
            r = await c.get(f"https://ipapi.co/{ip}/country/", headers={"User-Agent": "letters-to-a-stranger"})
        code = r.text.strip().upper()
        return {"code": code if r.status_code == 200 and len(code) == 2 and code.isalpha() else None}
    except httpx.HTTPError:
        return {"code": None}


@api.post("/identity")
async def create_identity(request: Request, x_device_id: Optional[str] = Header(None), x_test_run: Optional[str] = Header(None)):
    await rate_limit(client_ip(request), "identity_ip")
    if x_device_id:
        await rate_limit(x_device_id[:64], "identity_device")
    user = {"id": str(uuid.uuid4()), "token": secrets.token_urlsafe(32), "stranger_number": await new_number(),
            "is_demo": False, "created_at": now_iso(), "settings": dict(DEFAULT_SETTINGS)}
    if x_test_run == "1":
        user["is_test"] = True
    await db.users.insert_one(dict(user))
    return {"token": user["token"], **me_out(user)}


class RestoreIn(BaseModel):
    token: str = Field(min_length=10, max_length=200)


@api.post("/identity/restore")
async def restore_identity(body: RestoreIn):
    user = await db.users.find_one({"token": body.token, "is_demo": {"$ne": True}}, {"_id": 0})
    if not user:
        raise HTTPException(404, "No stranger found with that key")
    return {"token": user["token"], **me_out(user)}


@api.get("/me")
async def get_me(user=Depends(current_user)):
    return me_out(user)


class SettingsIn(BaseModel):
    accept_requests: Optional[bool] = None
    allow_messages: Optional[bool] = None
    notify_replies: Optional[bool] = None
    notify_messages: Optional[bool] = None
    notify_sound: Optional[bool] = None


@api.patch("/me/settings")
async def update_settings(body: SettingsIn, user=Depends(current_user)):
    patch = {f"settings.{k}": v for k, v in body.model_dump().items() if v is not None}
    if patch:
        await db.users.update_one({"id": user["id"]}, {"$set": patch})
    user = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return me_out(user)


@api.delete("/me")
async def delete_me(user=Depends(current_user)):
    uid = user["id"]
    await db.letters.delete_many({"author_id": uid})
    await db.saved.delete_many({"user_id": uid})
    await db.reads.delete_many({"user_id": uid})
    await db.stamps.delete_many({"user_id": uid})
    await db.reactions.delete_many({"user_id": uid})
    await db.notifications.delete_many({"user_id": uid})
    await db.blocks.delete_many({"$or": [{"blocker_id": uid}, {"blocked_id": uid}]})
    await db.conversations.update_many({"participants": uid}, {"$set": {"status": "closed", "left_by": uid}})
    await db.messages.delete_many({"sender_id": uid})
    await db.users.delete_one({"id": uid})
    return {"ok": True}


# ---------- helpers ----------
async def blocked_ids(uid):
    ids = set()
    async for b in db.blocks.find({"$or": [{"blocker_id": uid}, {"blocked_id": uid}]}, {"_id": 0}):
        ids.add(b["blocked_id"] if b["blocker_id"] == uid else b["blocker_id"])
    return ids


async def is_blocked_pair(a, b):
    return bool(await db.blocks.find_one({"$or": [{"blocker_id": a, "blocked_id": b},
                                                   {"blocker_id": b, "blocked_id": a}]}))


async def notify(user_id, ntype, title, body, link, merge_key=None):
    u = await db.users.find_one({"id": user_id}, {"_id": 0, "settings": 1, "is_demo": 1})
    if not u or u.get("is_demo"):
        return
    s = {**DEFAULT_SETTINGS, **u.get("settings", {})}
    if ntype in ("reply", "request") and not s["notify_replies"]:
        return
    if ntype == "message" and not s["notify_messages"]:
        return
    if merge_key:
        existing = await db.notifications.find_one({"user_id": user_id, "merge_key": merge_key, "read": False})
        if existing:
            await db.notifications.update_one({"id": existing["id"]},
                                              {"$set": {"body": body, "created_at": now_iso()}})
            return
    await db.notifications.insert_one({"id": str(uuid.uuid4()), "user_id": user_id, "type": ntype, "title": title,
                                       "body": body, "link": link, "read": False, "merge_key": merge_key,
                                       "created_at": now_iso()})


async def letter_out(doc, uid, authors=None):
    if authors and doc["author_id"] in authors:
        num = authors[doc["author_id"]]
    else:
        a = await db.users.find_one({"id": doc["author_id"]}, {"_id": 0, "stranger_number": 1})
        num = a["stranger_number"] if a else 0
    saved = await db.saved.find_one({"user_id": uid, "letter_id": doc["id"]})
    touched = await db.reactions.find_one({"user_id": uid, "letter_id": doc["id"]})
    replied = await db.conversations.find_one({"letter_id": doc["id"], "requester_id": uid, "status": {"$in": ["pending", "active"]}}, {"_id": 1})
    return {"id": doc["id"], "title": doc.get("title", ""), "content": doc["content"], "category": doc.get("category"),
            "created_at": doc["created_at"], "author": stranger(num), "is_demo": doc.get("is_demo", False), "country": doc.get("country") or "SEA",
            "emotion": doc.get("emotion"), "is_mine": doc["author_id"] == uid, "heavy": bool(doc.get("heavy") or doc.get("care_flag")), "crisis": bool(doc.get("care_flag")), "saved": bool(saved), "touched": bool(touched), "replied": bool(replied),
            "status": doc["status"] if doc["author_id"] == uid else None}


async def eligible_filter(uid, category=None):
    excluded_authors = list(await blocked_ids(uid)) + [uid]
    reported = [r["target_id"] async for r in db.reports.find({"reporter_id": uid, "target_type": "letter"}, {"_id": 0})]
    f = {"status": "published", "author_id": {"$nin": excluded_authors}, "id": {"$nin": reported}}
    if not await db.users.find_one({"id": uid, "is_test": True}, {"_id": 1}):
        f["is_test"] = {"$ne": True}
    if category:
        f["category"] = category
    return f


# ---------- letters ----------
@api.get("/categories")
async def categories():
    return CATEGORIES


OCEAN_FIELDS = {"_id": 0, "id": 1, "category": 1, "created_at": 1, "emotion": 1}


@api.get("/letters/ocean")
async def ocean_letters(limit: int = 60, category: Optional[str] = None, user=Depends(current_user)):
    """The 10 newest eligible letters, then a random sample; unread letters before ones this stranger has opened."""
    limit = max(1, min(limit, 120))
    f = await eligible_filter(user["id"], category)
    read = await db.reads.distinct("letter_id", {"user_id": user["id"]})
    unread_f = {**f, "id": {"$nin": f["id"]["$nin"] + read}}
    recent = await db.letters.find(unread_f, OCEAN_FIELDS).sort("created_at", -1).limit(min(10, limit)).to_list(10)
    taken = [d["id"] for d in recent]
    rest = await db.letters.aggregate([{"$match": {**unread_f, "id": {"$nin": unread_f["id"]["$nin"] + taken}}},
                                       {"$sample": {"size": limit - len(recent)}}, {"$project": OCEAN_FIELDS}]).to_list(120)
    docs = [{**d, "read": False} for d in recent + rest]
    if len(docs) < limit and read:
        old = await db.letters.aggregate([{"$match": {**f, "id": {"$in": read, "$nin": f["id"]["$nin"]}}},
                                          {"$sample": {"size": limit - len(docs)}}, {"$project": OCEAN_FIELDS}]).to_list(120)
        docs += [{**d, "read": True} for d in old]
    return docs


@api.get("/letters/ocean/new")
async def ocean_new_letters(since: str, category: Optional[str] = None, user=Depends(current_user)):
    try:
        since_dt = datetime.fromisoformat(since.replace("Z", "+00:00"))
    except ValueError:
        raise HTTPException(422, "Invalid 'since' time")
    if since_dt.tzinfo is None:
        since_dt = since_dt.replace(tzinfo=timezone.utc)
    f = await eligible_filter(user["id"], category)
    f["created_at"] = {"$gt": since_dt.astimezone(timezone.utc).isoformat()}
    stamp = now_iso()
    docs = await db.letters.find(f, OCEAN_FIELDS).sort("created_at", -1).limit(5).to_list(5)
    return {"letters": [{**d, "read": False} for d in docs], "now": stamp}


@api.get("/letters/random")
async def random_letter(category: Optional[str] = None, exclude: Optional[str] = None, user=Depends(current_user)):
    f = await eligible_filter(user["id"], category)
    ex = [x for x in (exclude or "").split(",") if x][:200]
    docs = []
    if ex:
        f2 = {**f, "id": {"$nin": f["id"]["$nin"] + ex}}
        docs = await db.letters.aggregate([{"$match": f2}, {"$sample": {"size": 1}}]).to_list(1)
    if not docs:
        docs = await db.letters.aggregate([{"$match": f}, {"$sample": {"size": 1}}]).to_list(1)
    if not docs:
        raise HTTPException(404, "The ocean is quiet right now. No bottles to find.")
    return await letter_out(docs[0], user["id"])


@api.get("/letters")
async def list_letters(category: Optional[str] = None, skip: int = 0, limit: int = 24, user=Depends(current_user)):
    f = await eligible_filter(user["id"], category)
    docs = await db.letters.find(f, {"_id": 0}).sort("created_at", -1).skip(max(skip, 0)).limit(min(limit, 50)).to_list(50)
    return [await letter_out(d, user["id"]) for d in docs]


@api.get("/letters/{letter_id}")
async def get_letter(letter_id: str, user=Depends(current_user)):
    doc = await db.letters.find_one({"id": letter_id}, {"_id": 0})
    if not doc or (doc["author_id"] != user["id"] and doc["status"] != "published"):
        raise HTTPException(404, "This bottle has drifted away.")
    if doc["author_id"] != user["id"] and doc["author_id"] in await blocked_ids(user["id"]):
        raise HTTPException(404, "This bottle has drifted away.")
    if doc["author_id"] != user["id"]:
        r = await db.reads.update_one({"user_id": user["id"], "letter_id": letter_id}, {"$setOnInsert": {"created_at": now_iso()}}, upsert=True)
        if r.upserted_id:
            await db.letters.update_one({"id": letter_id}, {"$inc": {"read_count": 1}})
    return await letter_out(doc, user["id"])


class LetterIn(BaseModel):
    title: str = Field("", max_length=120)
    content: str = Field(min_length=1, max_length=3000)
    category: Optional[str] = None
    crisis_choice: Optional[Literal["send", "private"]] = None
    country: Optional[str] = Field(None, pattern=r"^([A-Z]{2}|SEA)$")


CARE_MSG = "It sounds like you're carrying a lot right now. You don't have to carry it alone."


def check_crisis(mod: dict, acknowledged: bool):
    if mod.get("danger"):
        raise HTTPException(409, {"code": "danger", "message": CARE_MSG})
    if mod.get("crisis") and not acknowledged:
        raise HTTPException(409, {"code": "crisis", "message": CARE_MSG})


async def is_heavy_letter(letter_id):
    doc = await db.letters.find_one({"id": letter_id}, {"_id": 0, "heavy": 1, "care_flag": 1})
    return bool(doc and (doc.get("heavy") or doc.get("care_flag")))


class MoodIn(BaseModel):
    feeling: str = Field(min_length=2, max_length=500)


@api.post("/letters/mood")
async def letter_for_mood(body: MoodIn, user=Depends(current_user)):
    await rate_limit(user["id"], "mood")
    f = await eligible_filter(user["id"], None)
    docs = await db.letters.aggregate([{"$match": f}, {"$sample": {"size": 40}},
                                       {"$project": {"_id": 0}}]).to_list(40)
    if not docs:
        raise HTTPException(404, "The ocean is quiet right now. No bottles to find.")
    try:
        idx = await pick_for_mood(body.feeling, docs)
    except Exception as exc:  # noqa: BLE001
        logger.warning("Claude mood pick failed: %s", exc)
        idx = None
    if idx is None:
        return {"match": False, "letter": await letter_out(random.choice(docs), user["id"])}
    return {"match": True, "letter": await letter_out(docs[idx], user["id"])}


@api.post("/letters")
async def create_letter(body: LetterIn, user=Depends(current_user)):
    await rate_limit(user["id"], "letter")
    content = body.content.strip()
    if not content:
        raise HTTPException(422, "Your letter can't be empty.")
    if body.category and body.category not in CATEGORIES:
        raise HTTPException(422, "Unknown category")
    mod, emotion = await asyncio.gather(moderate(f"{body.title}\n{content}", "letter"), tag_emotion(f"{body.title}\n{content}"))
    if mod["action"] == "block":
        reason = "personal information" if "personal_info" in mod["labels"] else ", ".join(mod["labels"]).replace("_", " ")
        raise HTTPException(422, f"This letter can't be released. It looks like it contains {reason}. Please edit it and try again.")
    held = mod["danger"]
    if mod["crisis"] and not held and not body.crisis_choice:
        raise HTTPException(409, {"code": "crisis", "message": CARE_MSG})
    status = "private" if held or body.crisis_choice == "private" else "published"
    doc = {"id": str(uuid.uuid4()), "author_id": user["id"], "title": body.title.strip(), "content": content, "country": body.country or "SEA",
           "category": body.category, "emotion": emotion, "status": status, "is_demo": False, "report_count": 0,
           "care_flag": mod["crisis"], "heavy": mod["heavy"], "held": held, "moderation": mod, "created_at": now_iso()}
    if user.get("is_test"):
        doc["is_test"] = True
    await db.letters.insert_one(dict(doc))
    return {**await letter_out(doc, user["id"]), "held": held}


class CollectIn(BaseModel):
    letter_id: str


def _first_line(text: str) -> str:
    line = (text or "").strip().split("\n")[0]
    return line[:90] + ("…" if len(line) > 90 else "")


async def _stamp_book(uid: str) -> list:
    rows = await db.stamps.find({"user_id": uid}, {"_id": 0}).sort("collected_at", 1).to_list(5000)
    if not rows:
        return []
    letters = {d["id"]: d for d in await db.letters.find({"id": {"$in": [r["letter_id"] for r in rows]}}, {"_id": 0, "id": 1, "title": 1, "content": 1}).to_list(5000)}
    book = {}
    for r in rows:
        c = re.split(r"[-_]", (r.get("country") or "SEA").strip().upper())[0] or "SEA"
        b = book.setdefault(c, {"country": c, "count": 0, "first_collected": r["collected_at"], "last_collected": r["collected_at"], "letter_ids": [], "letters": []})
        b["count"] += 1
        b["last_collected"] = r["collected_at"]
        b["letter_ids"].append(r["letter_id"])
        L = letters.get(r["letter_id"])
        b["letters"].append({"id": r["letter_id"], "title": (L or {}).get("title") or "", "first_line": _first_line((L or {}).get("content", "")) if L else "This letter has drifted away.", "collected_at": r["collected_at"]})
    return sorted(book.values(), key=lambda b: b["last_collected"], reverse=True)


@api.get("/stamps")
async def my_stamps(user=Depends(current_user)):
    return await _stamp_book(user["id"])


@api.get("/stamps/seen")
async def stamps_seen(user=Depends(current_user)):
    return {"seen_at": user.get("stamps_seen_at")}


@api.post("/stamps/seen")
async def mark_stamps_seen(user=Depends(current_user)):
    at = now_iso()
    await db.users.update_one({"id": user["id"]}, {"$set": {"stamps_seen_at": at}})
    return {"seen_at": at}


@api.post("/stamps/collect")
async def collect_stamp(body: CollectIn, user=Depends(current_user)):
    """Called when a letter is read to the end: one stamp per letter, never for your own or test letters."""
    d = await db.letters.find_one({"id": body.letter_id, "status": "published"}, {"_id": 0, "id": 1, "author_id": 1, "country": 1, "is_test": 1})
    if not d:
        raise HTTPException(404, "Letter not found")
    if d.get("is_test") or d.get("author_id") == user["id"]:
        return {"collected": False, "reason": "own" if d.get("author_id") == user["id"] else "test"}
    country = d.get("country") or "SEA"
    res = await db.stamps.update_one({"user_id": user["id"], "letter_id": d["id"]},
                                     {"$setOnInsert": {"user_id": user["id"], "letter_id": d["id"], "country": country, "collected_at": now_iso()}}, upsert=True)
    return {"collected": res.upserted_id is not None, "country": country}


@api.get("/me/letters")
async def my_letters(user=Depends(current_user)):
    docs = await db.letters.find({"author_id": user["id"], "status": {"$ne": "removed"}}, {"_id": 0}).sort("created_at", -1).to_list(200)
    out = []
    for d in docs:
        o = await letter_out(d, user["id"])
        o["reply_count"] = await db.conversations.count_documents({"letter_id": d["id"], "is_test": {"$ne": True}})
        o["touched_count"] = await db.reactions.count_documents({"letter_id": d["id"]})
        out.append(o)
    return out


@api.delete("/letters/{letter_id}")
async def delete_letter(letter_id: str, user=Depends(current_user)):
    res = await db.letters.delete_one({"id": letter_id, "author_id": user["id"]})
    if not res.deleted_count:
        raise HTTPException(404, "Letter not found")
    await db.saved.delete_many({"letter_id": letter_id})
    await db.reactions.delete_many({"letter_id": letter_id})
    return {"ok": True}


@api.post("/letters/{letter_id}/save")
async def save_letter(letter_id: str, user=Depends(current_user)):
    await get_letter(letter_id, user)
    await db.saved.update_one({"user_id": user["id"], "letter_id": letter_id},
                              {"$setOnInsert": {"user_id": user["id"], "letter_id": letter_id, "created_at": now_iso()}},
                              upsert=True)
    return {"saved": True}


@api.delete("/letters/{letter_id}/save")
async def unsave_letter(letter_id: str, user=Depends(current_user)):
    await db.saved.delete_one({"user_id": user["id"], "letter_id": letter_id})
    return {"saved": False}


@api.get("/me/saved")
async def my_saved(user=Depends(current_user)):
    rows = await db.saved.find({"user_id": user["id"]}, {"_id": 0}).sort("created_at", -1).to_list(300)
    out = []
    for r in rows:
        d = await db.letters.find_one({"id": r["letter_id"], "status": "published"}, {"_id": 0})
        if d:
            out.append({**await letter_out(d, user["id"]), "saved_at": r["created_at"]})
    return out


@api.post("/letters/{letter_id}/touch")
async def touch_letter(letter_id: str, user=Depends(current_user)):
    letter = await db.letters.find_one({"id": letter_id, "status": "published"}, {"_id": 0})
    if not letter:
        raise HTTPException(404, "Letter not found")
    existing = await db.reactions.find_one({"user_id": user["id"], "letter_id": letter_id})
    if existing:
        await db.reactions.delete_one({"user_id": user["id"], "letter_id": letter_id})
        return {"touched": False}
    await db.reactions.insert_one({"user_id": user["id"], "letter_id": letter_id, "type": "touched", "created_at": now_iso()})
    if letter["author_id"] != user["id"]:
        await notify(letter["author_id"], "touched", "Your letter touched someone",
                     f"A stranger was moved by \"{(letter.get('title') or letter['content'])[:50]}\"",
                     "/bottles?tab=letters", merge_key=f"touch-{letter_id}")
    return {"touched": True}


class ReportIn(BaseModel):
    reason: str = Field(min_length=2, max_length=60)
    details: str = Field("", max_length=1000)


async def file_report(user, target_type, target_id, body: ReportIn):
    await rate_limit(user["id"], "report")
    await db.reports.insert_one({"id": str(uuid.uuid4()), "reporter_id": user["id"], "target_type": target_type,
                                 "target_id": target_id, "reason": body.reason, "details": body.details,
                                 "status": "open", "created_at": now_iso()})


@api.post("/letters/{letter_id}/report")
async def report_letter(letter_id: str, body: ReportIn, user=Depends(current_user)):
    letter = await db.letters.find_one({"id": letter_id}, {"_id": 0})
    if not letter:
        raise HTTPException(404, "Letter not found")
    await file_report(user, "letter", letter_id, body)
    await db.letters.update_one({"id": letter_id}, {"$inc": {"report_count": 1}})
    if letter.get("report_count", 0) + 1 >= 3 and letter["status"] == "published":
        await db.letters.update_one({"id": letter_id}, {"$set": {"status": "pending_review"}})
    return {"ok": True}


# ---------- conversations ----------
class ReplyIn(BaseModel):
    content: str = Field(min_length=2, max_length=2000)
    acknowledge_crisis: bool = False


@api.post("/letters/{letter_id}/reply")
async def reply_letter(letter_id: str, body: ReplyIn, user=Depends(current_user)):
    await rate_limit(user["id"], "reply")
    letter = await db.letters.find_one({"id": letter_id, "status": "published"}, {"_id": 0})
    if not letter:
        raise HTTPException(404, "This bottle has drifted away.")
    author_id = letter["author_id"]
    if author_id == user["id"]:
        raise HTTPException(400, "You can't reply to your own letter.")
    if await is_blocked_pair(user["id"], author_id):
        raise HTTPException(403, "You can't reach this stranger.")
    author = await db.users.find_one({"id": author_id}, {"_id": 0})
    if not author or not {**DEFAULT_SETTINGS, **author.get("settings", {})}["accept_requests"]:
        raise HTTPException(403, "This stranger isn't accepting replies right now.")
    existing = await db.conversations.find_one({"letter_id": letter_id, "requester_id": user["id"],
                                                "status": {"$in": ["pending", "active"]}}, {"_id": 0})
    if existing:
        raise HTTPException(409, "You've already sent a reply to this letter.")
    mod = await moderate(body.content, "message", strict=await is_heavy_letter(letter_id))
    if mod["action"] == "block":
        raise HTTPException(422, "This reply can't be sent. Please keep it kind and safe.")
    check_crisis(mod, body.acknowledge_crisis)
    t = now_iso()
    conv = {"id": str(uuid.uuid4()), "letter_id": letter_id, "participants": [user["id"], author_id],
            "requester_id": user["id"], "author_id": author_id, "status": "pending", "left_by": None,
            "created_at": t, "last_message_at": t, "last_read": {user["id"]: t}}
    if user.get("is_test"):
        conv["is_test"] = True
    await db.conversations.insert_one(dict(conv))
    await db.messages.insert_one({"id": str(uuid.uuid4()), "conversation_id": conv["id"], "sender_id": user["id"],
                                  "content": body.content.strip(), "created_at": t, "is_test": bool(user.get("is_test")),
                                  "flagged": mod["action"] == "flag", "moderation": mod})
    await notify(author_id, "request", "A stranger replied to your letter",
                 f"{stranger(user['stranger_number'])} found your bottle and wrote back.", f"/conversations/{conv['id']}")
    return {"id": conv["id"], "status": "pending", "demo_author": letter.get("is_demo", False)}


async def get_conv(cid, uid):
    conv = await db.conversations.find_one({"id": cid, "participants": uid}, {"_id": 0})
    if not conv:
        raise HTTPException(404, "Conversation not found")
    return conv


async def conv_out(conv, uid):
    other_id = [p for p in conv["participants"] if p != uid][0]
    other = await db.users.find_one({"id": other_id}, {"_id": 0, "stranger_number": 1})
    letter = await db.letters.find_one({"id": conv["letter_id"]}, {"_id": 0, "title": 1, "content": 1, "id": 1})
    last = await db.messages.find_one({"conversation_id": conv["id"]}, {"_id": 0}, sort=[("created_at", -1)])
    last_read = conv.get("last_read", {}).get(uid, "")
    unread = await db.messages.count_documents({"conversation_id": conv["id"], "sender_id": {"$ne": uid},
                                                "created_at": {"$gt": last_read}})
    return {"id": conv["id"], "status": conv["status"], "role": "author" if conv["author_id"] == uid else "requester",
            "other": stranger(other["stranger_number"]) if other else "A departed stranger",
            "letter": {"id": conv["letter_id"], "title": (letter or {}).get("title", ""),
                       "snippet": (letter or {}).get("content", "This letter was removed.")[:120]},
            "last_message": {"content": last["content"][:140], "created_at": last["created_at"],
                             "mine": last["sender_id"] == uid, "system": last.get("system", False)} if last else None,
            "unread": unread, "created_at": conv["created_at"], "left_by_me": conv.get("left_by") == uid,
            "last_message_at": conv.get("last_message_at")}


@api.get("/conversations")
async def list_conversations(user=Depends(current_user)):
    uid = user["id"]
    convs = await db.conversations.find({"participants": uid, "left_by": {"$ne": uid},
                                         "$nor": [{"status": "declined", "author_id": uid}]},
                                        {"_id": 0}).sort("last_message_at", -1).to_list(200)
    return [await conv_out(c, uid) for c in convs]


@api.get("/conversations/{cid}")
async def conversation_detail(cid: str, user=Depends(current_user)):
    return await conv_out(await get_conv(cid, user["id"]), user["id"])


@api.get("/conversations/{cid}/messages")
async def conversation_messages(cid: str, after: Optional[str] = None, user=Depends(current_user)):
    conv = await get_conv(cid, user["id"])
    f = {"conversation_id": cid}
    if after:
        f["created_at"] = {"$gt": after}
    msgs = await db.messages.find(f, {"_id": 0, "moderation": 0}).sort("created_at", 1).to_list(500)
    nums = {}
    for p in conv["participants"]:
        u = await db.users.find_one({"id": p}, {"_id": 0, "stranger_number": 1})
        nums[p] = stranger(u["stranger_number"]) if u else "A departed stranger"
    return [{"id": m["id"], "content": m["content"], "created_at": m["created_at"],
             "mine": m["sender_id"] == user["id"], "sender": nums.get(m["sender_id"], "Stranger"),
             "system": m.get("system", False)} for m in msgs]


@api.post("/conversations/{cid}/read")
async def mark_read(cid: str, user=Depends(current_user)):
    await get_conv(cid, user["id"])
    await db.conversations.update_one({"id": cid}, {"$set": {f"last_read.{user['id']}": now_iso()}})
    await db.notifications.update_many({"user_id": user["id"], "link": f"/conversations/{cid}"}, {"$set": {"read": True}})
    return {"ok": True}


async def system_message(cid, text):
    t = now_iso()
    await db.messages.insert_one({"id": str(uuid.uuid4()), "conversation_id": cid, "sender_id": "system",
                                  "content": text, "created_at": t, "system": True})
    await db.conversations.update_one({"id": cid}, {"$set": {"last_message_at": t}})


@api.post("/conversations/{cid}/accept")
async def accept_conv(cid: str, user=Depends(current_user)):
    conv = await get_conv(cid, user["id"])
    if conv["author_id"] != user["id"] or conv["status"] != "pending":
        raise HTTPException(400, "This request can't be accepted.")
    await db.conversations.update_one({"id": cid}, {"$set": {"status": "active"}})
    await system_message(cid, "The conversation has begun. Be gentle with each other.")
    await notify(conv["requester_id"], "accepted", "Your reply was accepted",
                 f"{stranger(user['stranger_number'])} would like to talk.", f"/conversations/{cid}")
    return {"status": "active"}


@api.post("/conversations/{cid}/decline")
async def decline_conv(cid: str, user=Depends(current_user)):
    conv = await get_conv(cid, user["id"])
    if conv["author_id"] != user["id"] or conv["status"] != "pending":
        raise HTTPException(400, "This request can't be declined.")
    await db.conversations.update_one({"id": cid}, {"$set": {"status": "declined"}})
    return {"status": "declined"}


@api.post("/conversations/{cid}/leave")
async def leave_conv(cid: str, user=Depends(current_user)):
    await get_conv(cid, user["id"])
    await db.conversations.update_one({"id": cid}, {"$set": {"status": "closed", "left_by": user["id"]}})
    await system_message(cid, "This stranger has left the conversation.")
    return {"status": "closed"}


@api.post("/conversations/{cid}/block")
async def block_from_conv(cid: str, user=Depends(current_user)):
    conv = await get_conv(cid, user["id"])
    other_id = [p for p in conv["participants"] if p != user["id"]][0]
    other = await db.users.find_one({"id": other_id}, {"_id": 0, "stranger_number": 1})
    await db.blocks.update_one({"blocker_id": user["id"], "blocked_id": other_id},
                               {"$setOnInsert": {"blocker_id": user["id"], "blocked_id": other_id,
                                                 "stranger_number": other["stranger_number"] if other else 0,
                                                 "created_at": now_iso()}}, upsert=True)
    await db.conversations.update_many({"participants": {"$all": [user["id"], other_id]}},
                                       {"$set": {"status": "closed", "left_by": user["id"]}})
    return {"ok": True}


@api.post("/conversations/{cid}/report")
async def report_conv(cid: str, body: ReportIn, user=Depends(current_user)):
    await get_conv(cid, user["id"])
    await file_report(user, "conversation", cid, body)
    return {"ok": True}


class MessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=2000)
    acknowledge_crisis: bool = False


@api.post("/conversations/{cid}/messages")
async def send_message(cid: str, body: MessageIn, user=Depends(current_user)):
    await rate_limit(user["id"], "message")
    conv = await get_conv(cid, user["id"])
    if conv["status"] != "active":
        raise HTTPException(400, "This conversation isn't open." if conv["status"] != "pending" else "Waiting for the author to accept.")
    other_id = [p for p in conv["participants"] if p != user["id"]][0]
    if await is_blocked_pair(user["id"], other_id):
        raise HTTPException(403, "You can't reach this stranger.")
    other = await db.users.find_one({"id": other_id}, {"_id": 0})
    if not other or not {**DEFAULT_SETTINGS, **other.get("settings", {})}["allow_messages"]:
        raise HTTPException(403, "This stranger isn't receiving messages right now.")
    text = body.content.strip()
    if not text:
        raise HTTPException(422, "Empty message")
    mod = await moderate(text, "message", strict=await is_heavy_letter(conv["letter_id"]))
    if mod["action"] == "block":
        raise HTTPException(422, "This message can't be sent. Please keep it kind and safe.")
    check_crisis(mod, body.acknowledge_crisis)
    t = now_iso()
    msg = {"id": str(uuid.uuid4()), "conversation_id": cid, "sender_id": user["id"], "content": text,
           "created_at": t, "flagged": mod["action"] == "flag", "moderation": mod, "is_test": bool(user.get("is_test"))}
    await db.messages.insert_one(dict(msg))
    await db.conversations.update_one({"id": cid}, {"$set": {"last_message_at": t, f"last_read.{user['id']}": t}})
    await notify(other_id, "message", "New message", f"{stranger(user['stranger_number'])}: {text[:80]}",
                 f"/conversations/{cid}", merge_key=f"msg-{cid}")
    return {"id": msg["id"], "content": text, "created_at": t, "mine": True,
            "sender": stranger(user["stranger_number"]), "system": False}


# ---------- blocks ----------
@api.get("/blocks")
async def list_blocks(user=Depends(current_user)):
    rows = await db.blocks.find({"blocker_id": user["id"]}, {"_id": 0}).to_list(500)
    return [{"stranger_number": r.get("stranger_number"), "stranger_id": stranger(r.get("stranger_number")),
             "created_at": r["created_at"]} for r in rows]


@api.post("/letters/{letter_id}/block-author")
async def block_author(letter_id: str, user=Depends(current_user)):
    letter = await db.letters.find_one({"id": letter_id}, {"_id": 0})
    if not letter or letter["author_id"] == user["id"]:
        raise HTTPException(400, "Can't block this author")
    a = await db.users.find_one({"id": letter["author_id"]}, {"_id": 0, "stranger_number": 1})
    await db.blocks.update_one({"blocker_id": user["id"], "blocked_id": letter["author_id"]},
                               {"$setOnInsert": {"blocker_id": user["id"], "blocked_id": letter["author_id"],
                                                 "stranger_number": a["stranger_number"] if a else 0,
                                                 "created_at": now_iso()}}, upsert=True)
    await db.conversations.update_many({"participants": {"$all": [user["id"], letter["author_id"]]}},
                                       {"$set": {"status": "closed", "left_by": user["id"]}})
    return {"ok": True}


@api.delete("/blocks/{stranger_number}")
async def unblock(stranger_number: int, user=Depends(current_user)):
    await db.blocks.delete_one({"blocker_id": user["id"], "stranger_number": stranger_number})
    return {"ok": True}


# ---------- notifications ----------
@api.get("/notifications")
async def list_notifications(user=Depends(current_user)):
    rows = await db.notifications.find({"user_id": user["id"]}, {"_id": 0, "user_id": 0, "merge_key": 0}).sort("created_at", -1).to_list(100)
    return rows


@api.get("/notifications/unread-count")
async def unread_count(user=Depends(current_user)):
    n = await db.notifications.count_documents({"user_id": user["id"], "read": False})
    pending = await db.conversations.count_documents({"author_id": user["id"], "status": "pending"})
    latest = await db.notifications.find_one({"user_id": user["id"]}, {"_id": 0, "id": 1}, sort=[("created_at", -1)])
    letters = await db.notifications.count_documents({"user_id": user["id"], "read": False, "type": {"$in": ["request", "accepted", "message"]}})
    bottles = await db.notifications.count_documents({"user_id": user["id"], "read": False, "type": "touched"})
    return {"unread": n, "pending_requests": pending, "letters_unread": letters, "bottles_unread": bottles,
            "latest_id": latest["id"] if latest else None}


@api.post("/notifications/read-all")
async def read_all(user=Depends(current_user)):
    await db.notifications.update_many({"user_id": user["id"]}, {"$set": {"read": True}})
    return {"ok": True}


# ---------- moderation (admin) ----------
def admin(x_admin_key: Optional[str] = Header(None)):
    if not x_admin_key or not secrets.compare_digest(x_admin_key, os.environ["ADMIN_KEY"]):
        raise HTTPException(403, "Invalid moderator key")


@api.post("/moderation/purge-test-data", dependencies=[Depends(admin)])
async def mod_purge_test_data(dry: bool = True):
    return await purge_test_data(db, dry)



@api.get("/moderation/queue", dependencies=[Depends(admin)])
async def mod_queue():
    letters = await db.letters.find({"status": "pending_review"}, {"_id": 0, "author_id": 0}).sort("created_at", -1).to_list(200)
    reports = await db.reports.find({"status": "open"}, {"_id": 0, "reporter_id": 0}).sort("created_at", -1).to_list(200)
    for r in reports:
        if r["target_type"] == "letter":
            d = await db.letters.find_one({"id": r["target_id"]}, {"_id": 0, "content": 1, "status": 1})
            r["preview"] = (d or {}).get("content", "(deleted)")[:300]
            r["target_status"] = (d or {}).get("status")
        else:
            msgs = await db.messages.find({"conversation_id": r["target_id"], "system": {"$ne": True}},
                                          {"_id": 0, "content": 1}).sort("created_at", -1).to_list(5)
            r["preview"] = " | ".join(m["content"][:80] for m in msgs)
    flagged = await db.messages.find({"flagged": True, "reviewed": {"$ne": True}}, {"_id": 0, "sender_id": 0}).sort("created_at", -1).to_list(100)
    return {"letters": letters, "reports": reports, "messages": flagged}


@api.post("/moderation/letters/{letter_id}/{action}", dependencies=[Depends(admin)])
async def mod_letter(letter_id: str, action: str):
    if action not in ("approve", "remove"):
        raise HTTPException(400, "Bad action")
    await db.letters.update_one({"id": letter_id}, {"$set": {"status": "published" if action == "approve" else "removed"}})
    await db.reports.update_many({"target_id": letter_id}, {"$set": {"status": "resolved"}})
    return {"ok": True}


@api.post("/moderation/reports/{report_id}/resolve", dependencies=[Depends(admin)])
async def mod_resolve(report_id: str):
    await db.reports.update_one({"id": report_id}, {"$set": {"status": "resolved"}})
    return {"ok": True}


@api.post("/moderation/messages/{message_id}/{action}", dependencies=[Depends(admin)])
async def mod_message(message_id: str, action: str):
    if action == "remove":
        await db.messages.update_one({"id": message_id}, {"$set": {"content": "[removed by moderation]", "reviewed": True}})
    else:
        await db.messages.update_one({"id": message_id}, {"$set": {"reviewed": True}})
    return {"ok": True}


@api.get("/")
async def root():
    return {"message": "Letters to a Stranger"}


app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True,
                   allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
                   allow_methods=["*"], allow_headers=["*"])


@app.on_event("startup")
async def startup():
    await db.users.create_index("token", unique=True)
    await db.users.create_index("id", unique=True)
    await db.users.create_index("stranger_number")
    await db.rate_hits.create_index([("k", 1), ("a", 1), ("at", -1)])
    await db.rate_hits.create_index("exp", expireAfterSeconds=0)
    await db.letters.create_index("id", unique=True)
    await db.stamps.create_index([("user_id", 1), ("letter_id", 1)], unique=True)
    await db.letters.create_index([("status", 1), ("category", 1)])
    await db.letters.create_index("created_at")
    await db.reads.create_index([("user_id", 1), ("letter_id", 1)], unique=True)
    await db.messages.create_index([("conversation_id", 1), ("created_at", 1)])
    await db.notifications.create_index([("user_id", 1), ("created_at", -1)])
    await seed_demo(db)
    await seed_countries(db)
    if not os.environ["DB_NAME"].endswith("_test"):
        app.state.mock_seed = asyncio.create_task(seed_mock(db))
        app.state.purge = asyncio.create_task(purge_once(db, "purge_test_data_2026_10"))
        app.state.emotions = asyncio.create_task(tag_missing_emotions())


async def tag_missing_emotions():
    """Background: tags published letters that have no emotion yet (demo and mock included)."""
    await asyncio.sleep(5)
    sem = asyncio.Semaphore(4)

    async def one(d):
        async with sem:
            e = await tag_emotion(f"{d.get('title') or ''}\n{d['content']}")
        await db.letters.update_one({"id": d["id"]}, {"$set": {"emotion": e}})

    docs = await db.letters.find({"emotion": {"$exists": False}, "status": "published", "is_test": {"$ne": True}}, {"_id": 0, "id": 1, "title": 1, "content": 1}).to_list(1000)
    await asyncio.gather(*(one(d) for d in docs), return_exceptions=True)
    logging.getLogger(__name__).info("Tagged emotions on %d letters", len(docs))


@app.on_event("shutdown")
async def shutdown():
    client.close()
