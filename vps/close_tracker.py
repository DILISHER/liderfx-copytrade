"""Ochilgan/yopilgan bitimlarni kuzatish.

Vaqt kompyuter soatidan olinadi (broker soati ahamiyatsiz): bitim birinchi ko'ringan
va yo'qolgan payt. Narx va foyda MT5 tarixidan so'raladi, lekin tarix kechiksa
xabar kutib qolmaydi — oxirgi ko'ringan qiymatlar bilan ketadi.
"""
import sys
import threading
import time

HISTORY_WAIT = 4.0
HISTORY_TRIES = 3


def _log(message):
    print(message, file=sys.stderr, flush=True)


class CloseTracker:
    def __init__(self, lookup, clock=time.time, wait=HISTORY_WAIT, retry_pause=1.0, log=_log):
        # lookup(ticket, broker_open_time) -> {"price", "profit", "time", "reason"} yoki None
        self.lookup = lookup
        self.clock = clock
        self.wait = wait
        self.retry_pause = retry_pause
        self.log = log
        self.known = {}
        self.jobs = []
        self.first = True

    def observe(self, snapshot):
        """Har pozitsiyaga seenAt (ms) qo'yadi; yo'qolganlarini yopilgan deb oladi."""
        now = int(self.clock() * 1000)
        current = {}
        for item in snapshot:
            old = self.known.get(item["ticket"])
            # Birinchi o'qishda allaqachon ochiq bitimning ochilgan paytini bilmaymiz (0).
            item["seenAt"] = old["seenAt"] if old else (0 if self.first else now)
            current[item["ticket"]] = dict(item)
        for ticket, info in self.known.items():
            if ticket not in current:
                self._start(ticket, info, now)
        self.known = current
        self.first = False

    def _start(self, ticket, info, closed_at):
        job = {"ticket": ticket, "info": info, "closed_at": closed_at, "deal": None, "sent": False}

        def run():
            started = self.clock()
            for attempt in range(HISTORY_TRIES):
                try:
                    job["deal"] = self.lookup(ticket, info.get("time", 0))
                except Exception as error:
                    self.log(f"yopilgan bitim {ticket}: tarix o'qilmadi: {error}")
                if job["deal"]:
                    break
                if attempt + 1 < HISTORY_TRIES:
                    time.sleep(self.retry_pause)
            took = self.clock() - started
            if took >= 3:
                self.log(f"yopilgan bitim {ticket}: MT5 tarixi {took:.0f}s davomida so'raldi")

        job["thread"] = threading.Thread(target=run, daemon=True)
        self.jobs.append(job)
        job["thread"].start()

    def take(self):
        """Yuborishga tayyor yopilgan bitimlar. Kechikkan tarix keyin alohida yozuv bo'lib keladi."""
        now = int(self.clock() * 1000)
        out = []
        for job in list(self.jobs):
            if not job["thread"].is_alive():
                if job["deal"] or not job["sent"]:
                    out.append(_record(job, job["deal"]))
                self.jobs.remove(job)
            elif not job["sent"] and now - job["closed_at"] >= self.wait * 1000:
                job["sent"] = True
                out.append(_record(job, None))
        return out


def _record(job, deal):
    info = job["info"]
    return {
        "ticket": job["ticket"],
        "symbol": info.get("symbol", ""),
        "type": info.get("type", 0),
        "volume": info.get("volume", 0),
        "openPrice": info.get("price_open", 0),
        "closePrice": deal["price"] if deal else info.get("price_current", 0),
        "profit": deal["profit"] if deal else info.get("profit", 0),
        "closeTime": deal["time"] if deal else int(job["closed_at"] / 1000),
        "sl": info.get("sl", 0),
        "tp": info.get("tp", 0),
        "contract": info.get("contract", 0.0),
        "openTime": info.get("time", 0),
        "reason": deal["reason"] if deal else "",
        "openedAt": info.get("seenAt", 0),
        "closedAt": job["closed_at"],
        "fromHistory": bool(deal),
    }
