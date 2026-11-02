"""Test-data purge shared by the CLI script, the moderator endpoint and the one-time startup migration."""
import re

# Word-start match: catches "TEST_", "Test letter", "testing" but not "latest", "contest" or "greatest".
TEST_RX = {"$regex": r"\btest", "$options": "i"}


def _any(ids):
    return "|".join(re.escape(i) for i in ids) if ids else None


async def purge_test_data(db, dry=False):
    letters = await db.letters.find({"$or": [{"title": TEST_RX}, {"content": TEST_RX}, {"is_test": True}]},
                                    {"_id": 0, "id": 1, "author_id": 1}).to_list(None)
    lids = [d["id"] for d in letters]
    test_users = [u["id"] for u in await db.users.find({"is_test": True}, {"_id": 0, "id": 1}).to_list(None)]
    msgs = await db.messages.find({"$or": [{"content": TEST_RX}, {"is_test": True}, {"sender_id": {"$in": test_users}}]},
                                  {"_id": 0, "id": 1, "sender_id": 1, "conversation_id": 1}).to_list(None)
    convs = await db.conversations.find({"$or": [{"letter_id": {"$in": lids}}, {"participants": {"$in": test_users}}, {"is_test": True},
                                                 {"id": {"$in": list({m["conversation_id"] for m in msgs})}}]},
                                        {"_id": 0, "id": 1, "participants": 1}).to_list(None)
    cids = [c["id"] for c in convs]
    candidates = {d["author_id"] for d in letters} | set(test_users) | {m["sender_id"] for m in msgs if m["sender_id"] != "system"}
    for c in convs:
        candidates |= set(c.get("participants", []))
    ids_rx = _any(lids + cids)
    notif_or = [{"title": TEST_RX}, {"body": TEST_RX}, {"user_id": {"$in": test_users}}]
    if ids_rx:
        notif_or += [{"merge_key": {"$regex": ids_rx}}, {"link": {"$regex": ids_rx}}]
    plan = [
        ("letters", db.letters, {"id": {"$in": lids}}),
        ("conversations", db.conversations, {"id": {"$in": cids}}),
        ("replies", db.messages, {"$or": [{"conversation_id": {"$in": cids}}, {"id": {"$in": [m["id"] for m in msgs]}}]}),
        ("saves", db.saved, {"letter_id": {"$in": lids}}),
        ("reactions", db.reactions, {"letter_id": {"$in": lids}}),
        ("reads", db.reads, {"letter_id": {"$in": lids}}),
        ("stamps", db.stamps, {"letter_id": {"$in": lids}}),
        ("reports", db.reports, {"$or": [{"target_id": {"$in": lids + cids}}, {"reason": TEST_RX}, {"details": TEST_RX}]}),
        ("notifications", db.notifications, {"$or": notif_or}),
    ]
    out = {}
    for name, col, q in plan:
        out[name] = await col.count_documents(q)
        if not dry:
            await col.delete_many(q)
    removed = []
    for uid in candidates:
        u = await db.users.find_one({"id": uid}, {"_id": 0, "is_demo": 1, "is_test": 1})
        if not u or u.get("is_demo"):
            continue
        if u.get("is_test") or not dry and not (
            await db.letters.count_documents({"author_id": uid}) or await db.conversations.count_documents({"participants": uid})
            or await db.messages.count_documents({"sender_id": uid}) or await db.saved.count_documents({"user_id": uid})
            or await db.reactions.count_documents({"user_id": uid})
        ):
            removed.append(uid)
    if removed and not dry:
        for col, field in [(db.notifications, "user_id"), (db.saved, "user_id"), (db.reactions, "user_id"), (db.reads, "user_id"), (db.stamps, "user_id")]:
            await col.delete_many({field: {"$in": removed}})
        await db.blocks.delete_many({"$or": [{"user_id": {"$in": removed}}, {"blocked_id": {"$in": removed}}]})
        await db.users.delete_many({"id": {"$in": removed}})
    out["users"] = len(removed)
    out["remaining_test_letters"] = await db.letters.count_documents({"$or": [{"title": TEST_RX}, {"content": TEST_RX}]})
    out["remaining_test_replies"] = await db.messages.count_documents({"content": TEST_RX})
    return out


async def purge_once(db, key):
    if await db.migrations.find_one({"_id": key}):
        return None
    res = await purge_test_data(db)
    await db.migrations.insert_one({"_id": key, "result": res})
    return res
