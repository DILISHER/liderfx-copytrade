"""Broker serverini MT5 ning o'z qidiruvi orqali topish.

MT5 login/parol berilsa ham, server manzili ro'yxatida (config/servers.dat) yo'q brokerga
ulana olmaydi. Bu skript alohida (hisobsiz) terminalni ochib, «Открыть счет» oynasiga broker
nomini yozadi va qidiradi — MT5 manzillarni o'zi yuklab servers.dat ga yozadi.

Ishga tushirish: python find_broker.py <terminal64.exe> <server nomi>
Parol ishlatilmaydi. Oxirgi qatorda JSON natija chiqadi.
"""
import json
import os
import re
import subprocess
import sys
import time

DIALOG_EDIT = 10814
DIALOG_SEARCH = 10815
DIALOG_LIST = 10729
CMD_OPEN_ACCOUNT = 32919
MAIN_CLASS = "MetaQuotes::MetaTrader::5.00"


def queries(server):
    """Server nomidan qidiruv so'zlari: "ForexClub-MT5 Demo Server" -> ForexClub, Forex Club, Forex."""
    head = re.split(r"[-–_]", str(server or "").strip())[0].strip()
    spaced = re.sub(r"(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])", " ", head)
    words = spaced.split()
    out = []
    for item in (head, spaced, words[0] if words else ""):
        if len(item) >= 3 and item.lower() not in [x.lower() for x in out]:
            out.append(item)
    return out


def search(exe, server):
    import ctypes
    from ctypes import wintypes as W

    u = ctypes.windll.user32
    u.SendMessageW.argtypes = [W.HWND, W.UINT, W.WPARAM, W.LPARAM]
    u.SendMessageW.restype = ctypes.c_ssize_t
    u.PostMessageW.argtypes = [W.HWND, W.UINT, W.WPARAM, W.LPARAM]
    enum_proc = ctypes.WINFUNCTYPE(W.BOOL, W.HWND, W.LPARAM)

    def pid_of(window):
        pid = W.DWORD()
        u.GetWindowThreadProcessId(window, ctypes.byref(pid))
        return pid.value

    def windows(pid):
        found = []
        u.EnumWindows(enum_proc(lambda w, _: found.append(w) or True), 0)
        return [w for w in found if pid_of(w) == pid]

    def class_of(window):
        buf = ctypes.create_unicode_buffer(128)
        u.GetClassNameW(window, buf, 128)
        return buf.value

    def child(window, control):
        found = []
        u.EnumChildWindows(window, enum_proc(lambda c, _: found.append(c) or True), 0)
        return next((c for c in found if u.GetDlgCtrlID(c) == control), None)

    def dialog(pid, seconds):
        end = time.time() + seconds
        while time.time() < end:
            for window in windows(pid):
                if class_of(window) == "#32770" and child(window, DIALOG_EDIT) and child(window, DIALOG_SEARCH):
                    return window
            time.sleep(0.5)
        return None

    servers = os.path.join(os.path.dirname(exe), "config", "servers.dat")

    def stamp():
        try:
            info = os.stat(servers)
            return (info.st_size, info.st_mtime)
        except OSError:
            return (0, 0)

    before = stamp()
    words = queries(server)
    result = {"ok": False, "queries": words, "rows": [], "changed": False}
    proc = subprocess.Popen([exe, "/portable"], cwd=os.path.dirname(exe))
    try:
        box = dialog(proc.pid, 30)
        if not box:
            # Oyna o'zi chiqmasa, menyudagi «Открыть счет» buyrug'i yuboriladi.
            for window in windows(proc.pid):
                if class_of(window) == MAIN_CLASS:
                    u.PostMessageW(window, 0x0111, CMD_OPEN_ACCOUNT, 0)
            box = dialog(proc.pid, 30)
        if not box:
            result["error"] = "«Открыть счет» oynasi topilmadi"
            return result
        time.sleep(3)
        # Oynalar yashiriladi: kompyuterda ishlayotgan odamga xalaqit bermasin.
        for window in windows(proc.pid):
            u.ShowWindow(window, 0)
        rows = child(box, DIALOG_LIST)
        for word in words:
            text = ctypes.create_unicode_buffer(word)
            u.SendMessageW(child(box, DIALOG_EDIT), 0x000C, 0, ctypes.addressof(text))
            u.PostMessageW(child(box, DIALOG_SEARCH), 0x00F5, 0, 0)
            count = 0
            for _ in range(15):
                time.sleep(1)
                count = u.SendMessageW(rows, 0x1004, 0, 0) if rows else 0
                if count > 1:
                    break
            time.sleep(5)
            count = u.SendMessageW(rows, 0x1004, 0, 0) if rows else 0
            result["rows"].append(int(count))
        result["ok"] = any(n > 1 for n in result["rows"])
        u.PostMessageW(child(box, 2), 0x00F5, 0, 0)
        time.sleep(2)
    finally:
        for window in windows(proc.pid):
            u.PostMessageW(window, 0x0010, 0, 0)
        try:
            proc.wait(20)
        except subprocess.TimeoutExpired:
            proc.kill()
        result["changed"] = stamp() != before
    return result


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    try:
        outcome = search(sys.argv[1], sys.argv[2])
    except Exception as error:  # noqa: BLE001
        outcome = {"ok": False, "error": str(error)}
    print(json.dumps(outcome, ensure_ascii=False), flush=True)
