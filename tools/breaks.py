"""Makes text/breaks_table.blood: where lines may break.

usage: python3 tools/breaks.py <the npm package @unicode/unicode-16.0.0, unpacked> <pairs>

`pairs` has a line for each of the characters 33 to 126, with a 1 for each of them that a line may start with after it.
Browsers agree on these, and they don't follow Unicode.
"""
import os, re, sys, unicodedata

CODES = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
CLASSES = {
    "Hebrew_Letter": "H", "Numeric": "N", "Ideographic": "I", "Conditional_Japanese_Starter": "j", "Nonstarter": "J",
    "Open_Punctuation": "O", "Close_Punctuation": "C", "Close_Parenthesis": "c", "Quotation": "Q", "Exclamation": "X",
    "Infix_Numeric": "S", "Break_Symbols": "s", "Prefix_Numeric": "P", "Postfix_Numeric": "p", "Break_After": "B",
    "Break_Before": "b", "Break_Both": "2", "Hyphen": "h", "Glue": "G", "Word_Joiner": "W", "ZWSpace": "Z", "ZWJ": "z",
    "Combining_Mark": "M", "E_Base": "E", "E_Modifier": "e", "Regional_Indicator": "R", "JL": "L", "JV": "V", "JT": "T",
    "H2": "3", "H3": "4", "Inseparable": "n", "Contingent_Break": "k", "Aksara": "K", "Aksara_Prebase": "a",
    "Aksara_Start": "t", "Virama_Final": "v", "Virama": "w", "Space": " ",
}

def b36(n):
    s = ""
    while True:
        s = "0123456789abcdefghijklmnopqrstuvwxyz"[n % 36] + s
        n //= 36
        if n == 0: return s

def ranges(path):
    text = re.search(r"decodeRanges\('([^']*)'\)", open(path).read())[1]
    out, i = [], 0
    while i < len(text):
        x = CODES.index(text[i]); i += 1
        more, x = (0, x) if x < 32 else (1, x & 15) if x < 48 else (2, x & 7) if x < 56 else (3, x & 7)
        for _ in range(more): x = x << 6 | CODES.index(text[i]); i += 1
        out.append(x)
    end, got = -1, []
    for k in range(1, len(out), 2):
        begin = end + 1 + out[k - 1]
        end = begin + 1 + out[k]
        got.append((begin, end))
    return got

says = ["A"] * 0x110000
for name, letter in CLASSES.items():
    for a, z in ranges(os.path.join(sys.argv[1], "Line_Break", name, "ranges.mjs")):
        for c in range(a, z): says[c] = letter
for a, z in ranges(os.path.join(sys.argv[1], "Line_Break", "Complex_Context", "ranges.mjs")):
    for c in range(a, z): says[c] = "M" if unicodedata.category(chr(c)) in ("Mn", "Mc") else "Y"
for c in range(0x110000):
    wide = unicodedata.east_asian_width(chr(c)) in "FWH"
    if says[c] == "O" and wide: says[c] = "o"
    if says[c] == "c" and wide: says[c] = "q"
    if says[c] == "Q": says[c] = {"Pi": "i", "Pf": "f"}.get(unicodedata.category(chr(c)), "Q")
says[0x25cc] = "D"

table, i = [], 0
while i < 0x110000:
    k = i
    while k < 0x110000 and says[k] == says[i]: k += 1
    table.append(b36(k - i) + ("." if says[i] == "A" else "_" if says[i] == " " else "%" + says[i]))
    i = k
rows = [l.split(" ")[1].strip() for l in open(sys.argv[2])]
kinds = sorted(set(rows))
wide, i = [], 0
while i < 0x110000:
    k = i
    w = unicodedata.east_asian_width(chr(i)) in "FWH"
    while k < 0x110000 and (unicodedata.east_asian_width(chr(k)) in "FWH") == w: k += 1
    wide.append(b36(k - i))
    i = k
# Where the characters of a kind begin and end, each counted from the one before.
def edges(name):
    out, last = [], 0
    for a, z in ranges(os.path.join(sys.argv[1], "Binary_Property", name, "ranges.mjs")):
        out += [b36(a - last), b36(z - a)]
        last = z
    return " ".join(out)

with open("text/breaks_table.blood", "w") as f:
    f.write("/// Where lines may break: made by tools/breaks.py.\nnamespace float.text\n\n")
    f.write("/// Runs of characters with the same class: how many in base 36, then `.` for letters, `_` for spaces, or `%` and a letter.\n")
    f.write('const BREAKS: str = "' + "".join(table) + '"\n\n')
    f.write("/// How many characters are narrow, then how many are wide, and so on.\n")
    f.write('const WIDE: str = "' + " ".join(wide) + '"\n\n')
    f.write("/// For the characters 33 to 126, which of the rows below tells what may start a line after it.\n")
    f.write('const PAIRS: str = "' + "".join(str(kinds.index(r)) for r in rows) + '"\n')
    f.write("const ROWS: [str; %d] = [%s]\n" % (len(kinds), ", ".join('"%s"' % k for k in kinds)))
    f.write("\n/// Where the characters begin and end that are emoji by themselves, and those that may be.\n")
    f.write('const SMILES: str = "%s"\n' % edges("Emoji_Presentation"))
    f.write('const EMOJI: str = "%s"\n' % edges("Emoji"))
