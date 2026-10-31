"""Deletes every non-demo letter and everything linked to it; removes authors left with nothing. Usage: python scripts/cleanup_test_data.py [--dry]"""
import asyncio
import os
import sys

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))


async def main(dry):
    db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    letters = await db.letters.find({"is_demo": {"$ne": True}}, {"_id": 0, "id": 1, "author_id": 1}).to_list(None)
    lids = [d["id"] for d in letters]
    authors = {d["author_id"] for d in letters}
    convs = await db.conversations.find({"letter_id": {"$in": lids}}, {"_id": 0, "id": 1}).to_list(None)
    cids = [c["id"] for c in convs]
    ids = lids + cids
    notif_q = {"$or": [{"merge_key": {"$regex": "|".join(ids)}}, {"link": {"$regex": "|".join(ids)}}]} if ids else {"_id": None}
    plan = {
        "letters": (db.letters, {"id": {"$in": lids}}),
        "conversations": (db.conversations, {"id": {"$in": cids}}),
        "messages (replies)": (db.messages, {"conversation_id": {"$in": cids}}),
        "saved": (db.saved, {"letter_id": {"$in": lids}}),
        "reactions": (db.reactions, {"letter_id": {"$in": lids}}),
        "reports": (db.reports, {"target_id": {"$in": ids}}),
        "notifications": (db.notifications, notif_q),
    }
    out = {}
    for name, (col, q) in plan.items():
        out[name] = await col.count_documents(q)
        if not dry:
            await col.delete_many(q)
    removed = []
    for uid in authors:
        u = await db.users.find_one({"id": uid}, {"_id": 0, "is_demo": 1})
        if not u or u.get("is_demo"):
            continue
        busy = (await db.letters.count_documents({"author_id": uid}) or await db.conversations.count_documents({"participants": uid})
                or await db.messages.count_documents({"sender_id": uid}) or await db.saved.count_documents({"user_id": uid})
                or await db.reactions.count_documents({"user_id": uid}))
        if not busy:
            removed.append(uid)
    if removed and not dry:
        await db.notifications.delete_many({"user_id": {"$in": removed}})
        await db.blocks.delete_many({"$or": [{"user_id": {"$in": removed}}, {"blocked_id": {"$in": removed}}]})
        await db.users.delete_many({"id": {"$in": removed}})
    out["users"] = len(removed)
    out["demo letters kept"] = await db.letters.count_documents({"is_demo": True})
    print(("DRY RUN " if dry else "DELETED ") + str(out))


asyncio.run(main("--dry" in sys.argv))
