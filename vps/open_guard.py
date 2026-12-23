# Bitta treyder bitimiga bitta nusxa: order yuborishdan oldingi tekshiruv (MT5 ga bog'lanmaydi, testlanadi).
import time

HOLD_SECONDS = 60
UNKNOWN_HOLD_SECONDS = 10
_recent = {}  # comment -> shu vaqtgacha qayta ochilmaydi


def already_open(comment, positions, magic, now=None):
    if not comment.startswith("LF:"):
        return False
    now = time.time() if now is None else now
    if _recent.get(comment, 0) > now:
        return True
    return any(p.magic == magic and p.comment == comment for p in positions or [])


def remember(comment, unknown=False, now=None):
    """unknown=True: broker javobi noaniq (order bajarilgan bo'lishi mumkin) — qisqa kutamiz."""
    now = time.time() if now is None else now
    _recent[comment] = now + (UNKNOWN_HOLD_SECONDS if unknown else HOLD_SECONDS)
