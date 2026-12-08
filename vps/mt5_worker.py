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
symbol_wanted = env("MT5_SYMBOL", "EURUSD")
lot = float(env("MT5_LOT", "0.01"))

if not login_raw or not password or not server:
    fail("env", "MT5_LOGIN / MT5_PASSWORD / MT5_SERVER kerak")

try:
    login = int(login_raw)
except ValueError:
    fail("env", f"login raqam emas: {login_raw}")


def init_without_credentials():
    try:
        if terminal:
            return mt5.initialize(path=terminal, portable=portable, timeout=60000)
        return mt5.initialize(timeout=60000)
    except Exception:  # noqa: BLE001
        return False


initialized = init_without_credentials()
if not initialized:
    mt5.shutdown()
    try:
        if terminal:
            initialized = mt5.initialize(
                path=terminal, portable=portable, login=login,
                password=password, server=server, timeout=60000,
            )
        else:
            initialized = mt5.initialize(
                login=login, password=password, server=server, timeout=60000,
            )
    except Exception:  # noqa: BLE001
        initialized = False

if not initialized:
    fail("initialize", f"terminalga ulanmadi: {mt5.last_error()}")

info = mt5.account_info()
if info is None:
    fail("account", f"account_info bo'sh: {mt5.last_error()}")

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
}

if info.login != login:
    fail("account", f"boshqa hisob ulangan: {info.login} != {login}", account=summary)

emit({"ok": True, "stage": "account", "account": summary})

if action in ("account", "check"):
    mt5.shutdown()
    sys.exit(0)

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
    "deviation": 30,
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
