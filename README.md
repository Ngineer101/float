# Float

A small web browser written from scratch in [Blood](https://github.com/anomalyco/blood): its own
HTML and CSS engines, layout, painting, JavaScript and WebAssembly, networking and window. No other
browser's code is inside. For TLS it uses the system's OpenSSL.

It is an experiment. It shows many real pages well, but it has not been audited, and it lacks
things listed below. Don't trust it with anything that matters; [SECURITY.md](SECURITY.md) says what
protects you and what doesn't yet.

## Build and run

With Blood 0.0.22 and OpenSSL 3 (`apt install libssl-dev`, or `brew install openssl@3`), on Linux with
X11 or on a Mac:

    blood build -o float
    ./float https://example.com
    ./float --private
    ./float --png page.png --full https://example.com
    ./float --text https://example.com

On a Mac, `tools/app.sh` makes a `Float.app` of it, and in the keys below ⌘ takes the place of Ctrl
(back and forward are ⌘[ and ⌘]).

`./float --help` lists the rest. What it remembers is in `~/.local/share/float`,
and passwords are in `~/.local/share/float-keys`.

| Keys | |
| --- | --- |
| Ctrl+L, Ctrl+T, Ctrl+W, Ctrl+Shift+T | address, new tab, close it, bring it back |
| Ctrl+1 … Ctrl+9 | go to a tab |
| Alt+Left, Alt+Right, Ctrl+R | back, forward, reload |
| Ctrl+F, Ctrl+G | find, next |
| Ctrl++, Ctrl+-, Ctrl+0 | zoom |
| Ctrl+D, Ctrl+H, Ctrl+U | bookmark, history, source |
| Ctrl+Shift+L | fill in a password, on a page that asks for one |
| Ctrl+Shift+N, Ctrl+Q | private window, quit |

## How it is put together

A window, a keeper for every tab, and a process of its own for every page, for every worker and for
frames from other sites:

    window (ui) ── keeper (host, net) ──┬── page (tab, page, js, …)
                                        ├── worker
                                        └── frame of another site

Pages run in a sandbox: the kernel lets them compute and talk to their keeper, and nothing else. The
keeper alone reaches the network and its folder on the disk, in a wider sandbox. The window holds the
passwords and passkeys. It knows which site each process belongs to, and goes
by that instead of by what the page claims. On a Mac, what is on the screen is drawn by one more
process (`native/desk.m`), which only shows pictures and passes on keys.

| | |
| --- | --- |
| `url`, `charset`, `text` | addresses, encodings, line breaks, text direction, letter forms |
| `html`, `dom`, `css` | parsers, the document, styles |
| `layout`, `paint` | where things go; fonts, shaping, SVG, canvas |
| `js`, `wasm` | JavaScript's parser, compiler and machine; WebAssembly |
| `web` | the web's interfaces, in JavaScript over a few natives in `js/dom.blood` |
| `page`, `tab` | a page with all it needs, and one being run |
| `net`, `host`, `ui` | loading and cookies, processes and what is kept secret, the window |
| `native` | what needs C: the sandboxes, keyrings, and OpenSSL's certificates and keys |

After a change to `web/*.js` or `ui/*.html`, run `tools/embed.sh`.

## Tests

`blood test` runs the project's own. `tools/wpt.blood` and `tools/test262.blood` run files of
[web-platform-tests](https://github.com/web-platform-tests/wpt) and
[test262](https://github.com/tc39/test262), which aren't part of this repository. The latest results
that were taken:

| | passed | of |
| --- | ---: | ---: |
| JavaScript (test262) | 35,423 | 37,420 |
| Encodings | 253,883 | 253,944 |
| Addresses | 10,304 | 10,793 |
| Streams | 1,442 | 1,494 |
| Fetch and CORS | 2,821 | 3,011 |
| XHR and event streams | 1,478 | 1,590 |
| Cookies | 803 | 845 |
| WebSockets | 973 | 1,019 |
| IndexedDB | 1,592 | 1,633 |
| WebAssembly's JavaScript side | 1,042 | 1,171 |
| DOM | 4,211 | 4,753 |
| Selection | 33,879 | 34,089 |
| Editing commands (`editing/run`) | 95,482 | 96,758 |
| Forms | 5,178 | 5,594 |
| CSS colors | 12,283 | 12,802 |
| CSS cascade | 1,553 | 1,659 |
| CSS selectors | 5,400 | 6,043 |
| CSS animations | 932 | 1,129 |
| CSS positioning | 1,228 | 1,569 |
| CSS sizing | 4,257 | 6,476 |
| Pointer and UI events | 650 | 992 |
| CSS values | 5,730 | 9,695 |
| CSSOM View | 1,002 | 2,224 |
| CSS overflow | 504 | 1,204 |
| DOM parsing | 438 | 2,878 |

These are only the groups that were run, with files left out that need a person or another protocol,
and tests that stop early count only what they reported. It is no score for all of the web.

## What is missing

- **Security**: no audit, updates that wait for keys, and more in [SECURITY.md](SECURITY.md).
- **macOS**: its window is new and has been tried on Apple silicon only. Sites take it for a browser on
  Linux, and text being composed (Chinese, Japanese, accents) shows only when it is done.
- **Media**: no audio, video, AVIF or WebGL.
- **Network**: HTTP/1.1 only; no service workers or WebRTC.
- **Layout**: no vertical writing, 3D transforms or printing; tables and some of grid differ from
  other browsers in places.
- **JavaScript**: compiled to its own instructions, not to the processor's, so heavy pages are slow.
- **Window**: on Linux X11 only; no extensions, drag and drop, developer tools or screen reader support.

## Taken from elsewhere

- `css/table.blood`: names, values and defaults of properties, from W3C's
  [webref](https://github.com/w3c/webref) (MIT).
- `text/breaks_table.blood` and other tables of characters: from Unicode's data, in part by way of
  [node-unicode-data](https://github.com/node-unicode/node-unicode-data) (MIT).
- `web/editor.js`: from web-platform-tests (3-Clause BSD; its text is in the file).
- `net/suffixes.blood`: the [Public Suffix List](https://publicsuffix.org) (MPL 2.0), by way of
  `tools/suffixes.py`.
- `native/lists.dat`: sites that want HTTPS only, from Chromium's list; logs of certificates, from
  Google's; authorities, from Mozilla's, by way of curl. The workflow `lists` fetches them, and with
  them lists of dangerous sites by malware-filter (URLhaus) and the Phishing Database.
- `testdata`: see `testdata/README.md`.
