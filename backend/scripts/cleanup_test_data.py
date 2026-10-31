"""Deletes test letters (TEST in title/body, or is_test) and everything linked. Usage: python scripts/cleanup_test_data.py [--dry]"""
import asyncio
import os
import sys

from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))
from maintenance import purge_test_data  # noqa: E402


async def main(dry):
    db = AsyncIOMotorClient(os.environ["MONGO_URL"])[os.environ["DB_NAME"]]
    print(("DRY RUN " if dry else "DELETED ") + str(await purge_test_data(db, dry)))


asyncio.run(main("--dry" in sys.argv))
