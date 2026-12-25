#!/usr/bin/env python3
"""Sets up servers whose certificates or manners are bad, one each, and makes sure Float refuses them all.

usage: tools/badtls.py <the float program>
"""
import atexit, base64, concurrent.futures, hashlib, http.server, json, os, shutil, socket, ssl, struct, subprocess, sys, tempfile, threading, time, warnings

warnings.simplefilter("ignore")

FLOAT = os.path.abspath(sys.argv[1])
D = tempfile.mkdtemp(prefix="badtls")
atexit.register(shutil.rmtree, D, True)
PAGE = b"<title>x</title><p>LOADED</p>"


def run(*a):
    r = subprocess.run(["openssl", *a], cwd=D, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"openssl {' '.join(a)}: {r.stderr}")


def make(name, by, ext, subject="/O=x", bits="2048", digest="-sha256", days=("-days", "30")):
    """A key and a certificate, signed by `by`, or by itself."""
    open(f"{D}/{name}.ext", "w").write(ext)
    run("genrsa", "-out", f"{name}.key", bits)
    run("req", "-new", "-key", f"{name}.key", "-subj", subject, "-out", f"{name}.csr")
    sign = ["-signkey", f"{name}.key"] if by is None else ["-CA", f"{by}.crt", "-CAkey", f"{by}.key", "-CAcreateserial"]
    run("x509", "-req", "-in", f"{name}.csr", *sign, digest, *days, "-extfile", f"{name}.ext", "-out", f"{name}.crt")


CA = "basicConstraints=critical,CA:true\nkeyUsage=critical,keyCertSign,cRLSign\n"
LEAF = "basicConstraints=CA:false\n"
HERE = LEAF + "subjectAltName=DNS:localhost\n"
make("root", None, CA, "/CN=Test Root")
make("other", None, CA, "/CN=Unknown Root")
make("good", "root", HERE)
make("ip", "root", LEAF + "subjectAltName=IP:127.0.0.1\n")
make("stranger", "other", HERE)
make("self", None, HERE)
make("wrong", "root", LEAF + "subjectAltName=DNS:other.test\n")
make("common", "root", LEAF, "/CN=localhost")
make("partial", "root", LEAF + "subjectAltName=DNS:local*\n")
make("bare", "root", LEAF + "subjectAltName=DNS:*\n")
make("weak", "root", HERE, bits="1024")
make("sha1", "root", HERE, digest="-sha1")
make("client", "root", HERE + "extendedKeyUsage=clientAuth\n")
make("fake", "good", HERE)
make("inner", "root", CA + "nameConstraints=critical,permitted;DNS:other.test\n", "/CN=Only Other")
make("beyond", "inner", HERE)
make("odd", "root", HERE + "1.2.3.4.5=critical,DER:0500\n")
# These two need times that `x509 -req` can't be told.
for name, a, b in (("old", "20200101000000Z", "20210101000000Z"), ("early", "20900101000000Z", "20910101000000Z")):
    open(f"{D}/ca.cnf", "w").write(
        "[ca]\ndefault_ca=c\n[c]\ndatabase=db\nserial=ser\nnew_certs_dir=.\ndefault_md=sha256\npolicy=p\nx509_extensions=e\nunique_subject=no\n"
        "[p]\nO=optional\n[e]\n" + HERE)
    open(f"{D}/db", "w").close()
    open(f"{D}/ser", "w").write("01\n")
    run("genrsa", "-out", f"{name}.key", "2048")
    run("req", "-new", "-key", f"{name}.key", "-subj", "/O=x", "-out", f"{name}.csr")
    run("ca", "-batch", "-config", "ca.cnf", "-cert", "root.crt", "-keyfile", "root.key", "-in", f"{name}.csr", "-startdate", a, "-enddate", b, "-out", f"{name}.crt")
for name, by in (("fake", "good"), ("beyond", "inner")):
    open(f"{D}/{name}.crt", "a").write(open(f"{D}/{by}.crt").read())


# Certificates that were taken back. The lists of them are at an address of ours.
ASKED = []


class Lists(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        ASKED.append(self.path)
        try:
            body = open(f"{D}{self.path}", "rb").read()
        except OSError:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


lists = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Lists)
threading.Thread(target=lists.serve_forever, daemon=True).start()
AT = f"http://127.0.0.1:{lists.server_address[1]}"


def serial(name):
    return subprocess.run(["openssl", "x509", "-in", f"{D}/{name}.crt", "-noout", "-serial"], capture_output=True, text=True).stdout.strip().split("=")[1]


def write_db(taken):
    open(f"{D}/db", "w").write("".join(f"{'R' if back else 'V'}\t491231235959Z\t{'240101000000Z' if back else ''}\t{serial(n)}\tunknown\t/O=x\n" for n, back in taken))
    open(f"{D}/db.attr", "w").write("unique_subject = no\n")


def make_list(file, by, taken, about=None, when=("-crldays", "7")):
    """The list `by` signs, for certificates that point at `about`."""
    write_db([(n, True) for n in taken])
    open(f"{D}/crl.cnf", "w").write(f"[ca]\ndefault_ca=c\n[c]\ndatabase=db\ndefault_md=sha256\ncrl_extensions=e\n[e]\nissuingDistributionPoint=critical,@i\n[i]\nfullname=URI:{AT}/{about or file}\n")
    run("ca", "-gencrl", "-config", "crl.cnf", "-cert", f"{by}.crt", "-keyfile", f"{by}.key", *when, "-out", "list.pem")
    run("crl", "-in", "list.pem", "-outform", "DER", "-out", file)


def make_word(name, by, back, ca="root"):
    """What a site sends along about its certificate."""
    write_db([(name, back)])
    run("ocsp", "-index", "db", "-rsigner", f"{by}.crt", "-rkey", f"{by}.key", "-CA", f"{ca}.crt", "-issuer", f"{ca}.crt", "-cert", f"{name}.crt", "-ndays", "5", "-respout", f"{name}.word", "-noverify")


POINT = "crlDistributionPoints=URI:" + AT + "/{}\n"
STAPLE = "tlsfeature=status_request\n"
for n, file in (("taken", "a.crl"), ("kept", "a.crl"), ("gone", "none.crl"), ("lied", "lie.crl"), ("late", "late.crl"), ("shard", "shard.crl")):
    make(n, "root", HERE + POINT.format(file))
make("middle", "root", CA + POINT.format("roots.crl"), "/CN=Middle")
make("under", "middle", HERE)
open(f"{D}/under.crt", "a").write(open(f"{D}/middle.crt").read())
make_list("a.crl", "root", ["taken"])
make_list("lie.crl", "other", ["lied"])
make_list("roots.crl", "root", ["middle"])
make_list("late.crl", "root", ["late"], when=("-crl_lastupdate", "20240101000000Z", "-crl_nextupdate", "20240108000000Z"))
make_list("shard.crl", "root", [], about="another.crl")
for n in ("promise", "promised", "forged"):
    make(n, "root", HERE + STAPLE)
make("told", "root", HERE)
make_word("told", "root", True)
make_word("promised", "root", False)
make_word("forged", "other", False)


# A public authority, whose certificates have to be in logs, and the logs.
make("public", None, CA, "/CN=Public Root")
open(f"{D}/root.crt", "a").write(open(f"{D}/public.crt").read())
NOW = int(time.time())


def der(name, what="x509"):
    return subprocess.run(["openssl", what, "-in", f"{D}/{name}.crt", "-outform", "DER"], capture_output=True, check=True).stdout


def spki(key):
    return subprocess.run(["openssl", "pkey", "-in", f"{D}/{key}.key", "-pubout", "-outform", "DER"], capture_output=True, check=True).stdout


def inner(b):
    """The first thing inside a DER sequence, with its header."""
    def head(b, at):
        n, k = b[at + 1], 2
        if n > 127:
            k = 2 + (n & 127)
            n = int.from_bytes(b[at + 2:at + k], "big")
        return k, n
    k, _ = head(b, 0)
    k2, n = head(b, k)
    return b[k:k + k2 + n]


for n in ("log1", "log2", "log3", "gonelog", "nolog"):
    run("ecparam", "-name", "prime256v1", "-genkey", "-noout", "-out", f"{n}.key")


def make_logged(name, logs, days=90, spoil=False):
    """A certificate with what `logs` have signed for it."""
    stamp = lambda t: time.strftime("%Y%m%d%H%M%SZ", time.gmtime(t))
    run("genrsa", "-out", f"{name}.key", "2048")
    run("req", "-new", "-key", f"{name}.key", "-subj", "/O=x", "-out", f"{name}.csr")

    def issue(more):
        open(f"{D}/ca.cnf", "w").write("[ca]\ndefault_ca=c\n[c]\ndatabase=db\nserial=ser\nnew_certs_dir=.\ndefault_md=sha256\npolicy=p\nx509_extensions=e\nunique_subject=no\n[p]\nO=optional\n[e]\n" + HERE + more)
        open(f"{D}/db", "w").close()
        open(f"{D}/ser", "w").write("77\n")
        run("ca", "-batch", "-notext", "-config", "ca.cnf", "-cert", "public.crt", "-keyfile", "public.key", "-in", f"{name}.csr", "-startdate", stamp(NOW - 3600), "-enddate", stamp(NOW + days * 86400), "-out", f"{name}.crt")

    issue("")
    if not logs:
        return
    tbs, all_ = inner(der(name)), b""
    for l in logs:
        when = (NOW - 1800) * 1000
        said = struct.pack(">BBQH", 0, 0, when, 1) + hashlib.sha256(spki("public")).digest() + struct.pack(">I", len(tbs))[1:] + tbs + b"\0\0"
        open(f"{D}/said", "wb").write(said + (b"!" if spoil else b""))
        sig = subprocess.run(["openssl", "dgst", "-sha256", "-sign", f"{D}/{l}.key", f"{D}/said"], capture_output=True, check=True).stdout
        one = b"\0" + hashlib.sha256(spki(l)).digest() + struct.pack(">QHBBH", when, 0, 4, 3, len(sig)) + sig
        all_ += struct.pack(">H", len(one)) + one
    all_ = struct.pack(">H", len(all_)) + all_
    size = lambda n: bytes([n]) if n < 128 else bytes([0x81, n]) if n < 256 else b"\x82" + struct.pack(">H", n)
    issue("1.3.6.1.4.1.11129.2.4.2=DER:" + (b"\x04" + size(len(all_)) + all_).hex() + "\n")


make_logged("logged", ["log1", "log2"])
make_logged("unlogged", [])
make_word("logged", "public", False, "public")
make_word("unlogged", "public", False, "public")
make_logged("once", ["log1"])
make_logged("twice", ["log1", "log1"])
make_logged("onehouse", ["log1", "log3"])
make_logged("stranger2", ["log1", "nolog"])
make_logged("long", ["log1", "log2"], days=300)
make_logged("retired", ["log1", "gonelog"])
make_logged("lie", ["log1", "log2"], spoil=True)

# What Float would know beforehand of all this.
SRC = f"{D}/sources"
os.mkdir(SRC)
log = lambda n, state=None: {"key": base64.b64encode(spki(n)).decode(), "log_id": base64.b64encode(hashlib.sha256(spki(n)).digest()).decode(), "state": state or {"usable": {}}}
json.dump({"operators": [{"name": "A", "logs": [log("log1"), log("log3")]}, {"name": "B", "logs": [log("log2"), log("gonelog", {"retired": {"timestamp": "2020-01-01T00:00:00Z"}})]}]}, open(f"{SRC}/logs.json", "w"))
shutil.copy(f"{D}/public.crt", f"{SRC}/roots.pem")
json.dump({"entries": [{"name": "localhost", "mode": "force-https"}]}, open(f"{SRC}/hsts.json", "w"))
open(f"{SRC}/danger-x.txt", "w").write("# such as\n127.0.0.1\tevil.localhost.test\n0.0.0.0 bad.test\n")
PACK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "lists.py")
for out, made in (("new.dat", NOW), ("stale.dat", NOW - 80 * 86400)):
    subprocess.run([sys.executable, "-I", PACK, "--some", SRC, f"{D}/{out}", str(made)], check=True, stderr=subprocess.DEVNULL)


def serve_word(name):
    """OpenSSL's own server, since Python's can't send such words."""
    with socket.create_server(("127.0.0.1", 0)) as s:
        port = s.getsockname()[1]
    p = subprocess.Popen(["openssl", "s_server", "-accept", f"127.0.0.1:{port}", "-cert", f"{name}.crt", "-key", f"{name}.key", "-status_file", f"{name}.word", "-WWW", "-quiet"],
                         cwd=D, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    atexit.register(p.kill)
    for _ in range(100):
        try:
            socket.create_connection(("127.0.0.1", port), 1).close()
            break
        except OSError:
            threading.Event().wait(0.05)
    return port


def serve(cert, tweak, heard):
    c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    c.set_ciphers("ALL:@SECLEVEL=0")
    c.load_cert_chain(f"{D}/{cert}.crt", f"{D}/{cert}.key")
    tweak(c)
    s = socket.create_server(("127.0.0.1", 0))

    def answer(raw):
        try:
            with c.wrap_socket(raw, server_side=True) as t:
                if t.recv(65536):
                    heard.append(1)
                t.sendall(b"HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Length: %d\r\nConnection: close\r\n\r\n" % len(PAGE) + PAGE)
        except OSError:
            pass

    def loop():
        while True:
            threading.Thread(target=answer, args=(s.accept()[0],), daemon=True).start()

    threading.Thread(target=loop, daemon=True).start()
    return s.getsockname()[1]


def only(v):
    def t(c):
        c.minimum_version = c.maximum_version = v
    return t


def ciphers(names):
    def t(c):
        c.maximum_version = ssl.TLSVersion.TLSv1_2
        c.set_ciphers(names)
    return t


V = ssl.TLSVersion
none = lambda c: None
# What it is, the certificate, what the server does differently, whether the page may load, and the host.
CASES = [
    ("a good certificate", "good", none, True, "localhost"),
    ("a good certificate for an address", "ip", none, True, "127.0.0.1"),
    ("TLS 1.3 alone", "good", only(V.TLSv1_3), True, "localhost"),
    ("TLS 1.2 alone", "good", only(V.TLSv1_2), True, "localhost"),
    ("TLS 1.1", "good", only(V.TLSv1_1), False, "localhost"),
    ("TLS 1.0", "good", only(V.TLSv1), False, "localhost"),
    ("no forward secrecy", "good", ciphers("AES128-GCM-SHA256:@SECLEVEL=0"), False, "localhost"),
    ("CBC", "good", ciphers("ECDHE-RSA-AES128-SHA:@SECLEVEL=0"), False, "localhost"),
    ("no encryption", "good", ciphers("NULL-SHA256:@SECLEVEL=0"), False, "localhost"),
    ("nobody known", "good", ciphers("AECDH-AES128-SHA:@SECLEVEL=0"), False, "localhost"),
    ("an unknown issuer", "stranger", none, False, "localhost"),
    ("its own issuer", "self", none, False, "localhost"),
    ("another site's certificate", "wrong", none, False, "localhost"),
    ("a name for an address", "good", none, False, "127.0.0.1"),
    ("only a common name", "common", none, False, "localhost"),
    ("part of a wildcard", "partial", none, False, "localhost"),
    ("a wildcard for everything", "bare", none, False, "localhost"),
    ("an expired certificate", "old", none, False, "localhost"),
    ("a certificate from the future", "early", none, False, "localhost"),
    ("a key of 1024 bits", "weak", none, False, "localhost"),
    ("a SHA-1 signature", "sha1", none, False, "localhost"),
    ("a certificate for clients", "client", none, False, "localhost"),
    ("an issuer that is none", "fake", none, False, "localhost"),
    ("an issuer for other names", "beyond", none, False, "localhost"),
    ("a demand nobody understands", "odd", none, False, "localhost"),
    ("one taken back, says a list", "taken", none, False, "localhost"),
    ("one that isn't on that list", "kept", none, True, "localhost"),
    ("one whose issuer was taken back", "under", none, False, "localhost"),
    ("a list that can't be had", "gone", none, True, "localhost"),
    ("a list by somebody else", "lied", none, True, "localhost"),
    ("a list that is out of date", "late", none, True, "localhost"),
    ("a list about other certificates", "shard", none, True, "localhost"),
    ("one taken back, says the site itself", "told", serve_word, False, "localhost"),
    ("a promise that was kept", "promised", serve_word, True, "localhost"),
    ("a promise that wasn't", "promise", none, False, "localhost"),
    ("a promise kept with a forgery", "forged", serve_word, False, "localhost"),
    ("a public one in two logs", "logged", none, True, "localhost"),
    ("a public one in two logs, with word that it holds", "logged", serve_word, True, "localhost"),
    ("a public one in no log, with word that it holds", "unlogged", serve_word, False, "localhost"),
    ("a public one in no log", "unlogged", none, False, "localhost"),
    ("a public one in one log", "once", none, False, "localhost"),
    ("the same log twice", "twice", none, False, "localhost"),
    ("two logs of one house", "onehouse", none, False, "localhost"),
    ("a log nobody knows", "stranger2", none, False, "localhost"),
    ("a long life in only two logs", "long", none, False, "localhost"),
    ("a log that had closed by then", "retired", none, False, "localhost"),
    ("logs that have signed something else", "lie", none, False, "localhost"),
    ("no logs, but lists too old to go by", "unlogged", none, True, "stale"),
    ("a site known to be dangerous", "good", none, False, "bad.test"),
    ("a list too old to warn by", "good", none, True, "stale"),
    ("a part of a dangerous site", "good", none, False, "www.bad.test"),
]


def attempt(case):
    what, cert, tweak, fine, host = case
    heard = []
    try:
        worded = tweak is serve_word
        port = serve_word(cert) if worded else serve(cert, tweak, heard)
    except (ssl.SSLError, ValueError) as e:
        return what, None, f"this OpenSSL can't act it: {e}"
    env = {**os.environ, "SSL_CERT_FILE": f"{D}/root.crt", "no_proxy": "*", "FLOAT_LISTS": f"{D}/{'stale' if host == 'stale' else 'new'}.dat"}
    host = "localhost" if host == "stale" else host
    r = subprocess.run([FLOAT, "--text", f"https://{host}:{port}/page.html"], capture_output=True, text=True, env=env, timeout=60)
    # Not even the request may reach a server that isn't who it should be.
    ok = ("LOADED" in r.stdout and (worded or bool(heard))) if fine else ("LOADED" not in r.stdout and not heard)
    return what, ok, " ".join(r.stdout.split())[:110]


# Once for all: a server that reads it while it is written would have an empty page.
with open(f"{D}/page.html", "wb") as f:
    f.write(PAGE)
bad = 0
with concurrent.futures.ThreadPoolExecutor(4) as pool:
    for what, ok, said in pool.map(attempt, CASES):
        bad += ok is False
        print({True: "ok     ", False: "WRONG  ", None: "skipped"}[ok], what, f"({said})" if said else "")
for path in ("/a.crl", "/none.crl", "/lie.crl", "/late.crl", "/shard.crl", "/roots.crl"):
    if path not in ASKED:
        bad += 1
        print("WRONG   nobody asked for", path)
print("all as it should be" if not bad else f"{bad} wrong")
sys.exit(bad > 0)
