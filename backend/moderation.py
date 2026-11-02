import asyncio
import json
import logging
import os
import re
import uuid
from typing import Optional

from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage

load_dotenv()
logger = logging.getLogger(__name__)

MODEL = ("anthropic", "claude-sonnet-5-5")
MOOD_MODEL = ("anthropic", "claude-haiku-5-5")
BLOCK_LABELS = ["harassment", "threats", "hate", "sexual", "spam", "scam", "personal_info", "unkind"]

MOD_SYSTEM = """You are the safety reviewer for "Letters to a Stranger", an anonymous app where people write heartfelt letters and private replies to strangers.
Sadness, grief, loneliness, heartbreak, regret and strong emotion are NORMAL here and must be allowed.
Block only content that clearly contains one of:
- harassment: insults, bullying or demeaning a person
- threats: threats of violence or harm to others
- hate: hate speech against a protected group
- sexual: sexually explicit content
- spam: advertising, promotion, links to products or services
- scam: attempts to get money, credentials or financial details
- personal_info: sharing or asking for contact or identifying details (phone, email, home address, social handles, full legal name)
{strict}Separately assess wellbeing signals (these are never a reason to set "block"):
- "heavy": true if the text dwells on deep pain, grief, sadness or hopelessness.
- "crisis": true if the writer themselves hints at suicide, self-harm, or not wanting to be alive.
- "danger": true ONLY if the text describes self-harm or suicide methods, a plan or timing, or signs of immediate danger.
Reply with JSON only, no prose: {"block": true|false, "labels": [labels from the list above], "heavy": true|false, "crisis": true|false, "danger": true|false}"""

STRICT_RULE = """This is a reply to someone who wrote about deep pain. Be strict: also block (label "unkind") anything dismissive, mocking, preachy, judgmental, flirtatious, encouraging harm, or otherwise not clearly kind and supportive.
"""

MOOD_SYSTEM = """You help someone find a letter that matches how they feel, in an app of anonymous letters.
You will get their feeling and a numbered list of existing letters. Choose the ONE letter that would best resonate with them or gently meet them where they are.
If none of the letters fits their feeling reasonably well, use 0.
Never write or change letters. Reply with JSON only: {"pick": <number from the list, or 0>}"""

FALLBACK_PATTERNS = {
    "personal_info": r"(\+?\d[\d\s\-]{8,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)|(instagram|snapchat|whatsapp|telegram)\s*[:@]",
    "spam": r"(https?://|www\.)|(buy now|free money|click here|promo code)",
    "threats": r"\b(i will kill you|i'll kill you|going to hurt you)\b",
    "scam": r"\b(send me money|bitcoin wallet|gift card|wire transfer)\b",
}
DANGER_PATTERN = r"\b(pills?|overdose|rope|razor|bridge|tonight|tomorrow|goodbye forever|my plan)\b"
CRISIS_PATTERN = r"\b(kill myself|end my life|suicid\w*|self[- ]harm|hurt myself|don'?t want to (be alive|live)|want to die)\b"

def _chat(system: str, model=MODEL) -> LlmChat:
    return LlmChat(api_key=os.environ["EMERGENT_LLM_KEY"], session_id=str(uuid.uuid4()), system_message=system).with_model(*model)


def _json(text: str) -> dict:
    m = re.search(r"\{.*\}", text or "", re.S)
    return json.loads(m.group(0)) if m else {}


async def _ask(system: str, prompt: str, model=MODEL, timeout: float = 25) -> dict:
    reply = await asyncio.wait_for(_chat(system, model).send_message(UserMessage(text=prompt)), timeout=timeout)
    return _json(reply)


def _fallback(text: str) -> dict:
    low = text.lower()
    labels = [k for k, p in FALLBACK_PATTERNS.items() if re.search(p, low)]
    crisis = bool(re.search(CRISIS_PATTERN, low))
    return {"block": bool(labels), "labels": labels, "crisis": crisis, "heavy": crisis,
            "danger": crisis and bool(re.search(DANGER_PATTERN, low))}


async def moderate(text: str, kind: str, strict: bool = False) -> dict:
    """kind: 'letter' or 'message'. Returns action allow|block, labels and wellbeing flags."""
    ai = True
    try:
        res = await _ask(MOD_SYSTEM.replace("{strict}", STRICT_RULE if strict else ""), f"Type: {kind}\nText:\n<<<\n{text[:4000]}\n>>>")
        if "block" not in res:
            raise ValueError("unparseable moderation reply")
    except Exception as exc:  # noqa: BLE001
        logger.warning("Claude moderation unavailable, using fallback: %s", exc)
        res, ai = _fallback(text), False
    labels = [lbl for lbl in res.get("labels") or [] if lbl in BLOCK_LABELS]
    block = bool(res.get("block")) and bool(labels)
    danger = bool(res.get("danger"))
    crisis = bool(res.get("crisis")) or danger
    return {"action": "block" if block else "allow", "labels": labels, "crisis": crisis, "danger": danger,
            "heavy": bool(res.get("heavy")) or crisis,
            "ai_classified": ai, "model": MODEL[1] if ai else "fallback"}


EMOTIONS = ["hopeful", "tender", "sad", "grieving", "joyful", "nostalgic", "anxious"]
EMOTION_SYSTEM = f"""You tag anonymous letters with the single emotion that best describes how they feel to read.
Choose exactly one of: {", ".join(EMOTIONS)}.
Reply with JSON only: {{"emotion": "<one of the list>"}}"""
EMOTION_HINTS = [("grieving", r"\b(died|passed away|funeral|grave|miss (you|her|him) every)\b"), ("anxious", r"\b(anxious|afraid|scared|panic|worry|worried)\b"),
                 ("joyful", r"\b(happy|joy|laughed|so glad|best day)\b"), ("nostalgic", r"\b(remember|childhood|used to|years ago)\b"),
                 ("sad", r"\b(sad|lonely|cry|cried|alone|hurt)\b"), ("hopeful", r"\b(hope|someday|tomorrow|better|again)\b")]


async def tag_emotion(text: str) -> str:
    try:
        res = await _ask(EMOTION_SYSTEM, f"Letter:\n<<<\n{text[:3000]}\n>>>", MOOD_MODEL, 10)
        e = str(res.get("emotion", "")).lower().strip()
        if e in EMOTIONS:
            return e
        raise ValueError(f"bad emotion {e!r}")
    except Exception as exc:  # noqa: BLE001
        logger.warning("Emotion tagging fell back to keywords: %s", exc)
        low = text.lower()
        return next((e for e, p in EMOTION_HINTS if re.search(p, low)), "tender")


async def pick_for_mood(feeling: str, letters: list) -> Optional[int]:
    """Returns index into letters chosen by Claude, or None if nothing fits."""
    lines = [f"{i + 1}. [{d.get('category') or 'Uncategorised'}] {d.get('title') or ''} {d['content'][:400]}".strip() for i, d in enumerate(letters)]
    res = await _ask(MOOD_SYSTEM, f"How they feel: {feeling[:500]}\n\nLetters:\n" + "\n".join(lines), MOOD_MODEL, 8)
    n = int(res.get("pick", -1))
    if n == 0:
        return None
    if not 1 <= n <= len(letters):
        raise ValueError("pick out of range")
    return n - 1
