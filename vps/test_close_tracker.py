import time

from close_tracker import CloseTracker


class Clock:
    def __init__(self):
        self.now = 1000.0

    def __call__(self):
        return self.now


def pos(ticket):
    return {"ticket": ticket, "symbol": "BTCUSD", "type": 0, "volume": 0.01, "price_open": 100.0,
            "price_current": 101.0, "sl": 99.0, "tp": 103.0, "profit": 1.0, "time": 8200}


def settle(tracker):
    for job in tracker.jobs:
        job["thread"].join(2)


def main():
    clock = Clock()
    deal = {"price": 99.0, "profit": -1.0, "time": 8300, "reason": "4"}
    tracker = CloseTracker(lambda t, o: deal, clock=clock, retry_pause=0, log=lambda m: None)

    # Ishga tushishda ochiq turgan bitimning ochilgan payti noma'lum.
    first = [pos(1)]
    tracker.observe(first)
    assert first[0]["seenAt"] == 0
    second = [pos(1), pos(2)]
    clock.now = 1010.0
    tracker.observe(second)
    assert second[1]["seenAt"] == 1010000

    clock.now = 1075.0
    tracker.observe([pos(1)])
    settle(tracker)
    [record] = tracker.take()
    assert record["openedAt"] == 1010000 and record["closedAt"] == 1075000
    assert record["closePrice"] == 99.0 and record["fromHistory"]
    assert tracker.take() == []

    # Tarix kechiksa: 4 soniyadan keyin kutmasdan ketadi, aniq qiymat keyin keladi.
    release = []

    def slow(ticket, open_time):
        while not release:
            time.sleep(0.01)
        return deal

    tracker.lookup = slow
    tracker.observe([])
    closed_at = int(clock.now * 1000)
    assert tracker.take() == []
    clock.now += 5
    [early] = tracker.take()
    assert early["closedAt"] == closed_at and not early["fromHistory"] and early["closePrice"] == 101.0
    assert tracker.take() == []
    release.append(True)
    settle(tracker)
    [late] = tracker.take()
    assert late["fromHistory"] and late["closedAt"] == closed_at and late["profit"] == -1.0

    # Tarix topilmasa ham yozuv bir marta ketadi.
    tracker.lookup = lambda t, o: None
    tracker.observe([pos(3)])
    tracker.observe([])
    settle(tracker)
    [missing] = tracker.take()
    assert not missing["fromHistory"] and tracker.take() == []
    print("OK")


if __name__ == "__main__":
    main()
