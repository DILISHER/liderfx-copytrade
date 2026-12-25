"""LiderFX MT5 worker (Windows).

MetaTrader5 rasmiy Python paketi orqali telefonda ulangan hisobda order ochadi.
EA, chart yoki WebRequest kerak emas: Node agent terminalni ochadi, bu skript
uning ichida order yuboradi.

Muhim: parol faqat env orqali keladi (argv'da ko'rinmaydi) va chop etilmaydi.

Rejimlar (WORKER_ACTION):
  account     - hisob ma'lumotini tekshirish, order yo'q
  test-order  - kichik sinov orderi (standart 0.01 lot)

Chiqish: har qator - bitta JSON.
"""

import json
import os
import sys
import time
import queue
import threading

MAGIC = 770077


def emit(payload):
    print(json.dumps(payload, ensure_ascii=False), flush=True)


def fail(stage, message, **extra):
    emit({"ok": False, "stage": stage, "error": str(message), **extra})
    sys.exit(2)


try:
    import MetaTrader5 as mt5
except Exception as exc:  # noqa: BLE001
    fail("import", f"MetaTrader5 paketi yo'q: {exc}")


def env(name, default=""):
    return (os.environ.get(name) or default).strip()


login_raw = env("MT5_LOGIN")
password = env("MT5_PASSWORD")
server = env("MT5_SERVER")
terminal = env("MT5_TERMINAL")
portable = env("MT5_PORTABLE", "1") == "1"
action = env("WORKER_ACTION", "account")
stream_ms = max(50, int(env("MT5_STREAM_MS", "80")))
deviation = max(10, int(env("MT5_DEVIATION", "100")))
symbol_wanted = env("MT5_SYMBOL", "EURUSD")
lot = float(env("MT5_LOT", "0.01"))

if not login_raw or not password or not server:
    fail("env", "MT5_LOGIN / MT5_PASSWORD / MT5_SERVER kerak")

try:
    login = int(login_raw)
except ValueError:
    fail("env", f"login raqam emas: {login_raw}")


def init_kwargs(with_credentials=False):
    kwargs = {"timeout": 8000}
    if terminal:
        kwargs["path"] = terminal
        kwargs["portable"] = portable
    if with_credentials:
        kwargs["login"] = login
        kwargs["password"] = password
        kwargs["server"] = server
    return kwargs


def connect_account():
    """Terminal tayyor bo'lishini kutadi va shu login bilan ulanishni tekshiradi.

    Qaytadi: (account_info, xato_matni). Xato bo'lsa account_info None.
    """
    deadline = time.time() + float(env("MT5_INIT_DEADLINE", "45"))
    last_error = None
    tried_credentials = False
    while True:
        try:
            ok = mt5.initialize(**init_kwargs(False))
        except Exception:  # noqa: BLE001
            ok = False
        if ok:
            info = mt5.account_info()
            if info is not None and int(info.login) == login:
                return info, None
            if info is None and not tried_credentials:
                # Terminal ochiq, lekin kirmagan (parol oynasi): parolni dastur o'zi beradi.
                tried_credentials = True
                if mt5.login(login, password=password, server=server, timeout=30000):
                    info = mt5.account_info()
                    if info is not None and int(info.login) == login:
                        return info, None
                else:
                    error = mt5.last_error()
                    if error and error[0] == -6:
                        mt5.shutdown()
                        return None, f"login/parol rad etildi: {error}"
                info = None
            if info is not None and not tried_credentials:
                tried_credentials = True
                mt5.shutdown()
                try:
                    if mt5.initialize(**init_kwargs(True)):
                        info = mt5.account_info()
                        if info is not None and int(info.login) == login:
                            return info, None
                        if info is not None:
                            mt5.shutdown()
                            return None, f"boshqa hisob ulangan: {info.login} != {login}"
                except Exception:  # noqa: BLE001
                    pass
            mt5.shutdown()
        else:
            last_error = mt5.last_error()
            mt5.shutdown()
            if not tried_credentials:
                tried_credentials = True
                try:
                    if mt5.initialize(**init_kwargs(True)):
                        info = mt5.account_info()
                        if info is not None and int(info.login) == login:
                            return info, None
                        if info is not None:
                            mt5.shutdown()
                            return None, f"boshqa hisob ulangan: {info.login} != {login}"
                except Exception:  # noqa: BLE001
                    pass
                last_error = mt5.last_error()
                mt5.shutdown()
        if time.time() >= deadline:
            return None, f"terminalga ulanmadi: {last_error}"
        time.sleep(2)


info, connect_error = connect_account()
if info is None:
    fail("initialize", connect_error or "terminalga ulanmadi")

summary = {
    "login": info.login,
    "server": info.server,
    "name": info.name,
    "currency": info.currency,
    "balance": info.balance,
    "equity": info.equity,
    "leverage": info.leverage,
    "trade_allowed": bool(info.trade_allowed),
    "terminal": mt5.terminal_info().name if mt5.terminal_info() else None,
    "terminal_trade_allowed": bool(mt5.terminal_info().trade_allowed) if mt5.terminal_info() else None,
    "terminal_api_disabled": bool(getattr(mt5.terminal_info(), "tradeapi_disabled", False)) if mt5.terminal_info() else None,
}

if info.login != login:
    fail("account", f"boshqa hisob ulangan: {info.login} != {login}", account=summary)

emit({"ok": True, "stage": "account", "account": summary})

if action in ("account", "check"):
    mt5.shutdown()
    sys.exit(0)


# Indekslar brokerlarda turli nom bilan keladi: US30 / DJ30 / WS30.cash,
# NAS100 / USTEC / US100, GER40 / DE40 / DAX40 kabi. Quyidagi guruhlar
# bir xil instrumentning sinonimlarini bog'laydi.
from history import build_history
from liderfx_symbols import INDEX_ALIASES, canonical_symbol, normalize_symbol, strip_market_suffix

_symbol_cache = {"at": 0.0, "names": [], "canonical": {}}


def all_symbols():
    now = time.time()
    if now - _symbol_cache["at"] > 300 or not _symbol_cache["names"]:
        names = [item.name for item in (mt5.symbols_get() or [])]
        names.sort(key=len)
        canonical = {}
        for name in names:
            key = canonical_symbol(name)
            if key and key not in canonical:
                canonical[key] = name
        _symbol_cache["names"] = names
        _symbol_cache["canonical"] = canonical
        _symbol_cache["at"] = now
    return _symbol_cache["names"], _symbol_cache["canonical"]


def resolve_symbol(name):
    wanted = str(name or "").strip()
    if not wanted:
        return None
    if mt5.symbol_info(wanted) is not None:
        return wanted
    names, canonical = all_symbols()
    upper = wanted.upper()
    for candidate in names:
        if candidate.upper() == upper:
            return candidate
    key = canonical_symbol(wanted)
    if key and key in canonical:
        return canonical[key]
    if key:
        # Guruhdagi boshqa nom ham mos kelishi mumkin (masalan US30 -> WS30.cash).
        for alias in next((group for group in INDEX_ALIASES if strip_market_suffix(group[0]) == key), []):
            alias_key = strip_market_suffix(alias)
            if alias_key in canonical:
                return canonical[alias_key]
    candidates = [candidate for candidate in names if upper in candidate.upper()]
    if candidates:
        return candidates[0]
    base = normalize_symbol(wanted)
    if len(base) >= 3:
        candidates = [candidate for candidate in names if base in normalize_symbol(candidate)]
        if candidates:
            return candidates[0]
    return None


def volume_decimals(step):
    text = f"{float(step):.10f}".rstrip("0").rstrip(".")
    return len(text.split(".")[1]) if "." in text else 0


def normalize_volume(requested, symbol):
    """Brokerning min/step/max chegarasiga moslaydi (indekslarda min ko'pincha 0.1)."""
    si = mt5.symbol_info(symbol)
    if si is None:
        return max(0.01, float(requested or 0.01))
    step = float(si.volume_step or 0.01)
    vmin = float(si.volume_min or step)
    vmax = float(si.volume_max or 100.0)
    value = float(requested or vmin)
    steps = max(1, round(value / step)) if step > 0 else 1
    value = steps * step
    value = min(vmax, max(vmin, value))
    return round(value, volume_decimals(step))


def shifted_stops(command, entry, side, symbol):
    """Treyder narxidan SL/TP masofasini followerning real kirish narxiga ko'chiradi.

    Turli brokerlarda indeks quote shkalasi boshqacha bo'lishi mumkin, shuning
    uchun masofa nisbat (follower/trader) bilan hisoblanadi.
    """
    si = mt5.symbol_info(symbol)
    digits = int(si.digits) if si is not None else 5
    trader_open = float(command.get("traderPrice") or 0)
    sl = float(command.get("sl") or 0)
    tp = float(command.get("tp") or 0)

    def translate(level):
        if level <= 0:
            return 0.0
        if trader_open > 0 and entry > 0:
            ratio = entry / trader_open
            # Bir xil broker/shkala: treyder SL/TP aynan o'sha narxda qoladi.
            if 0.98 <= ratio <= 1.02:
                return round(level, digits)
            level = entry + (level - trader_open) * ratio
        return round(level, digits)

    sl = translate(sl)
    tp = translate(tp)

    if si is not None and getattr(si, "trade_stops_level", 0):
        min_dist = float(si.trade_stops_level) * float(si.point or 0)
        if min_dist > 0:
            if sl > 0 and abs(entry - sl) < min_dist:
                sl = round(entry - min_dist if sl < entry else entry + min_dist, digits)
            if tp > 0 and abs(tp - entry) < min_dist:
                tp = round(entry + min_dist if tp >= entry else entry - min_dist, digits)

    # Noto'g'ri tomonda qolgan stop: o'chirmaymiz — treyder masofasini saqlab, kirishdan nariga suramiz.
    if sl > 0 and ((side == "buy" and sl >= entry) or (side == "sell" and sl <= entry)):
        dist = abs(trader_open - sl) if trader_open > 0 else 0.0
        sl = round(entry - dist, digits) if side == "buy" and dist > 0 else (round(entry + dist, digits) if dist > 0 else 0.0)
    if tp > 0 and ((side == "buy" and tp <= entry) or (side == "sell" and tp >= entry)):
        dist = abs(trader_open - tp) if trader_open > 0 else 0.0
        tp = round(entry + dist, digits) if side == "buy" and dist > 0 else (round(entry - dist, digits) if dist > 0 else 0.0)
    return sl, tp


def filling_for(symbol):
    si = mt5.symbol_info(symbol)
    if si is None:
        return mt5.ORDER_FILLING_IOC
    if si.filling_mode & 2:
        return mt5.ORDER_FILLING_IOC
    if si.filling_mode & 1:
        return mt5.ORDER_FILLING_FOK
    return mt5.ORDER_FILLING_RETURN


def send_result(command_id, payload):
    emit({"type": "result", "id": command_id, **payload})


def do_open(command_id, command):
    # Shu treyder bitimining nusxasi terminalda bor bo'lsa, ikkinchisi ochilmaydi.
    comment = str(command.get("comment", ""))[:31]
    if comment.startswith("LF:") and any(p.magic == MAGIC and p.comment == comment for p in mt5.positions_get() or []):
        send_result(command_id, {"ok": True, "duplicate": True})
        return
    symbol = resolve_symbol(command.get("symbol", ""))
    if not symbol:
        send_result(command_id, {"ok": False, "error": f"symbol topilmadi: {command.get('symbol')}"})
        return
    mt5.symbol_select(symbol, True)
    tick = mt5.symbol_info_tick(symbol)
    if tick is None:
        send_result(command_id, {"ok": False, "error": f"tick yoq: {symbol}"})
        return
    side = str(command.get("side", "buy")).lower()
    price = tick.ask if side == "buy" else tick.bid
    volume = normalize_volume(command.get("volume", 0.01), symbol)
    sl, tp = shifted_stops(command, price, side, symbol)
    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": volume,
        "type": mt5.ORDER_TYPE_BUY if side == "buy" else mt5.ORDER_TYPE_SELL,
        "price": price,
        "deviation": deviation,
        "magic": MAGIC,
        "comment": str(command.get("comment", "LiderFX"))[:31],
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": filling_for(symbol),
    }
    if sl > 0:
        request["sl"] = sl
    if tp > 0:
        request["tp"] = tp
    result = mt5.order_send(request)
    if result is None:
        send_result(command_id, {"ok": False, "error": f"order_send None: {mt5.last_error()}"})
        return
    ok = result.retcode == mt5.TRADE_RETCODE_DONE
    send_result(command_id, {
        "ok": ok,
        "ticket": result.order,
        "price": result.price,
        "retcode": result.retcode,
        "comment": result.comment,
        "volume": volume,
        "requested_volume": float(command.get("volume") or 0),
        "symbol": symbol,
    })


def _close_one(ticket):
    positions = mt5.positions_get(ticket=ticket) or []
    if not positions:
        return {"ok": True, "note": "position allaqachon yopilgan", "ticket": ticket}
    position = positions[0]
    tick = mt5.symbol_info_tick(position.symbol)
    if tick is None:
        return {"ok": False, "error": f"tick yoq: {position.symbol}", "ticket": ticket}
    is_buy = position.type == mt5.POSITION_TYPE_BUY
    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": position.symbol,
        "volume": position.volume,
        "type": mt5.ORDER_TYPE_SELL if is_buy else mt5.ORDER_TYPE_BUY,
        "position": position.ticket,
        "price": tick.bid if is_buy else tick.ask,
        "deviation": deviation,
        "magic": MAGIC,
        "comment": "LiderFX close",
        "type_time": mt5.ORDER_TIME_GTC,
        "type_filling": filling_for(position.symbol),
    }
    result = mt5.order_send(request)
    if result is None:
        return {"ok": False, "error": f"order_send None: {mt5.last_error()}", "ticket": ticket}
    return {
        "ok": result.retcode == mt5.TRADE_RETCODE_DONE,
        "retcode": result.retcode,
        "comment": result.comment,
        "ticket": position.ticket,
    }


def do_close(command_id, command):
    send_result(command_id, _close_one(int(command.get("ticket", 0))))


def do_close_many(command_id, command):
    tickets = command.get("tickets") or []
    results = []
    for t in tickets:
        try:
            results.append(_close_one(int(t)))
        except Exception as exc:  # noqa: BLE001
            results.append({"ok": False, "error": str(exc), "ticket": t})
    send_result(command_id, {"ok": all(r.get("ok") for r in results), "results": results})


def do_modify(command_id, command):
    ticket = int(command.get("ticket", 0))
    positions = mt5.positions_get(ticket=ticket) or []
    if not positions:
        send_result(command_id, {"ok": False, "error": "position topilmadi"})
        return
    position = positions[0]
    sl = float(command.get("sl") or 0)
    tp = float(command.get("tp") or 0)
    # Stop darajasiga juda yaqin bo'lsa MT5 rad etadi (10016): narx tomoniga qonuniy qilib qisamiz.
    tick = mt5.symbol_info_tick(position.symbol)
    sym_info = mt5.symbol_info(position.symbol)
    if tick is not None and sym_info is not None:
        point = float(sym_info.point or 0)
        stops = int(sym_info.trade_stops_level or 0) * point
        margin = stops + point * 2
        if position.type == mt5.POSITION_TYPE_BUY:
            if sl > 0 and sl >= float(tick.bid) - margin: sl = max(0.0, float(tick.bid) - margin)
            if tp > 0 and tp <= float(tick.ask) + margin: tp = float(tick.ask) + margin
        else:
            if sl > 0 and sl <= float(tick.ask) + margin: sl = float(tick.ask) + margin
            if tp > 0 and tp >= float(tick.bid) - margin: tp = max(0.0, float(tick.bid) - margin)
    request = {
        "action": mt5.TRADE_ACTION_SLTP,
        "symbol": position.symbol,
        "position": position.ticket,
        "sl": sl,
        "tp": tp,
    }
    result = mt5.order_send(request)
    if result is None:
        send_result(command_id, {"ok": False, "error": f"order_send None: {mt5.last_error()}"})
        return
    send_result(command_id, {
        "ok": result.retcode == mt5.TRADE_RETCODE_DONE,
        "retcode": result.retcode,
        "comment": result.comment,
        "ticket": position.ticket,
    })


def handle_command(line):
    try:
        command = json.loads(line)
    except Exception:
        return
    command_id = command.get("id")
    kind = command.get("cmd")
    try:
        if kind == "open":
            do_open(command_id, command)
        elif kind == "close":
            do_close(command_id, command)
        elif kind == "close_many":
            do_close_many(command_id, command)
        elif kind == "modify":
            do_modify(command_id, command)
        elif kind == "ping":
            send_result(command_id, {"ok": True})
        else:
            send_result(command_id, {"ok": False, "error": f"nomalum cmd: {kind}"})
    except Exception as exc:  # noqa: BLE001
        send_result(command_id, {"ok": False, "error": str(exc)})


def stream_loop():
    inbox = queue.Queue()

    def reader():
        for line in sys.stdin:
            line = line.strip()
            if line:
                inbox.put(line)

    threading.Thread(target=reader, daemon=True).start()
    emit({"type": "ready", "login": login, "account": summary})
    candles_cache = {}
    contract_cache = {}
    recent_candle_symbols = {}
    pending_closed = []
    known_positions = {}
    history_at = [0.0]

    def send_history():
        try:
            from datetime import datetime, timedelta, timezone
            start = datetime(2000, 1, 1, tzinfo=timezone.utc)
            end = datetime.now(tz=timezone.utc) + timedelta(days=2)
            deals = mt5.history_deals_get(start, end) or []
            orders = mt5.history_orders_get(start, end) or []
            emit({"type": "history", "deals": build_history(deals, orders, mt5.order_calc_profit)})
        except Exception as history_error:
            print(f"tarix o'qilmadi: {history_error}", file=sys.stderr, flush=True)

    def stream_iteration():
        nonlocal pending_closed
        positions = mt5.positions_get() or []
        snapshot = [{
            "ticket": p.ticket,
            "symbol": p.symbol,
            "type": 0 if p.type == mt5.POSITION_TYPE_BUY else 1,
            "volume": p.volume,
            "price_open": p.price_open,
            "price_current": p.price_current,
            "sl": p.sl,
            "tp": p.tp,
            "profit": p.profit,
            "magic": p.magic,
            "comment": p.comment,
            "time": int(p.time),
        } for p in positions]
        for item, p in zip(snapshot, positions):
            if item["symbol"] not in contract_cache:
                try:
                    sym_info = mt5.symbol_info(item["symbol"])
                    contract_cache[item["symbol"]] = float(sym_info.trade_contract_size) if sym_info else 0.0
                except Exception:
                    contract_cache[item["symbol"]] = 0.0
            item["contract"] = contract_cache[item["symbol"]]
        info = mt5.account_info()
        # Vijet grafigi uchun M5 shamlar (6-ustun — spred, narxda) (har simvol uchun 15 soniyada bir yangilanadi — oqim sekinlashmasin).
        candles_out = {}
        stamp = time.time()
        for p in positions:
            recent_candle_symbols[p.symbol] = stamp
        refreshed_this_round = 0
        for symbol in [sym for sym, seen_at in list(recent_candle_symbols.items()) if stamp - seen_at <= 600]:
            cached = candles_cache.get(symbol)
            # Har iteratsiyada ko'pi bilan bitta simvol yangilanadi: copy_rates bloklasa ham oqim to'xtamaydi.
            if (not cached or stamp - cached[0] >= 15) and refreshed_this_round >= 1:
                if cached and cached[1]:
                    candles_out[symbol] = cached[1]
                continue
            if not cached or stamp - cached[0] >= 15:
                refreshed_this_round += 1
                try:
                    rates = mt5.copy_rates_from_pos(symbol, mt5.TIMEFRAME_M5, 0, 100)
                    info_s = mt5.symbol_info(symbol)
                    point = float(info_s.point) if info_s else 0.0
                    rows = [[int(r[0]), float(r[1]), float(r[2]), float(r[3]), float(r[4]), round(float(r[6]) * point, 6)] for r in rates] if rates is not None else []
                except Exception:
                    rows = cached[1] if cached else []
                candles_cache[symbol] = (stamp, rows)
                cached = candles_cache[symbol]
            if cached and cached[1]:
                candles_out[symbol] = cached[1]
        emit({
            "type": "positions",
            "positions": snapshot,
            "candles": candles_out,
            "closed": pending_closed,
            "balance": float(info.balance) if info else None,
            "equity": float(info.equity) if info else None,
            "margin": float(info.margin) if info else None,
            "free_margin": float(info.margin_free) if info else None,
            "margin_level": float(info.margin_level) if info else None,
            # MT5: 0 demo, 1 contest, 2 real.
            "trade_mode": int(info.trade_mode) if info else None,
        })
        pending_closed = []
        # Treyder statistikasi: ishga tushganda va har soatda butun tarix yuboriladi.
        if env("WORKER_ROLE") == "trader" and time.time() - history_at[0] > 3600:
            history_at[0] = time.time()
            threading.Thread(target=send_history, daemon=True).start()
        # Yopilgan bitimlar tarixi alohida threadda: oqim va nusxa buyruqlari tiqilib qolmaydi.
        gone_tickets_snapshot = [t for t in list(known_positions) if t not in {item["ticket"] for item in snapshot}]
        def _history_scan():
            nonlocal pending_closed
            closed_out = []
            for gone_ticket in gone_tickets_snapshot:
                old_info = known_positions.pop(gone_ticket)
                close_price = old_info["last_price"]
                close_profit = old_info["last_profit"]
                close_time = int(time.time())
                close_reason = ""
                try:
                    from datetime import datetime, timezone

                    try:
                        deals = mt5.history_deals_get(
                            position=gone_ticket,
                            # Vaqtlar broker soatida (UTC dan ±14 soat): oraliq keng olinadi.
                            date_from=datetime.fromtimestamp(max(0, old_info["time"] - 86400), tz=timezone.utc),
                            date_to=datetime.fromtimestamp(stamp + 86400, tz=timezone.utc),
                        )
                    except Exception:
                        deals = None
                    best = None
                    if deals:
                        for deal in deals:
                            if int(deal.entry) in (1, 3) and (best is None or int(deal.time) >= int(best.time)):
                                best = deal
                    if best is not None:
                        close_price = float(best.price)
                        close_profit = float(best.profit) + float(best.swap) + float(best.commission)
                        close_time = int(best.time)
                    close_reason = ""
                    if best is not None:
                        try:
                            close_reason = str(best.reason or "").lower()
                        except Exception:
                            close_reason = ""
                except Exception:
                    pass
                closed_out.append({
                    "ticket": gone_ticket,
                    "symbol": old_info["symbol"],
                    "type": old_info["type"],
                    "volume": old_info["volume"],
                    "openPrice": old_info["price_open"],
                    "closePrice": close_price,
                    "profit": close_profit,
                    "closeTime": close_time,
                    "sl": old_info["sl"],
                    "contract": old_info.get("contract", 0.0),
                    "tp": old_info["tp"],
                    "openTime": old_info["time"],
                    "reason": close_reason,
                })
            if closed_out:
                pending_closed = closed_out + pending_closed
        # (pending_closed thread ichida to'ldiriladi)
        try:
            threading.Thread(target=_history_scan, daemon=True).start()
        except Exception:
            pending_closed = []
        for item in snapshot:
            known_positions[item["ticket"]] = {
                "symbol": item["symbol"], "type": item["type"], "volume": item["volume"],
                "price_open": item["price_open"], "time": item["time"],
                "sl": item["sl"], "tp": item["tp"],
                "last_price": item["price_current"], "last_profit": item["profit"],
                "contract": item.get("contract", 0.0),
            }

        deadline = time.time() + (stream_ms / 1000.0)
        while True:
            remaining = deadline - time.time()
            if remaining <= 0:
                break
            try:
                line = inbox.get(timeout=remaining)
            except queue.Empty:
                break
            handle_command(line)
            if not inbox.empty():
                deadline = time.time() + 1.5

    while True:
        try:
            stream_iteration()
        except Exception as iteration_error:
            print(f"worker iteration xatosi: {iteration_error}", file=sys.stderr, flush=True)
            time.sleep(0.5)


if action == "stream":
    try:
        stream_loop()
    finally:
        mt5.shutdown()

# --- symbol topish (broker suffix qo'shishi mumkin: EURUSD.a) ---
symbol = symbol_wanted
if mt5.symbol_info(symbol) is None:
    candidates = [s.name for s in (mt5.symbols_get() or []) if symbol_wanted.upper() in s.name.upper()]
    if not candidates:
        fail("symbol", f"symbol topilmadi: {symbol_wanted}")
    candidates.sort(key=len)
    symbol = candidates[0]
if not mt5.symbol_select(symbol, True):
    fail("symbol", f"symbol_select ishlamadi: {symbol}", symbol=symbol)

tick = mt5.symbol_info_tick(symbol)
if tick is None:
    fail("tick", f"tick yo'q: {symbol}")

si = mt5.symbol_info(symbol)
filling = mt5.ORDER_FILLING_IOC
if si is not None and not (si.filling_mode & 2):
    filling = mt5.ORDER_FILLING_FOK if (si.filling_mode & 1) else mt5.ORDER_FILLING_RETURN

request = {
    "action": mt5.TRADE_ACTION_DEAL,
    "symbol": symbol,
    "volume": lot,
    "type": mt5.ORDER_TYPE_BUY,
    "price": tick.ask,
    "deviation": deviation,
    "magic": MAGIC,
    "comment": "LiderFX test",
    "type_time": mt5.ORDER_TIME_GTC,
    "type_filling": filling,
}

result = mt5.order_send(request)
if result is None:
    fail("order_send", f"None qaytdi: {mt5.last_error()}", symbol=symbol)

if result.retcode != mt5.TRADE_RETCODE_DONE:
    fail(
        "order_send",
        f"retcode={result.retcode} {result.comment}",
        symbol=symbol,
        retcode=result.retcode,
        comment=result.comment,
        request_price=tick.ask,
    )

emit({
    "ok": True,
    "stage": "order",
    "symbol": symbol,
    "lot": lot,
    "order": result.order,
    "deal": result.deal,
    "price": result.price,
    "comment": result.comment,
})
mt5.shutdown()
