#!/usr/bin/env python3
"""Turns the Encoding standard's tables, as web-platform-tests carries them, into charset/tables.blood.

Usage: tools/charsets.py <web-platform-tests folder>/encoding
"""
import json, re, sys

W = sys.argv[1] + "/"
HOLE = "\ufffd"

def array(path):
    t = open(W + path, encoding="utf-8").read()
    return json.loads(t[t.index("= ") + 2 if "=[" not in t else t.index("=[") + 1:].strip().rstrip(";"))

def text(cells):
    return "".join(HOLE if c is None else chr(c) for c in cells).rstrip(HOLE)

def quoted(s):
    assert '"##' not in s and "\r" not in s
    return 'r##"' + s + '"##'

table = open(W + "resources/encodings.js", encoding="utf-8").read()
groups = json.loads(table[table.index("["):table.rindex("]") + 1])
names, labels = [], []
for g in groups:
    for e in g["encodings"]:
        names.append(e["name"])
        for l in e["labels"]:
            labels.append(f"{l} {e['name']}")

singles = open(W + "resources/single-byte-decoder.js", encoding="utf-8").read()
single = {}
for m in re.finditer(r'"([\w-]+)":\s*\[([^\]]*)\]', singles):
    single[m[1]] = [None if x.strip() == "null" else int(x) for x in m[2].split(",") if x.strip()]

gbk = []
for lead in range(0x81, 0xff):
    for trail in [*range(0x40, 0x7f), *range(0x80, 0xff)]:
        try: c = bytes([lead, trail]).decode("gb18030")
        except UnicodeDecodeError: c = HOLE
        gbk.append(c if len(c) == 1 else HOLE)
def at(b): return (b[0] - 0x81) * 190 + b[1] - (0x40 if b[1] < 0x7f else 0x41)
# What the standard changed with GB 18030-2022, and the one character older libraries leave private.
for code, c in {**{0xa6d9 + i: v for i, v in enumerate([0xfe10, 0xfe12, 0xfe11, 0xfe13, 0xfe14, 0xfe15, 0xfe16])}, 0xa6ec: 0xfe17, 0xa6ed: 0xfe18, 0xa6f3: 0xfe19, 0xa8bc: 0x1e3f, 0xfe59: 0x9fb4, 0xfe61: 0x9fb5, 0xfe66: 0x9fb6, 0xfe67: 0x9fb7, 0xfe6d: 0x9fb8, 0xfe7e: 0x9fb9, 0xfe90: 0x9fba, 0xfea0: 0x9fbb}.items():
    gbk[at(divmod(code, 256))] = chr(c)
gbk[at((0xa3, 0xa0))] = "\u3000"

r = open(W + "legacy-mb-schinese/gb18030/resources/ranges.js", encoding="utf-8").read()
ranges = [(int(m[1]), int(re.sub(r"[^0-9A-Fa-f]", "", m[2]), 16)) for m in re.finditer(r'\[(\d+), ("[^"]+")\]', r)]

out = ["/// Made by tools/charsets.py from the Encoding standard's tables. Don't edit.", "namespace float.charset", ""]
out.append("/// Every label with the name of the encoding it stands for.")
out.append("priv const LABELS: str = " + quoted("\n".join(labels)))
out.append("")
out.append("/// The upper half of each encoding that has one byte per character.")
out.append("priv const SINGLE: [(str, str); %d] = [" % len(single))
for k, v in single.items(): out.append(f'    ("{k}", {quoted(text(v) if None not in v[-1:] else "".join(HOLE if c is None else chr(c) for c in v))}),')
out.append("]")
for name, cells in (("JIS0208", text(array("legacy-mb-japanese/euc-jp/jis0208_index.js"))), ("JIS0212", text(array("legacy-mb-japanese/euc-jp/jis0212_index.js"))), ("EUC_KR", text(array("legacy-mb-korean/euc-kr/euckr_index.js"))), ("BIG5", text(array("legacy-mb-tchinese/big5/big5_index.js"))), ("GBK", "".join(gbk))):
    out += ["", f"priv const {name}: str = " + quoted(cells)]
out += ["", "/// Where runs of four-byte GB 18030 characters start: the pointer and the character.", "priv const GB_RUNS: [(u32, u32); %d] = [%s]" % (len(ranges), ", ".join(f"({a}, {b})" for a, b in ranges)), ""]
open("charset/tables.blood", "w", encoding="utf-8").write("\n".join(out))
print(len(names), "encodings,", len(labels), "labels,", len(single), "single-byte,", len(ranges), "runs")
