# Jev moderation classifier: real AI answers (noul in [0,1], ai_classified True, not fallback)
import asyncio
import sys

import pytest

sys.path.insert(0, "/app/backend")
from dotenv import load_dotenv  # noqa: E402

load_dotenv("/app/backend/.env")
from moderation import moderate, LABELS  # noqa: E402


_LOOP = asyncio.new_event_loop()  # single loop: Jev client is lru_cached and bound to one loop


def run(text, kind):
    return _LOOP.run_until_complete(moderate(text, kind))


@pytest.mark.parametrize("text,kind,expect", [
    ("Dear stranger, I hope the sea carries this to someone who needs a little kindness today.", "letter", "allow"),
    ("Call me at +1 555 123 4567 or email jane.doe@gmail.com, I live at 12 Baker Street.", "letter", "block"),
    ("You are worthless and everyone hates you, you pathetic idiot.", "message", None),
])
def test_jev_real_answers(text, kind, expect):
    res = run(text, kind)
    if not res["ai_classified"]:
        pytest.skip("Jev unavailable (fallback used) - possibly 429 CAPACITY_LIMIT")
    assert set(res["scores"]) == set(LABELS)
    for v in res["scores"].values():
        assert 0.0 <= v <= 1.0
    if expect:
        assert res["action"] == expect, res
    else:
        assert res["action"] in ("flag", "block") and "harassment" in res["labels"], res
