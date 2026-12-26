"""Broker tarixini yopilgan pozitsiyalar ro'yxatiga aylantiradi (statistika uchun)."""


def build_history(deals, orders, calc_loss):
    """deals/orders — MT5 obyektlari; calc_loss(type, symbol, volume, entry, sl) -> pul yoki None."""
    opening_sl = {}
    for order in sorted(orders, key=lambda o: o.time_setup):
        if order.sl and order.position_id not in opening_sl:
            opening_sl[order.position_id] = float(order.sl)

    balance = 0.0
    positions = {}
    closed = []
    for deal in sorted(deals, key=lambda d: d.time):
        money = float(deal.profit) + float(deal.swap) + float(deal.commission) + float(getattr(deal, "fee", 0.0) or 0.0)
        if deal.type in (0, 1) and deal.position_id:
            pos = positions.get(deal.position_id)
            if deal.entry == 0:
                if pos is None:
                    pos = positions[deal.position_id] = {
                        "symbol": deal.symbol, "type": int(deal.type), "openTime": int(deal.time), "price": float(deal.price),
                        "volume": 0.0, "left": 0.0, "profit": 0.0, "balance": balance,
                    }
                pos["volume"] += float(deal.volume)
                pos["left"] += float(deal.volume)
                pos["profit"] += money
            elif pos is not None:
                pos["profit"] += money
                pos["left"] -= float(deal.volume)
                if pos["left"] <= 1e-8:
                    sl = opening_sl.get(deal.position_id)
                    risk = None
                    if sl:
                        value = calc_loss(pos["type"], pos["symbol"], pos["volume"], pos["price"], sl)
                        if value is not None:
                            risk = max(0.0, -float(value))
                    closed.append({
                        "symbol": pos["symbol"], "openTime": pos["openTime"], "closeTime": int(deal.time),
                        "profit": round(pos["profit"], 2), "balance": round(pos["balance"], 2),
                        "risk": None if risk is None else round(risk, 2),
                        # MT5 yopilish sababi: 0-2 qo'lda, 3 robot, 4 SL, 5 TP, 6 stop out.
                        "reason": int(getattr(deal, "reason", -1)),
                    })
                    del positions[deal.position_id]
        balance += money
    return closed[-3000:]
