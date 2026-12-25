// Windows in other processes: pages of other sites in frames, the page around this one, and windows
// that this one has opened. They go by an address, and all they can do for each other is to pass
// messages. The keeper says who has sent one; nobody can speak for another.

/** Where this window stands: its own address, those of its parent, its top and its opener, its name, and some words on what it may do. */
const family = (() => { const l = $.family(); return { own: l[0] ?? "", parent: l[1] ?? "", top: l[2] ?? "", opener: l[3] ?? "", name: l[4] ?? "", may: new Set((l[5] ?? "").split(" ")) }; })();
/** Whether this page belongs to no site: a frame that its page has shut in, or one written into an address. */
const nobody = family.may.has("nobody");
/** The iframes whose pages are elsewhere, by number and by address. */
const farOf = new Map(), farAt = new Map();
let farIds = 0;
const farWindows = new Map();
const forbid = () => oops("SecurityError", "This window belongs to another site.");
/** A window elsewhere, as much of it as other sites get to see. */
const farWindow = (addr) => {
  if (farWindows.has(addr)) return farWindows.get(addr);
  const s = { addr, closed: false }, post = Object.freeze(function postMessage(v, to = undefined, moved = undefined) { need(arguments, 1, "postMessage"); postFar(addr, v, to, moved); });
  const steer = (u) => { const p = $.url(str(u), baseOf(document), document.characterSet); if (!p) oops("SyntaxError", `'${u}' is not a valid address.`); steerFar(addr, p[0]); };
  const place = new Proxy(Object.create(null), { get(o, k) { if (k === "replace") return (u) => steer(u); if (typeof k === "symbol" || k === "then") return undefined; return forbid(); }, set(o, k, v) { if (k !== "href") forbid(); steer(v); return true; }, has: forbid, ownKeys: forbid, getPrototypeOf: () => null, setPrototypeOf: () => false, defineProperty: forbid, deleteProperty: forbid, getOwnPropertyDescriptor: forbid });
  const fns = { postMessage: post, close: () => { $.kin("close", [addr], [], []); }, focus: () => { $.kin("focus", [addr], [], []); }, blur: () => { } };
  const w = new Proxy(Object.create(null), {
    get(o, k) {
      if (Object.hasOwn(fns, k)) return fns[k];
      switch (k) {
        case "window": case "self": case "frames": return w; case "closed": return s.closed; case "length": return 0; case "location": return place; case "opener": return null;
        case "parent": return addr === family.parent && family.parent !== family.top ? farWindow(family.top) : w; case "top": return addr === family.parent ? farWindow(family.top) : w;
        case "then": case Symbol.toStringTag: case Symbol.hasInstance: case Symbol.isConcatSpreadable: return undefined;
      }
      return forbid();
    },
    set(o, k, v) { if (k !== "location") forbid(); steer(v); return true; },
    has(o, k) { if (/^(window|self|frames|closed|length|location|opener|parent|top|postMessage|close|focus|blur)$/.test(String(k))) return true; if (k === "then" || typeof k === "symbol") return false; return forbid(); },
    ownKeys: () => [], getOwnPropertyDescriptor(o, k) { if (k === "then" || typeof k === "symbol") return undefined; return forbid(); }, getPrototypeOf: () => null, setPrototypeOf: (o, p) => p === null, isExtensible: () => true, preventExtensions: () => false, defineProperty: forbid, deleteProperty: forbid,
  });
  farWindows.set(addr, w); own.set(w, s);
  return w;
};
const postFar = (addr, v, to, moved) => {
  let list = []; if (isObj(to)) { list = movedIn(to); to = to.targetOrigin; } else list = movedIn(moved);
  to = to === undefined ? "/" : str(to);
  if (to !== "*") { to = to === "/" ? window.origin : $.url(to)?.[10]; if (!to) oops("SyntaxError", "The target is not an origin."); }
  sendOut(addr, "", packUp(v, list), to);
};
const steerFar = (addr, url, method = "GET", body = "", type = "", policy = "") => { $.kin("steer", [addr, method, url, type, policy], [], [whole_(bytesOf(body))]); };
/** The window that a message has come from. */
const sourceAt = (addr) => { const e = farAt.get(addr); return e?.isConnected ? frameOf(e).window : farWindow(addr); };

// Frames

/** The document whose script is asking. */
const docAtWork = () => { const w = $.caller(); return w !== window && own.get(w)?.frameOf ? own.get(own.get(w).frameOf).frame?.document ?? document : document; };
/** What a frame may do, in words for the keeper; nothing when its page hasn't said. */
const reins = (e) => { const v = e.getAttribute("sandbox"); if (v === null) return ""; return "sandbox " + lower(v).split(/[\t\n\f\r ]+/).filter((w) => /^allow-[a-z-]+$/.test(w)).join(" "); };
/** How a document in this process is shut in, by its own frame or those around it. */
const heldIn = (d) => { let out = ""; while (d && d !== document) { const w = d.defaultView, e = w && own.get(w)?.frameOf; if (!e) break; const r = reins(e); if (r) out = out ? out.split(" ").filter((x) => r.split(" ").includes(x)).join(" ") : r; d = docOf(e); } return out; };
const shutIn = (e) => { const r = reins(e); return nobody || r !== "" && !/ allow-same-origin( |$)/.test(r); };
/** Has the keeper see to a frame's address. The page only gets to see what is of its own site; the rest gets a process of its own. */
const fetchFrame = (e, method, url, type, body, given, f, done) => {
  const s = of(e), id = s.farId ??= ++farIds;
  farOf.set(id, e); s.answered = f; s.arrived = done;
  $.kin("frame", [method, url, type, policyOf(e), e.name, reins(e), document.URL, guardMark(docOf(e), "frame-src", url, e)[1] ?? "", ...$.guard("words", docOf(e))], [id, given ? 1 : 0], [whole_(bytesOf(body))]);
};
const goneFar = (id) => { const e = farOf.get(id); farOf.delete(id); if (!e) return; const s = of(e); farAt.delete(s.frame?.away); $.kin("gone", [], [id], []); if (s.frame) s.frame.away = ""; s.farId = undefined; $.call($.stranger, e, 0); };
const sweepFar = () => { for (const [id, e] of farOf) if (!e.isConnected) goneFar(id); };
/** The frame under a place that has its page elsewhere, and where that place is in it. */
const farUnder = (x, y) => { if (!farAt.size) return null; const e = $.at(x, y); if (e?.localName !== "iframe" || !of(e).frame?.away) return null; return e; };
const placeIn = (e, x, y) => { const r = rectOf(e), n = (k) => parseFloat($.call($.style, e, k)) || 0; return [x - r.left - n("border-left-width") - n("padding-left"), y - r.top - n("border-top-width") - n("padding-top")]; };
let farHeld = null, farOver = null;
const tellFar = (e, what, nums, words = []) => { $.kin("input", [what, ...words], [of(e).farId, ...nums], []); };
/** Passes on what the user does in a frame whose page is elsewhere. */
const passOn = (what, a) => {
  if (!farAt.size) return false;
  if (what === "key" || what === "keyUp" || what === "paste") {
    if (focused?.localName !== "iframe" || !of(focused).frame?.away) return false;
    if (what === "paste") tellFar(focused, what, [], [a[0]]); else tellFar(focused, what, [a[0], a[1]], [a[2], a[3], a[4] ?? ""]);
    return true;
  }
  if (what === "leave") { if (farOver) tellFar(farOver, "leave", []); farOver = null; return false; }
  if (!/^(move|down|up|wheel)$/.test(what)) return false;
  const e = farHeld?.isConnected ? farHeld : farUnder(a[0], a[1]);
  if (farOver && farOver !== e) { if (farOver.isConnected) tellFar(farOver, "leave", []); farOver = null; }
  if (!e) return false;
  if (what === "wheel") { const v = of(e).view_; if (!v || (a[3] === 0 || (a[3] < 0 ? v.y <= 0 : v.y + v.h >= v.tall - 1)) && (a[2] === 0 || (a[2] < 0 ? v.x <= 0 : v.x + v.w >= v.wide - 1))) return false; }
  if (what === "move" && farOver !== e) hooks.move(a[0], a[1], 0, {});
  farOver = e;
  if (what === "down") { farHeld = e; if (focused !== e) setFocus(e, { preventScroll: true }); } else if (what === "up") farHeld = null;
  tellFar(e, what, [...placeIn(e, a[0], a[1]), ...a.slice(2)]);
  return true;
};

// Windows that this one opens

/** Those that go by a name. */
const popups = new Map();
let touchedAt = -1e9, activeAt = -1e9;
const openWindow = (u = "", name = "", features = "") => {
  u = str(u); name = str(name ?? ""); features = lower(str(features ?? ""));
  const url = u === "" ? "about:blank" : $.url(u, baseOf(document), document.characterSet)?.[0] ?? oops("SyntaxError", `'${u}' is not a valid address.`), key = lower(name);
  const has = (w) => { const m = new RegExp(`(?:^|[\\s,])${w}(?:\\s*=\\s*([^\\s,]*))?(?=$|[\\s,])`).exec(features); return !!m && !/^(0|no|false)$/.test(m[1] ?? "yes"); }, bare = has("noreferrer"), lone = bare || has("noopener");
  if (key === "_self" || key === "_parent" || key === "_top") { if (u !== "") navigate(document.documentElement, key, url); return key === "_self" ? window : window[key.slice(1)]; }
  if (name && key !== "_blank") {
    const e = $.call($.queryAll, document, "iframe").find((e) => e.name === name); if (e) { if (u !== "") goFrame(e, url); return e.contentWindow; }
    const w = popups.get(name); if (w && !own.get(w).closed) { if (u !== "") steerFar(own.get(w).addr, url); return lone ? null : w; }
  }
  if (/^javascript:/.test(url)) return null;
  const held = heldIn(docAtWork());
  if (family.may.has("sandbox") && !family.may.has("allow-popups") || held && !held.split(" ").includes("allow-popups")) { $.log(`${url} was not opened: this frame may not open windows`); return null; }
  if (lone || !$.far()) { useUp(); $.go(url, "GET", "", "", false, true, bare ? "no-referrer" : ""); return null; }
  if (family.may.has("sandbox") && !family.may.has("allow-popups") || !family.may.has("popups") && $.clock() - activeAt > 5000) { $.log(`${url} was not opened: nobody asked for a window`); return null; }
  useUp();
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
  $.kin("open", [id, url, key === "_blank" ? "" : name, $.manners()[0], held.split(" ").includes("allow-popups-to-escape-sandbox") ? "" : held], [], []);
  const w = farWindow(`${family.own.replace("/", "_")}.${id}/1`);
  if (name && key !== "_blank") popups.set(name, w);
  return w;
};

/** What the keeper passes on, from windows elsewhere or about them. */
const kin = (what, words, nums, parts) => {
  const e = nums.length ? farOf.get(nums[0]) : null, s = e && of(e);
  switch (what) {
    case "post": { const [from, origin, key, text] = words, m = comeIn(from, text, parts), door = doors.get(`${from}:${key}`); if (door) deliver(door, m); else if (key === "" && !$.worker()) handOver(window, m, { origin, source: sourceAt(from) }); return; }
    case "answer": { if (!s?.answered) return; const f = s.answered; if (s.frame) { farAt.delete(s.frame.away); s.frame.away = ""; } $.call($.stranger, e, 0); f(nums[1] === 0 ? { ok: false, why: words[1] ?? "" } : { ok: true, status: nums[1], url: words[0], headers: words.slice(1), bytes: parts[0] }); return; }
    case "away": { if (!s) return; const f = frameOf(e); if (!f) return; farAt.delete(f.away); f.away = words[0]; farAt.set(words[0], e); s.view_ = null; f.document = frameDoc("", "text/html", "about:blank", f.window); $.call($.setFrame, e, null, ""); $.call($.stranger, e, nums[0]); return; }
    case "breach": $.guard("told", document, words[0]); breached(); return;
    case "loaded": { if (!s?.arrived) return; s.arrived(); return; }
    case "view": if (s) s.view_ = { y: nums[1], tall: nums[2], x: nums[3], wide: nums[4], w: nums[5], h: nums[6] }; return;
    case "cursor": if (s) s.cursor_ = words[0]; return;
    case "menu": if (s) { const r = rectOf(e), o = placeIn(e, 0, 0); farMenu = { id: nums[0], list: [nums[1] - o[0], nums[2] - o[1], nums[3], nums[4], nums[5], ...words] }; } return;
    case "context": if (s) { const o = placeIn(e, 0, 0); asked = [nums[1] - o[0], nums[2] - o[1], words[0], words[1]]; } return;
    case "closed": { const w = farWindows.get(words[0]); if (w) own.get(w).closed = true; return; }
    case "storage": {
      const [url, ...l] = words, a = areas.local, was = a.map, now = []; for (let i = 0; i < l.length; i += 2) now.push([l[i], l[i + 1]]); a.fill(now);
      if (was.size && !a.map.size) { tellKept(a, null, null, null, url, null); return; }
      for (const [k, v] of was) if (!a.map.has(k)) tellKept(a, k, v, null, url, null); for (const [k, v] of a.map) if (was.get(k) !== v) tellKept(a, k, was.get(k) ?? null, v, url, null); return; }
    case "channel": { const m = comeIn("", words[1], parts); for (const c of channels) if (c.name === words[0]) queueTask(() => { if (channels.has(c)) handOver(c, m, { origin: window.origin }); }); return; }
    case "files": filesPicked(words, nums, parts); return;
    case "blur": if (focused) setFocus(null); return;
  }
};
let farMenu = null, farChoice = 0;
