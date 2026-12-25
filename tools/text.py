"""Makes text/tables.blood: python3 tools/text.py <unpacked `idna` wheel> > text/tables.blood"""
import sys, unicodedata as u
sys.path.insert(0, sys.argv[1])
from idna import uts46data as d, idnadata as j

def b36(n):
    s = ''
    while True:
        s = '0123456789abcdefghijklmnopqrstuvwxyz'[n % 36] + s
        n //= 36
        if not n: return s

def runs(f):
    out, last, n = [], f(0), 0
    for c in range(0x110000):
        v = f(c)
        if v != last: out.append(b36(n) + last); last, n = v, 0
        n += 1
    return ' '.join(out + [b36(n) + last])

parts, at = [], 0
for c in range(0x110000):
    x = u.decomposition(chr(c)).split()
    if not x or 0xac00 <= c < 0xd7a4: continue
    mark = '.'
    if x[0][0] == '<': x, mark = x[1:], '~'
    elif len(x) == 1 or u.normalize('NFC', chr(c)) != chr(c): mark = '!'
    parts.append(b36(c - at) + mark + '.'.join(b36(int(y, 16)) for y in x)); at = c

status = {}
for i, s in enumerate(d.uts46_starts):
    e = d.uts46_starts[i + 1] if i + 1 < len(d.uts46_starts) else 0x110000
    for c in range(s, e): status[c] = (chr(d.uts46_statuses[i]), d.uts46_replacements[i])
def name(c):
    s, to = status[c]
    if s == 'M':
        by_rule = u.normalize('NFKC', u.normalize('NFKC', chr(c)).lower())
        return 'R' if by_rule == u.normalize('NFC', to) and c != 0x130 else 'M' + '.'.join(b36(ord(y)) for y in to)
    return {'V': 'V', 'D': 'V', 'I': 'I'}.get(s, 'X')
def bidi(c):
    return {'L': 'L', 'R': 'R', 'AL': 'A', 'AN': 'D', 'EN': 'E', 'NSM': 'N', 'ES': 'O', 'CS': 'O', 'ET': 'O', 'ON': 'O', 'BN': 'O'}.get(u.bidirectional(chr(c)), 'X')
join = {c: t for t, spans in j.joining_types.items() for x in spans for c in range(x >> 32, x & 0xffffffff)}
print(f'''/// Unicode {u.unidata_version} data on text, made by tools/text.py. Don't edit.
namespace float.text

/// What characters fall apart into: the step to the next one, then `.` when the parts join again,
/// `!` when they stay apart, `~` when they only look alike, then the parts, all in base 36.
const PARTS: str = "{' '.join(parts)}"

/// Runs of characters and the order of their marks.
const ORDERS: str = "{runs(lambda c: '.' + b36(u.combining(chr(c))))}"

/// Runs of characters in domain names: fine, ignored, not allowed, lower-cased, or replaced.
const DOMAINS: str = "{runs(name)}"

/// Runs of characters by direction: left, right, Arabic, two kinds of digits, marks, others.
const DIRECTIONS: str = "{runs(bidi)}"

/// Runs of characters by how they join their neighbours.
const JOINING: str = "{runs(lambda c: join.get(c, 'U'))}"

/// Runs of characters that are marks, and of those that aren't.
const MARKS: str = "{runs(lambda c: 'Y' if u.category(chr(c))[0] == 'M' else 'N')}"''')
