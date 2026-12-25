#!/usr/bin/env python3
"""Signs for the programs of a version.

usage: tools/signrelease.py <version> <release.pem> <out> float-<kind> …"""
import hashlib, os, subprocess, sys, tempfile

version, key, out, *files = sys.argv[1:]
text = f"float {int(version)}\n"
for f in files:
    data = open(f, "rb").read()
    text += f"{os.path.basename(f).removeprefix('float-')} {hashlib.sha256(data).hexdigest()} {len(data)}\n"
with tempfile.TemporaryDirectory() as d:
    open(f"{d}/text", "w").write(text)
    subprocess.run(["openssl", "pkeyutl", "-sign", "-rawin", "-inkey", key, "-in", f"{d}/text", "-out", f"{d}/sig"], check=True)
    sig = open(f"{d}/sig", "rb").read()
assert len(sig) == 64
open(out, "wb").write(sig + text.encode())
print(text, end="")
