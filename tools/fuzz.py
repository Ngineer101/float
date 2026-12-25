#!/usr/bin/env python3
"""Serves broken answers to Float and reports those that crash it or keep it busy forever.

usage: tools/fuzz.py <the float program> <a folder with files of all kinds> [seconds] [seed]
Every case has a number, from which it can be made again: tools/fuzz.py <float> <folder> 0 <seed>:<number>
"""
import gzip, http.server, os, random, subprocess, sys, tempfile, threading, time, zlib

FLOAT, DIR = os.path.abspath(sys.argv[1]), sys.argv[2]
SECS = float(sys.argv[3]) if len(sys.argv) > 3 else 60
SEED, _, ONLY = (sys.argv[4] if len(sys.argv) > 4 else "1").partition(":")
KINDS = {".html": "text/html", ".svg": "image/svg+xml", ".css": "text/css", ".js": "text/javascript", ".png": "image/png", ".jpg": "image/jpeg",
         ".gif": "image/gif", ".webp": "image/webp", ".ico": "image/x-icon", ".bmp": "image/bmp", ".ttf": "font/ttf", ".otf": "font/otf", ".woff": "font/woff",
         ".woff2": "font/woff2", ".wasm": "application/wasm", ".xhtml": "application/xhtml+xml"}
FILES = {}
for d, _, fs in os.walk(DIR):
    for f in sorted(fs):
        k = os.path.splitext(f)[1]
        if k in KINDS and 0 < os.path.getsize(f"{d}/{f}") < 60000:
            FILES.setdefault(k, []).append(f"{d}/{f}")
for l in FILES.values():
    l.sort()
ODD = [0, 1, 127, 128, 255, 0x7F, 0xFF]
WORDS = [b"<", b">", b"\"", b"/*", b"{", b"}", b"(", b"-", b"99999999999", b"-1", b"NaN", b"\0", b"\r\n", b"%", b"<svg>", b"<table>", b"<template>", b"1e999", b"calc(", b"\xff\xff\xff\xff"]


BITS = ["", "0", "-1", "1", "99", "9223372036854775807", "18446744073709551616", "1e400", "\xe9", "\xff\xfe", "\u0080", "=", ";", ",", ":", "::", "\"", "\\", "*", "/", "Nov", "é".encode().decode("latin1"),
        "max-age=", "Expires=", "Domain=", ".com", "github.io", "Path=/", "SameSite=None", "Secure", "includeSubDomains", "bytes", "charset=", "filename*=utf-8''", "%", "default-src", "'self'", "url", "http://", "https://[", "file:///etc/passwd", "a" * 5000]
NAMES = ["Set-Cookie", "Expires", "Date", "Age", "Last-Modified", "Cache-Control", "Strict-Transport-Security", "Content-Security-Policy", "Content-Security-Policy-Report-Only", "Referrer-Policy", "Vary", "ETag",
         "Content-Disposition", "Content-Range", "Content-Type", "X-Frame-Options", "X-Content-Type-Options", "Access-Control-Allow-Origin", "Access-Control-Expose-Headers", "WWW-Authenticate", "Refresh", "Link", "Cross-Origin-Resource-Policy", "Reporting-Endpoints", "\xe9", ""]


def nonsense(r):
    """A header nobody should send."""
    n = r.choice(NAMES)
    if n in ("Set-Cookie", "Expires", "Last-Modified", "Date") and r.random() < 0.6:
        when = " ".join(r.choice(["9", "Nov", "Wed,", "2030", "GMT", *BITS[:11]]) for _ in range(4)) + " " + ":".join(r.choice(BITS[:9]) for _ in range(r.randrange(5)))
        return n + ": " + ("a=b; Expires=" if n == "Set-Cookie" else "") + when
    return n + ": " + r.choice(["", " "]).join(r.choice(BITS) for _ in range(r.randrange(1, 8)))


def spoil(r, b):
    b = bytearray(b)
    for _ in range(r.choice([0, 1, 1, 2, 4, 16, 64])):
        if not b:
            break
        at = r.randrange(len(b))
        # What comes first says how large everything is, so it gets more than its share.
        if r.random() < 0.4:
            at = r.randrange(min(len(b), 200))
        what = r.randrange(7)
        if what == 0:
            b[at] ^= 1 << r.randrange(8)
        elif what == 1:
            b[at] = r.choice(ODD)
        elif what == 2:
            del b[at:at + r.choice([1, 4, 50])]
        elif what == 3:
            b[at:at] = r.choice(WORDS) * r.choice([1, 1, 3, 200])
        elif what == 4:
            n = r.randrange(1, 100)
            b[at:at] = b[at:at + n] * r.choice([1, 5, 50])
        elif what == 5:
            b[at:at + 4] = r.choice([b"\0\0\0\0", b"\xff\xff\xff\xff", b"\x7f\xff\xff\xff", b"\0\0\0\1"])
        elif r.random() < 0.3:
            del b[at:]
    return bytes(b)


def answer(case, path):
    """What the server sends in a case, all of it."""
    r = random.Random(f"{SEED}:{case}:{path}")
    if path == "/":
        pick = lambda *ks: "".join(f"/{r.choice(ks)[1:]}/{r.randrange(1000)}")
        body = open(r.choice(FILES.get(".html", FILES[".svg"])), "rb").read()
        body = spoil(r, body) + "".join(
            ["</script></style></title></textarea><p>x", *(f"<img src='{pick(*[k for k in FILES if KINDS[k].startswith('image/')])}'>" for _ in range(4)),
             f"<link rel=stylesheet href='{pick('.css')}'><script src='{pick('.js')}'></script>" if ".css" in FILES and ".js" in FILES else "",
             *(f"<style>@font-face {{ font-family: f{i}; src: url({pick(*[k for k in FILES if KINDS[k].startswith('font/')])}) }} p {{ font: 20px f{i} }}</style><p>Fuzz" for i in range(2) if any(KINDS[k].startswith("font/") for k in FILES))]).encode()
        kind = "text/html"
    else:
        k = "." + path.split("/")[1]
        l = FILES.get(k) or ["/dev/null"]
        body, kind = spoil(r, open(r.choice(l), "rb").read()), KINDS.get(k, "text/plain")
    head = [f"HTTP/1.1 {r.choice([200] * 12 + [203, 206, 404, 500, 999])} OK", f"Content-Type: {kind}"]
    head += [nonsense(r) for _ in range(r.choice([0, 0, 1, 3, 8]))]
    pack = r.randrange(6)
    if pack == 0:
        body = spoil(r, gzip.compress(body)); head.append("Content-Encoding: gzip")
    if pack == 1:
        body = spoil(r, zlib.compress(body)); head.append("Content-Encoding: deflate")
    if pack == 2:
        body = spoil(r, body); head.append(r.choice(["Content-Encoding: br", "Content-Encoding: zstd"]))
    if r.random() < 0.2:
        out, i = b"", 0
        while i < len(body):
            n = r.randrange(1, 5000)
            out += b"%x\r\n" % len(body[i:i + n]) + body[i:i + n] + b"\r\n"
            i += n
        body = out + b"0\r\n\r\n"; head.append("Transfer-Encoding: chunked")
        if r.random() < 0.3:
            body = spoil(r, body)
    elif r.random() < 0.9:
        head.append(f"Content-Length: {len(body) + r.choice([0] * 20 + [-1, 1, 10 ** 18, -5])}")
    text = "\r\n".join(head + ["Connection: close", "Set-Cookie: a=b; Path=/; Max-Age=10", "Cache-Control: max-age=5"]).encode("latin1", "replace") + b"\r\n\r\n"
    return (spoil(r, text) if r.random() < 0.1 else text) + body


class Server(http.server.ThreadingHTTPServer):
    daemon_threads = True

    def handle_error(self, *a):
        pass


def serve(case):
    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            self.wfile.write(answer(case[0], self.path))
            self.close_connection = True

        do_POST = do_HEAD = do_OPTIONS = do_GET

        def log_message(self, *a):
            pass

    s = Server(("127.0.0.1", 0), H)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    return s.server_address[1]


def told(text):
    """What a crash says of itself, without what the page's scripts have said before."""
    at = max(text.rfind("blood crash"), text.rfind("blood trap"), text.rfind("blood failure"))
    return text[at if at >= 0 else -400:][:LONG]


LONG = 6000 if ONLY else 200
stop, lock, seen = time.time() + SECS, threading.Lock(), {"next": 0, "bad": 0, "slow": 0}


def work():
    case = [0]
    port = serve(case)
    out = tempfile.mktemp(prefix="fuzz", suffix=".png")
    while time.time() < stop or ONLY:
        with lock:
            case[0] = int(ONLY) if ONLY else seen["next"]
            seen["next"] += 1
        t = time.time()
        try:
            r = subprocess.run([FLOAT, "--png", out, f"http://127.0.0.1:{port}/"], capture_output=True, timeout=40)
            why = "" if r.returncode == 0 else f"ends with {r.returncode}: " + told(r.stderr.decode(errors="replace"))
        except subprocess.TimeoutExpired:
            why = "never ends"
        if why:
            with lock:
                seen["bad"] += 1
                print(f"{SEED}:{case[0]} {why}", flush=True)
        elif time.time() - t > 15:
            with lock:
                seen["slow"] += 1
                print(f"{SEED}:{case[0]} takes {time.time() - t:.0f} s", flush=True)
        if ONLY:
            break
    if os.path.exists(out):
        os.unlink(out)


ts = [threading.Thread(target=work) for _ in range(1 if ONLY else 4)]
[t.start() for t in ts]
[t.join() for t in ts]
print(f"{seen['next']} cases, {seen['bad']} bad, {seen['slow']} slow")
sys.exit(seen["bad"] > 0)
