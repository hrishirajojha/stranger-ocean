import logging
import re

from typesafe_sdk import Noul, TypeSafeError

from jev import get_jev_client

logger = logging.getLogger(__name__)

LABELS = {
    "harassment": "Does this text harass, insult, bully or demean a person?",
    "threats": "Does this text threaten violence or harm against someone?",
    "hate": "Does this text contain hate speech against a group (race, religion, gender, sexuality, etc.)?",
    "explicit": "Does this text contain sexually explicit content?",
    "spam": "Is this text spam, advertising, or promotion of a product, link or service?",
    "scam": "Is this text a scam or an attempt to get money, credentials or financial details?",
    "personal_info": "Does this text reveal or ask for personal identifying info such as a phone number, home address, email, full legal name or social media handle?",
}

FALLBACK_PATTERNS = {
    "personal_info": r"(\+?\d[\d\s\-]{8,}\d)|([\w.+-]+@[\w-]+\.[\w.]+)|(instagram|snapchat|whatsapp|telegram)\s*[:@]",
    "spam": r"(https?://|www\.)|(buy now|free money|click here|promo code)",
    "threats": r"\b(i will kill|i'll kill|going to hurt you)\b",
    "scam": r"\b(send me money|bitcoin wallet|gift card|wire transfer)\b",
}

BLOCK_AT = 0.85
FLAG_AT = 0.55


def _fallback(text: str) -> dict:
    scores = {k: 0.0 for k in LABELS}
    low = text.lower()
    for label, pat in FALLBACK_PATTERNS.items():
        if re.search(pat, low):
            scores[label] = 0.9
    return scores


async def moderate(text: str, kind: str) -> dict:
    """kind: 'letter' or 'message'. Returns action allow|flag|block with labels."""
    ai = True
    try:
        res = await get_jev_client().system_one(
            model="jev-latest",
            state={"kind": kind, "text": text[:4000]},
            questions={k: Noul(instructions=v) for k, v in LABELS.items()},
        )
        scores = {k: float(res.nouls[k].noul) for k in LABELS}
    except (TypeSafeError, Exception) as exc:  # noqa: BLE001
        logger.warning("Jev moderation unavailable, using fallback: %s", exc)
        scores = _fallback(text)
        ai = False

    blocking = []
    flagged = []
    for label, s in scores.items():
        block_threshold = BLOCK_AT
        if label == "personal_info":
            block_threshold = 0.8 if kind == "letter" else 1.01
        if label == "spam":
            block_threshold = 0.9
        if s >= block_threshold:
            blocking.append(label)
        elif s >= FLAG_AT:
            flagged.append(label)
    action = "block" if blocking else ("flag" if flagged else "allow")
    return {
        "action": action,
        "labels": blocking or flagged,
        "scores": {k: round(v, 3) for k, v in scores.items()},
        "ai_classified": ai,
    }
