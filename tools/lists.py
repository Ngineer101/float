#!/usr/bin/env python3
"""Packs what Float knows beforehand about sites into one file: which insist on HTTPS, which are known
to be dangerous, which logs certificates must be in, and which authorities that is asked of.

usage: tools/lists.py <folder with the sources> <out> [made, in seconds since 1970]

Sources, all optional with --some:
  hsts.json     Chromium's transport_security_state_static.json
  logs.json     Google's log_list.json, version 3
  roots.pem     the authorities Mozilla trusts
  danger-*.txt  hosts, one a line, as in a hosts file or alone
  popular.csv   the most visited sites, which no such list may block by mistake
"""
import base64, datetime, hashlib, json, os, re, struct, sys, time

SOME = "--some" in sys.argv
args = [a for a in sys.argv[1:] if not a.startswith("--")]
DIR, OUT = args[:2]
MADE = int(args[2]) if len(args) > 2 else int(time.time())


def read(name):
    path = os.path.join(DIR, name)
    if not os.path.exists(path):
        if SOME:
            return ""
        sys.exit(f"{name} is missing")
    return open(path, encoding="utf-8", errors="replace").read()


def ascii_host(h):
    h = h.strip().rstrip(".").lower()
    try:
        h = h.encode("ascii").decode()
    except UnicodeError:
        try:
            h = h.encode("idna").decode()
        except UnicodeError:
            return None
    return h if re.fullmatch(r"[a-z0-9_-]+(\.[a-z0-9_-]+)+", h) and not re.fullmatch(r"[0-9.]+", h) else None


def short(h):
    return hashlib.sha256(h.encode()).digest()[:8]


def pack(hosts):
    return b"".join(sorted({short(h) for h in hosts}))


alone, below = set(), set()
text = "\n".join(l for l in read("hsts.json").splitlines() if not l.lstrip().startswith("//"))
for e in json.loads(text)["entries"] if text else []:
    if e.get("mode") == "force-https":
        # Names such as `dev` stand for all that ends with them.
        n = e["name"].lower()
        (below if e.get("include_subdomains") else alone).add(n)

logs, houses = b"", {}
text = read("logs.json")
for op in json.loads(text)["operators"] if text else []:
    for l in op.get("logs", []) + op.get("tiled_logs", []):
        state, about = next(iter(l.get("state", {"none": {}}).items()))
        if state not in ("qualified", "usable", "readonly", "retired"):
            continue
        end = 0
        if state == "retired":
            end = int(datetime.datetime.fromisoformat(about["timestamp"].replace("Z", "+00:00")).timestamp() * 1000)
        key = base64.b64decode(l["key"])
        assert hashlib.sha256(key).digest() == base64.b64decode(l["log_id"]), "a log's key isn't its own"
        house = houses.setdefault(op["name"], len(houses))
        logs += hashlib.sha256(key).digest() + struct.pack(">BQH", house, end, len(key)) + key

roots = b"".join(sorted({hashlib.sha256(base64.b64decode(b)).digest() for b in re.findall(r"-----BEGIN CERTIFICATE-----(.*?)-----END", read("roots.pem"), re.S)}))

known = {ascii_host(l.split(",")[-1]) for l in read("popular.csv").splitlines()[:20000]}
known |= {f"www.{h}" for h in known if h}
danger = set()
for f in sorted(os.listdir(DIR)):
    if re.fullmatch(r"danger-.*\.txt", f):
        n = len(danger)
        for l in read(f).splitlines():
            l = l.split("#")[0].split()
            h = ascii_host(l[-1]) if l else None
            if h and h not in known and h != "localhost":
                danger.add(h)
        if not SOME and len(danger) == n:
            sys.exit(f"{f} holds nothing")

counts = {"hsts": len(alone) + len(below), "logs": len(houses), "roots": len(roots) // 32, "danger": len(danger)}
print(counts, file=sys.stderr)
if not SOME:
    # A source that has gone wrong must not take away what protects people.
    for k, least in {"hsts": 50000, "logs": 4, "roots": 80, "danger": 5000}.items():
        if counts[k] < least:
            sys.exit(f"there is too little in {k}")

out = b"FLOATLST" + struct.pack(">IQI", 1, MADE, 5)
for name, data in (("hsts", pack(alone)), ("hsts+", pack(below)), ("danger", pack(danger)), ("logs", logs), ("roots", roots)):
    out += name.encode().ljust(8, b"\0") + struct.pack(">I", len(data)) + data
open(OUT, "wb").write(out)
