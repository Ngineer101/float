#!/usr/bin/env python3
"""Builds the newest lists into Float: native/lists.dat and native/lists.h.

usage: tools/takelists.py <lists.dat, as the workflow `lists` has published it>

The dangerous sites are left out, since such a list is only of use while it is fresh."""
import os, struct, sys

b = open(sys.argv[1], "rb").read()
assert b[:8] == b"FLOATLST"
_, made, count = struct.unpack(">IQI", b[8:24])
parts, at = [], 24
for _ in range(count):
    name, size = b[at:at + 8], struct.unpack(">I", b[at + 8:at + 12])[0]
    if name.rstrip(b"\0") != b"danger":
        parts.append(b[at:at + 12 + size])
    at += 12 + size
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "native")
open(f"{here}/lists.dat", "wb").write(b[:20] + struct.pack(">I", len(parts)) + b"".join(parts))
open(f"{here}/lists.h", "w").write(f"/* Written by tools/takelists.py. */\n#define LISTS_MADE {made}\n")
print(made, len(parts))
