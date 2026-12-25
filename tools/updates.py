#!/usr/bin/env python3
"""Acts out good and bad updates, with keys made for the occasion.

usage: tools/updates.py [folder to keep the two builds in]

Builds Float twice, as versions 1 and 2, in a copy of the repository."""
import fcntl, hashlib, http.server, os, platform, shutil, ssl, struct, subprocess, sys, tempfile, threading, time

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
T = tempfile.TemporaryDirectory()
D = T.name
KEEP = sys.argv[1] if len(sys.argv) > 1 else D
KIND = ("macos" if sys.platform == "darwin" else "linux") + ("-arm64" if platform.machine() in ("arm64", "aarch64") else "-x86_64")


def run(*a, **k):
    return subprocess.run(a, check=True, capture_output=True, **k).stdout


def key(name):
    if not os.path.exists(f"{KEEP}/{name}.pem"):
        run("openssl", "genpkey", "-algorithm", "ed25519", "-out", f"{KEEP}/{name}.pem")
    return run("openssl", "pkey", "-in", f"{KEEP}/{name}.pem", "-pubout", "-outform", "DER")[-32:].hex()


def sign(name, data):
    open(f"{D}/text", "wb").write(data)
    return run("openssl", "pkeyutl", "-sign", "-rawin", "-inkey", f"{KEEP}/{name}.pem", "-in", f"{D}/text") + data


os.makedirs(KEEP, exist_ok=True)
LISTS, RELEASE, _ = key("lists"), key("release"), key("other")
if not os.path.exists(f"{KEEP}/v2"):
    shutil.copytree(HERE, f"{D}/src", ignore=shutil.ignore_patterns(".git"), symlinks=True)
    for v in (1, 2):
        path = f"{D}/src/net/keys.blood"
        text = open(f"{HERE}/net/keys.blood").read().split("pub const LISTS_KEY")[0]
        open(path, "w").write(text + f'pub const LISTS_KEY: str = "{LISTS}"\npub const RELEASE_KEY: str = "{RELEASE}"\npub const VERSION: u64 = {v}\n')
        run("blood", "build", "-o", f"{KEEP}/v{v}", cwd=f"{D}/src")
V1, V2 = open(f"{KEEP}/v1", "rb").read(), open(f"{KEEP}/v2", "rb").read()

run("openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", f"{D}/s.key", "-out", f"{D}/s.crt", "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost")
FILES, ASKED = {}, []


class Serve(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ASKED.append(self.path)
        if self.path.startswith("/r/"):
            self.send_response(302)
            self.send_header("Location", self.path[2:])
            self.end_headers()
            return
        b = FILES.get(self.path)
        self.send_response(200 if b is not None else 404)
        self.send_header("Content-Length", str(len(b or b"")))
        self.end_headers()
        self.wfile.write(b or b"")

    def log_message(self, *a):
        pass


s = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Serve)
c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
c.load_cert_chain(f"{D}/s.crt", f"{D}/s.key")
s.socket = c.wrap_socket(s.socket, server_side=True)
threading.Thread(target=s.serve_forever, daemon=True).start()
ENV = {**{k: v for k, v in os.environ.items() if k not in ("DISPLAY", "WAYLAND_DISPLAY", "HTTPS_PROXY", "https_proxy", "FLOAT_LISTS")},
       "SSL_CERT_FILE": f"{D}/s.crt", "no_proxy": "*", "HOME": f"{D}/user", "XDG_DATA_HOME": f"{D}/data", "FLOAT_UPDATES": f"https://localhost:{s.server_port}/r", "FLOAT_WINDOW": "off"}
os.mkdir(f"{D}/user")
NEW = f"{D}/data/float/new"
bad = 0


def manifest(version, data, kind=KIND):
    return f"float {version}\nother-kind {'00' * 32} 5\n{kind} {hashlib.sha256(data).hexdigest()} {len(data)}\n".encode()


def packed(made):
    return b"FLOATLST" + struct.pack(">IQI", 1, made, 0)


def said(exe):
    r = subprocess.run([exe, "--version"], capture_output=True, text=True)
    return r.stdout.strip()


def fresh():
    shutil.rmtree(f"{D}/data", ignore_errors=True)
    os.makedirs(NEW)
    shutil.rmtree(f"{D}/bin", ignore_errors=True)
    os.mkdir(f"{D}/bin")
    shutil.copy(f"{KEEP}/v1", f"{D}/bin/float")


def fetch():
    if os.path.exists(f"{NEW}/looked"):
        os.remove(f"{NEW}/looked")
    r = subprocess.run([f"{D}/bin/float", "--update-process", NEW], env=ENV, capture_output=True, text=True, timeout=60)
    return r.stderr


def start():
    # It may open no window, so it stops once it has seen to its updates.
    return subprocess.run([f"{D}/bin/float", "about:blank"], env=ENV, capture_output=True, text=True, timeout=60).stderr


def report(name, fine, more=""):
    global bad
    bad += not fine
    print("ok     " if fine else "WRONG  ", name, more, flush=True)


def update(name, want, signed, data=V2, between=None):
    """Serves an update, has it fetched, and starts Float. `want` is the version it should have become."""
    fresh()
    FILES.clear()
    FILES.update({"/latest/download/float.signed": signed, f"/latest/download/float-{KIND}": data})
    err = fetch()
    if between:
        between()
    err += start()
    got = said(f"{D}/bin/float")
    left = [f for f in os.listdir(f"{D}/bin") if f != "float"]
    report(name, got == f"float {want}" and not left, f"({got}{', left ' + str(left) if left else ''}{'; ' + err.strip() if got != f'float {want}' else ''})")


good = sign("release", manifest(2, V2))
update("a new version", 2, good)
report("  it went on as the new one", "no tab" not in start() and said(f"{D}/bin/float") == "float 2")
update("a version signed with the key for lists", 1, sign("lists", manifest(2, V2)))
update("a version signed by a stranger", 1, sign("other", manifest(2, V2)))
update("a version nobody has signed", 1, bytes(64) + manifest(2, V2))
update("a signature that was cut off", 1, good[:40])
update("a program that was changed", 1, good, V2[:-1] + bytes([V2[-1] ^ 1]))
update("a program that isn't all there", 1, good, V2[:-10])
update("the same version again", 1, sign("release", manifest(1, V2)))
update("an older version", 1, sign("release", manifest(0, V2)))
update("a version for another machine", 1, sign("release", manifest(2, V2, "plan9-mips")))
broken = b"#!/bin/sh\nexit 1\n"
update("a program that doesn't run", 1, sign("release", manifest(3, broken)), broken)
update("a program that isn't what it says", 1, sign("release", manifest(3, V2)))


def swap():
    open(f"{NEW}/float", "wb").write(V2[:-1] + bytes([V2[-1] ^ 1]))


update("a program changed after it was fetched", 1, good, between=swap)
update("a word forged after it was fetched", 1, good, between=lambda: open(f"{NEW}/float.signed", "wb").write(bytes(64) + good[64:]))
hold = []


def other_window():
    f = open(f"{D}/bin/float", "rb")
    fcntl.flock(f, fcntl.LOCK_SH)
    hold.append(f)


update("a new version while a window is open", 1, good, between=other_window)
hold.pop().close()
start()
report("  and once it is closed", said(f"{D}/bin/float") == "float 2")

# An older word doesn't take the place of a newer one.
fresh()
os.makedirs(NEW, exist_ok=True)
v3 = sign("release", manifest(3, V2))
FILES.update({"/latest/download/float.signed": v3, f"/latest/download/float-{KIND}": V2})
fetch()
FILES["/latest/download/float.signed"] = good
fetch()
report("an older word after a newer one", open(f"{NEW}/float.signed", "rb").read() == v3)

now = int(time.time())
for name, file, want in (
    ("new lists", sign("lists", packed(now)), True),
    ("lists signed with the key for versions", sign("release", packed(now)), False),
    ("lists nobody has signed", bytes(64) + packed(now), False),
    ("lists older than those built in", sign("lists", packed(1000)), False),
    ("something else, signed", sign("lists", b"hello"), False),
):
    fresh()
    FILES.clear()
    FILES["/download/lists/lists.signed"] = file
    fetch()
    report(name, os.path.exists(f"{NEW}/lists.signed") == want)
newest = sign("lists", packed(now + 5))
FILES["/download/lists/lists.signed"] = newest
fetch()
FILES["/download/lists/lists.signed"] = sign("lists", packed(now))
fetch()
report("older lists after newer ones", open(f"{NEW}/lists.signed", "rb").read() == newest)

n = len(ASKED)
subprocess.run([f"{D}/bin/float", "--update-process", NEW], env=ENV, timeout=60)
report("asking again right away", len(ASKED) == n)
os.remove(f"{NEW}/looked")
subprocess.run([f"{D}/bin/float", "--update-process", NEW], env={**ENV, "FLOAT_UPDATES": "off"}, timeout=60)
subprocess.run([f"{D}/bin/float", "--update-process", NEW], env={**ENV, "FLOAT_UPDATES": f"http://localhost:{s.server_port}"}, timeout=60)
report("asking when told not to, or without protection", len(ASKED) == n)
print("all as it should be" if not bad else f"{bad} wrong")
sys.exit(bool(bad))
