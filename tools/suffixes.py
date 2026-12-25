#!/usr/bin/env python3
"""Makes net/suffixes.blood from the list of endings under which anyone can have a name.

usage: tools/suffixes.py <public_suffix_list.dat>
The list comes from https://publicsuffix.org/list/public_suffix_list.dat, and changes nearly every day.
"""
import re, sys

text = open(sys.argv[1], encoding="utf-8").read()
version = re.search(r"VERSION: (\S+)", text).group(1)
rules = set()
for line in text.split("\n"):
    rule = line.split()[0] if line.split() else ""
    if not rule or rule.startswith("//"):
        continue
    mark = "!" if rule[0] == "!" else ""
    parts = rule[len(mark):].lower().split(".")
    rules.add(mark + ".".join(p if p.isascii() else "xn--" + p.encode("punycode").decode() for p in parts))
if len(rules) < 9000 or not {"com", "co.uk", "*.ck", "!www.ck", "github.io", "xn--p1ai"} <= rules:
    sys.exit("this is not the whole list")
for r in rules:
    if not re.fullmatch(r"!?(\*\.)?[a-z0-9.-]+", r):
        sys.exit(f"what is {r!r}?")
with open("net/suffixes.blood", "w") as f:
    f.write('/// Endings under which anyone can have a name, sorted: made by tools/suffixes.py from the Public Suffix\n'
            f'/// List (https://publicsuffix.org) of {version}. This file is subject to the terms of the Mozilla\n'
            '/// Public License, v. 2.0, which is at https://mozilla.org/MPL/2.0/.\n'
            'namespace float.net\n\nconst SUFFIXES: str = "' + "".join("\\n" + r for r in sorted(rules)) + '\\n"\n')
print(len(rules), "rules of", version)
