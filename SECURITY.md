# Security

Float has not been audited by anybody but its authors, and nothing updates it by itself. Until both
change, don't use it for a bank, for mail, or for any login you would mind losing.

## What it assumes

Sites are hostile, and so is the network. A page may find a mistake in the parsers, the layout or
the JavaScript machine and take over the process it runs in. What it must not get then: files, other
sites' cookies and answers, the network at large, or the window. Other programs run by the same user
are trusted.

## What protects

**Between pages and the computer**
- Every page, worker and frame from another site has a process of its own. The kernel lets it compute
  and talk to its keeper; it can't open files, connect anywhere or start programs (`host/cage.blood`).
  If the sandbox can't be set up, the page doesn't run.
- Those processes are started with an almost empty environment.
- Blood checks bounds and lifetimes, which rules out most of what browsers are attacked with. The code
  that turns JavaScript into results is an interpreter; no memory is ever both writable and executable.

**Between sites**
- The keeper decides which site a process belongs to and doesn't go by what the process says.
- What another site answers reaches a page's process only if the page may have it: documents and data
  are held back (opaque response blocking), and `Cross-Origin-Resource-Policy`, CORS, `nosniff`,
  frame rules and content security policies are kept.
- Cookies: `HttpOnly` ones, and `Set-Cookie` itself, never enter a page's process. `SameSite=Lax` is
  the default. No cookie can be set for a shared ending such as `co.uk` or `github.io` (the whole
  Public Suffix List). Storage and caches are kept apart by the site in the address bar.
- Sites on the internet can't reach the local network by changing what their name points to.

**On the network**
- TLS by OpenSSL: 1.2 with forward secrecy and authenticated ciphers, or 1.3. The system's
  certificates and its list of refused ones are used. There is no way to click past a bad certificate.
- `http://` addresses are tried as `https://` first. Sites that ask for HTTPS only (HSTS) are
  remembered, with their subdomains if they say so. Anything else is marked "Not secure".

**On disk**
- What is remembered can be read by the user alone. A private window keeps its things in a folder with
  a random name and removes it. Names and passwords in addresses aren't shown or stored.

## What is missing

Most important first:

1. Automatic, signed updates. Without them every known mistake stays open. OpenSSL comes from the
   system and is updated with it.
2. An audit by people who do this for a living.
3. Revoked certificates aren't noticed, and Certificate Transparency isn't checked.
4. No warnings about known phishing or malware sites.
5. No passkeys or security keys, and no password manager. Both protect against phishing.
6. The keeper, which reads what servers send and holds the cookies, isn't sandboxed itself.
7. A single layer of sandbox: seccomp, without namespaces or Landlock. None at all for macOS yet, where
   Float therefore must not run pages.
8. Cookies aren't encrypted on disk.
9. No preloaded HSTS list, so the first visit to a site can be tampered with if HTTPS is blocked.
10. `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` aren't kept.
11. No key exchange that withstands quantum computers, unless the system's OpenSSL offers it (3.5).

## Checking

    blood test                                     # includes a hijacked page lying to its keeper
    blood build float.tools.cage.main -o cage && ./cage   # tries to break out of the sandbox
    python3 tools/badtls.py ./float                # servers with bad certificates and old protocols
    python3 tools/fuzz.py ./float <folder> 60 7    # broken answers of all kinds; 7 is the seed

`tools/fuzz.py` spoils the files of a folder, such as a part of web-platform-tests, and prints a number
for everything that crashes or never ends, from which it can be repeated.

## Reporting

There is no private address yet. The repository's owner can turn on GitHub's private vulnerability
reporting under Settings, Security.
