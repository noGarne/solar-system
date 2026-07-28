#!/usr/bin/env python3
"""Drive the real app with genuine browser input via CDP.

Synthetic PointerEvents do not exercise pointer capture, focus, or the browser
hit-test path, so they cannot reproduce input bugs. Input.dispatchMouseEvent
goes through Chrome's real input pipeline, exactly like a physical click.
"""
import json, subprocess, time, urllib.request, sys
from websocket import create_connection  # websocket-client

PORT = 9333
URL = "http://localhost:5173/"

chrome = subprocess.Popen([
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "--headless=new", f"--remote-debugging-port={PORT}",
    "--window-size=1280,800", "--enable-unsafe-swiftshader",
    "--no-first-run", "--user-data-dir=/tmp/cdp-profile",
    "--remote-allow-origins=*", URL,
], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

try:
    ws_url = None
    for _ in range(50):
        try:
            tabs = json.load(urllib.request.urlopen(f"http://localhost:{PORT}/json"))
            for t in tabs:
                if t.get("type") == "page" and "5173" in t.get("url", ""):
                    ws_url = t["webSocketDebuggerUrl"]
                    break
            if ws_url:
                break
        except Exception:
            pass
        time.sleep(0.2)
    if not ws_url:
        print("NO_TAB"); sys.exit(1)

    ws = create_connection(ws_url, timeout=20)
    mid = [0]

    def send(method, params=None):
        mid[0] += 1
        ws.send(json.dumps({"id": mid[0], "method": method, "params": params or {}}))
        while True:
            msg = json.loads(ws.recv())
            if msg.get("id") == mid[0]:
                return msg

    def js(expr):
        r = send("Runtime.evaluate", {"expression": expr, "returnByValue": True})
        return r.get("result", {}).get("result", {}).get("value")

    send("Runtime.enable")
    time.sleep(3)  # let the scene build

    def real_click(x, y):
        for typ in ("mousePressed", "mouseReleased"):
            send("Input.dispatchMouseEvent", {
                "type": typ, "x": x, "y": y,
                "button": "left", "buttons": 1, "clickCount": 1,
            })
            time.sleep(0.05)
        time.sleep(0.4)

    print("=== REAL INPUT TEST (CDP) ===\n")

    # --- 1. jump list button ---
    rect = js("(()=>{const b=document.querySelector('.jump-list button');"
              "const r=b.getBoundingClientRect();"
              "return JSON.stringify([r.left+r.width/2, r.top+r.height/2])})()")
    x, y = json.loads(rect)
    before = js("document.querySelector('.info-card').className")
    real_click(x, y)
    after = js("document.querySelector('.info-card').className")
    print(f"jump 太阳 @({x:.0f},{y:.0f})")
    print(f"  info-card before: {before}")
    print(f"  info-card after:  {after}")
    print(f"  => {'BUG: focus cancelled' if 'hidden' in after else 'OK'}\n")

    # --- 2. orbit toggle ---
    rect = js("(()=>{const b=document.querySelector('.toggle input');"
              "const r=b.getBoundingClientRect();"
              "return JSON.stringify([r.left+r.width/2, r.top+r.height/2])})()")
    x, y = json.loads(rect)
    before = js("document.querySelector('.toggle input').checked")
    real_click(x, y)
    after = js("document.querySelector('.toggle input').checked")
    print(f"orbit toggle @({x:.0f},{y:.0f})")
    print(f"  checked: {before} -> {after}")
    print(f"  => {'OK' if before != after else 'BUG: no change'}\n")

    # --- 3. tour button ---
    rect = js("(()=>{const b=document.querySelector('.primary-btn');"
              "const r=b.getBoundingClientRect();"
              "return JSON.stringify([r.left+r.width/2, r.top+r.height/2])})()")
    x, y = json.loads(rect)
    before = js("document.querySelector('.primary-btn').textContent")
    real_click(x, y)
    after = js("document.querySelector('.primary-btn').textContent")
    print(f"tour btn @({x:.0f},{y:.0f})")
    print(f"  text: {before} -> {after}")
    print(f"  => {'OK' if before != after else 'BUG: no change'}\n")

    # --- 4. console errors ---
    errs = js("window.__errs ? JSON.stringify(window.__errs) : 'none'")
    print(f"captured errors: {errs}")

finally:
    chrome.terminate()
