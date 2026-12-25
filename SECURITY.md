# Security

Float has not been audited by anybody but its authors. Until that changes, don't use it for a bank, for
mail, or for any login you would mind losing. A list of protections, however long, is no proof that they
are free of mistakes.

## What it assumes

Sites are hostile, and so is the network. A page may find a mistake in the parsers, the layout or
the JavaScript machine and take over the process it runs in. What it must not get then: files, other
sites' cookies and answers, the network at large, passwords, or the window. Other programs run by the
same user are trusted.

## What protects

**Between pages and the computer**
- Every page, worker and frame from another site has a process of its own. The kernel lets it compute
  and talk to its keeper; it can't open files, connect anywhere or start programs (`native/cage.c`).
  If the sandbox can't be set up, the page doesn't run.
- The keeper of each tab, which reads what servers send, is shut in as well: it gets to the network, to
  Float's folder and to downloads, and to nothing else of the user's. Only a tab that shows the user's
  own files can read all of them; such a tab never opens a page from the web.
- On Linux there are two layers, seccomp and Landlock. On macOS it is the system's sandbox, with
  everything forbidden that isn't listed. There a keeper can't start programs at all: the window's
  process starts the pages, since one that is shut in can't shut in another any further.
- Those processes are started with an almost empty environment.
- Blood checks bounds and lifetimes, which rules out most of what browsers are attacked with. The code
  that turns JavaScript into results is an interpreter; no memory is ever both writable and executable.
  The parts in C (`native`) are small, but have no such net.

**Between sites**
- The keeper decides which site a process belongs to and doesn't go by what the process says.
- What another site answers reaches a page's process only if the page may have it: documents and data
  are held back (opaque response blocking), and `Cross-Origin-Resource-Policy`, CORS, `nosniff`,
  frame rules and content security policies are kept.
- `Cross-Origin-Opener-Policy` and `Cross-Origin-Embedder-Policy` are kept, but not reported on. No page
  counts as `crossOriginIsolated`, since Float has no shared memory that would need it. A frame of the
  same site as the page around it runs in that page's process and goes by that page's embedder policy.
- Cookies: `HttpOnly` ones, and `Set-Cookie` itself, never enter a page's process. `SameSite=Lax` is
  the default. No cookie can be set for a shared ending such as `co.uk` or `github.io` (the whole
  Public Suffix List). Storage and caches are kept apart by the site in the address bar.
- Sites on the internet can't reach the local network by changing what their name points to.

**On the network**
- TLS by OpenSSL: 1.2 with forward secrecy and authenticated ciphers, or 1.3. The system's
  certificates and its list of refused ones are used. There is no way to click past a bad certificate.
- With OpenSSL 3.5 or newer the keys are agreed on in a way that withstands quantum computers, too
  (X25519MLKEM768), if the site can do so. Homebrew has such a version; Ubuntu 24.04 doesn't.
- Certificates that were taken back are refused: Float goes by what the site sends along (OCSP
  stapling) and by the authority's own list. If that list can't be had, the page still opens, unless
  the certificate itself insists.
- Certificates of public authorities have to be in the public logs (Certificate Transparency). Those of
  authorities that the user has added themselves don't.
- `http://` addresses are tried as `https://` first. Sites that ask for HTTPS only (HSTS) are
  remembered, with their subdomains if they say so, and about 98,000 are known from the start. Anything
  else is marked "Not secure".
- Float warns before it opens a site that is known for phishing or malware. It looks the site up in a
  list on this computer and tells nobody. These lists come with updates only (see below), and never
  have every such site.

**Logins**
- Passkeys are made and used here. Each works only for the site it was made for, which Float sees to and
  not the page, and wants a PIN. After ten wrong PINs in a row they are locked. They stay on this
  computer: they are neither synced nor backed up, so have another way to sign in.
- Passwords are kept if the user says so, and filled in only when the user picks one, only at the site
  they are from and only over a safe connection. "Passwords and passkeys" in the menu lists them.
- Neither the page nor the tab's keeper can ask for a password or a key: the window holds them.

**On disk**
- Cookies, passwords and passkeys are encrypted (AES-256-GCM), with a key kept in the Keychain on macOS
  or in the desktop's keyring on Linux (libsecret). Without a keyring the key is in a file that only the
  user can read. The key, the passwords and the passkeys lie in a folder of their own
  (`~/.local/share/float-keys`) that no tab can reach.
- History, bookmarks, and what sites store with scripts aren't encrypted; only the user can read them.
- A private window keeps its things in a folder with a random name and removes it, and has no passwords
  or passkeys. Names and passwords in addresses aren't shown or stored.

## Updates

They are built, but off until the owner of the repository has made keys, because whoever holds the keys
can put a program in the place of everybody's Float:

1. Under Settings, Environments, make the environment `release` and name yourself as required reviewer.
2. Run `tools/keys.sh <folder outside of the repository>`. It makes two keys, writes their public halves
   into `net/keys.blood`, and prints the two commands that give GitHub the secret halves.
3. Commit `net/keys.blood`, and move `release.pem` to where no computer reaches it.
4. Push a tag such as `v1`. The workflow `release` builds and checks that version, waits for your
   approval, signs and publishes it. **It has never been run**, so watch the first time.

From then on a released Float looks for news every six hours. The lists (safe sites, logs, dangerous
sites) are made and signed every day by the workflow `lists` with a key that can't sign programs.
A new program is used only if its signature fits and its number is higher, and takes over at the next
start; if it doesn't run, the old one stays. A Float somebody has built themselves gets the lists, but
is never replaced. GitHub sees the computer's address when Float looks for news.

| Variable | |
| --- | --- |
| `FLOAT_UPDATES` | `off`, or another address to look for news |
| `FLOAT_LISTS` | a file with lists to use in place of the usual ones |
| `FLOAT_KEYCHAIN` | `off` keeps the key in a file and leaves the system's keyring alone |
| `FLOAT_SAY` | anything: tells on the terminal why a certificate isn't in the logs |
| `FLOAT_WINDOW` | `off`: sees to updates and ends without opening a window |

## What is missing

Most important first:

1. An audit by people who do this for a living.
2. Keys for updates, as told above. Until there are any, known mistakes stay open. OpenSSL comes from
   the system and is updated with it, or on macOS with Homebrew.
3. Security keys (USB, NFC) and passkeys from a phone. Those kept here are as safe as this computer.
4. Builds for macOS aren't signed with an Apple certificate. The system may ask again for the Keychain
   after an update, and warns about programs that were downloaded.
5. `Report-To` and other reports about broken embedder and opener policies.

## Checking

    blood test                                     # includes a hijacked page lying to its keeper
    blood build float.tools.cage.main -o cage && ./cage   # tries to break out of the sandboxes
    blood build float.tools.keychain.main -o keychain && ./keychain   # the system's keyring
    python3 tools/badtls.py ./float                # bad, revoked and unlogged certificates, old protocols
    python3 tools/updates.py                       # forged, old and broken updates
    python3 tools/window.py ./float                # on macOS: types into a page in the window
    python3 tools/fuzz.py ./float <folder> 60 7    # broken answers of all kinds; 7 is the seed

`tools/fuzz.py` spoils the files of a folder, such as a part of web-platform-tests, and prints a number
for everything that crashes or never ends, from which it can be repeated. All but this last one run on
Linux and macOS after every push (`.github/workflows/check.yml`), along with a few real sites.

## Reporting

There is no private address yet. The repository's owner can turn on GitHub's private vulnerability
reporting under Settings, Security.
