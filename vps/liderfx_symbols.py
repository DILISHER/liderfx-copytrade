"""Broker symbol nomlarini solishtirish (indeks sinonimlari, suffikslar).

Bu fayl MetaTrader5 ga bog'lanmaydi, shuning uchun alohida testlanadi.
"""

import re

INDEX_ALIASES = [
    ["US30", "DJ30", "DOW30", "DOWJONES", "WS30", "USA30", "DJIA", "YM"],
    ["NAS100", "USTEC", "US100", "NDX100", "NASDAQ100", "USATEC", "NQ"],
    ["SPX500", "US500", "SP500", "SPX", "USA500", "ES"],
    ["GER40", "DE40", "GER30", "DAX40", "DAX30", "DAX", "DE30", "GERMANY40"],
    ["UK100", "FTSE100", "FTSE", "GB100", "UKX"],
    ["JP225", "JPN225", "JPX", "NIKKEI", "NI225"],
    ["FRA40", "CAC40", "FR40"],
    ["AUS200", "ASX200", "AU200"],
    ["HK50", "HSI", "HKG33", "HK33"],
    ["EU50", "STOXX50", "EUSTX50", "ESTX50"],
    ["US2000", "RUSSELL2000", "RUT"],
    ["CH20", "SWI20", "SMI20"],
    ["NED25", "AEX25", "NL25"],
    ["ESP35", "IBEX35", "ES35"],
    ["ITA40", "IT40"],
    ["XAUUSD", "GOLD", "XAU"],
    ["XAGUSD", "SILVER", "XAG"],
    ["USOIL", "WTI", "CRUDEOIL", "CL"],
]

MARKET_SUFFIXES = ("CASH", "SPOT", "INDEX", "IDX", "CFD", "TRADE", "RAW", "ECN", "ZERO", "PRO")

# Juftliklar (valyuta, metall, kripto): broker nom oxiriga o'z belgisini qo'shadi
# (Exness "BTCUSDm", XM "BTCUSD" / "EURUSDmicro"). Belgi olib tashlansa bir xil juftlik.
PAIR_RE = re.compile(
    r"^([A-Z]{3,10}?(?:USDT|USD|EUR|GBP|JPY|CHF|AUD|NZD|CAD|SGD|HKD|NOK|SEK|DKK|PLN|HUF|CZK|TRY|ZAR|MXN|CNH|THB|BTC))"
    r"(?:M|C|Z|R|I|E|B|MICRO|STD|VIP|PLUS)?$"
)


def normalize_symbol(name):
    return "".join(ch for ch in str(name).upper() if ch.isalnum())


def strip_market_suffix(name):
    value = normalize_symbol(name)
    for suffix in MARKET_SUFFIXES:
        if value.endswith(suffix) and len(value) > len(suffix):
            return value[: -len(suffix)]
    return value


def canonical_symbol(name):
    value = strip_market_suffix(name)
    if not value:
        return None
    pair = PAIR_RE.match(value)
    if pair:
        return pair.group(1)
    for group in INDEX_ALIASES:
        keys = {strip_market_suffix(alias) for alias in group}
        if value in keys:
            return strip_market_suffix(group[0])
    for group in INDEX_ALIASES:
        for alias in group:
            key = strip_market_suffix(alias)
            if len(key) >= 3 and (value.startswith(key) or key.startswith(value)):
                return strip_market_suffix(group[0])
    return None
