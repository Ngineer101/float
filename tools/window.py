#!/usr/bin/env python3
"""Opens a page in Float's window on macOS, types into it, and sees whether the page hears of it.

usage: tools/window.py <float>

Everything takes part: the window, its keys, the tab, the page's process and the sandboxes. It works
where programs may press keys for others, such as on GitHub's machines. What Float remembers goes into
a folder of its own, but the key to that comes from the Keychain."""
import http.server, os, subprocess, sys, tempfile, threading, time, urllib.parse

PAGE = b"""<!doctype html><title>keys</title><input id=i autofocus><script>
const tell = (what) => fetch("/heard?" + encodeURIComponent(what));
i.oninput = () => tell(i.value);
document.fonts.ready.then(() => tell("ready"));
</script>"""
heard = []


class Server(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/heard?"):
            heard.append(urllib.parse.unquote(self.path[7:]))
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(PAGE if self.path == "/" else b"")

    def log_message(self, *a):
        pass


def wait(what, seconds=30):
    until = time.time() + seconds
    while time.time() < until:
        if what in heard:
            print(f"ok: the page heard {what!r}")
            return
        time.sleep(0.1)
    raise SystemExit(f"The page never heard {what!r}, only {heard}")


def press(what):
    subprocess.run(["osascript", "-e", f'tell application "System Events" to {what}'], check=True)


def main():
    if len(sys.argv) != 2 or sys.platform != "darwin":
        raise SystemExit(__doc__)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Server)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with tempfile.TemporaryDirectory() as home:
        env = dict(os.environ, XDG_DATA_HOME=home, FLOAT_UPDATES="off")
        float_ = subprocess.Popen([sys.argv[1], f"http://127.0.0.1:{server.server_port}/"], env=env)
        try:
            wait("ready")
            time.sleep(1)
            press('keystroke "hello"')
            wait("hello")
            press('keystroke "a" using command down')
            press('keystroke "c" using command down')
            press("key code 124")
            time.sleep(0.5)
            press('keystroke "v" using command down')
            wait("hellohello")
            press("key code 123 using command down")
            press('keystroke "1"')
            wait("1hellohello")
            press('keystroke "q" using command down')
            if float_.wait(20) != 0:
                raise SystemExit(f"It ended with {float_.returncode}")
            print("ok: it quits")
        finally:
            if float_.poll() is None:
                float_.terminate()


main()
