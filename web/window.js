// The window

let stage = "loading", running = null, timeOrigin = $.clock();
const document = $.document();
of(document).parser = { sync: true, held: 0, closed: true, blocked: null, late: [], over: false };
const queueTask = (f, ms = 0) => { if (ms > 0) startTimer(f, ms, [], false); else tasks.push({ id: ++timerId, f, at: $.clock() }); };
const tasks = [];
const byTurn = (a, b) => a.at - b.at || a.id - b.id;
/** The timers whose time has come. A new one waits for the next turn when it was set in this one with no delay. */
const dueTimers = () => { const now = $.clock(); return [...timers.values()].filter((t) => t.at <= now).sort(byTurn); };
let newTimer = false;

// Timers

const timers = new Map();
let timerId = 0, nesting = 0;
const startTimer = (f, ms, args, again) => {
  if (f === null) return 0;
  ms = Math.max(0, Number(ms) || 0);
  if (nesting > 4 && ms < 4) ms = 4;
  const id = ++timerId;
  timers.set(id, { id, f, args, at: $.clock() + ms, every: again ? Math.max(ms, 1) : -1, level: nesting + 1 }); if (tasks.length) newTimer = true;
  return id;
};
const timed = (f) => { if (typeof f === "function") return f; f = str(f); const w = $.caller(), d = docAtWork(); if (rules()) { const ok = $.guard("eval", d, f); breached(); if (!ok) return null; } return () => { $.run(f, "", own.get(w)?.frameOf ? w : window); }; };
let frames = [], frameId = 0;
const idle = [];
/** Runs what is due, answering how many milliseconds remain until the next, or -1 for never. */
const tick = (paint) => {
  if (closing) return -1;
  const until = $.clock() + 8;
  let due = dueTimers(), at = 0;
  // What the browser itself has put off goes in turn with the page's timers, but as much of it as
  // there is time for: a chain of small steps shouldn't take a turn for each.
  while ($.clock() <= until || at < due.length) {
    if (newTimer) { newTimer = false; due = due.slice(at).concat(dueTimers().filter((t) => !due.includes(t))).sort(byTurn); at = 0; }
    const x = tasks[0], t = due[at];
    if (x && (!t || byTurn(x, t) < 0)) { tasks.shift(); nesting = 0; guard(x.f, window); $.jobs(); if (closing) return -1; continue; }
    if (!t) break;
    at++;
    if (!timers.has(t.id)) continue;
    if (t.every < 0) timers.delete(t.id); else t.at = Math.max($.clock(), t.at) + t.every;
    nesting = t.level;
    guard(t.f, window, ...t.args);
    $.jobs();
    nesting = 0;
  }
  if (paint) {
    sizeFrames();
    moveOn();
    const list = frames;
    frames = [];
    for (const x of list) if (!x.gone) { guard(x.f, window, frameTime); $.jobs(); }
    look();
  }
  showChosen();
  if (timers.size === 0 && !tasks.length && idle.length) { const x = idle.shift(); guard(x.f, window, { didTimeout: false, timeRemaining: () => 40 }); $.jobs(); }
  if (tasks.length) return -5;
  if (frames.length || idle.length) return 0;
  let next = motionWait();
  for (const t of timers.values()) { const d = Math.max(0, t.at - $.clock()); if (next < 0 || d < next) next = d; }
  return next;
};

// Addresses

class URL {
  constructor(text, base = undefined) { need(arguments, 1, "URL"); const p = $.url(str(text), base === undefined ? undefined : str(base)); if (!p) throw new TypeError(`Failed to construct 'URL': Invalid URL`); of(this).p = p; }
  static canParse(text, base = undefined) { return $.url(str(text), base === undefined ? undefined : str(base)) !== null; }
  static parse(text, base = undefined) { return URL.canParse(text, base) ? new URL(text, base) : null; }
  static createObjectURL(b) { const id = `blob:${location.origin}/${crypto.randomUUID()}`; blobs.set(id, b); if (b instanceof Blob) $.keepBlob(id, of(b).bytes, b.type); return id; }
  static revokeObjectURL(id) { id = str(id); if (blobs.delete(id)) $.keepBlob(id, null, ""); }
  get href() { return of(this).p[0]; } set href(v) { const p = $.url(str(v)); if (!p) throw new TypeError("Invalid URL"); of(this).p = p; refreshQuery(this); }
  get origin() { return of(this).p[10]; }
  get protocol() { return of(this).p[1]; } set protocol(v) { change(this, 1, v); }
  get username() { return of(this).p[2]; } set username(v) { change(this, 2, v); }
  get password() { return of(this).p[3]; } set password(v) { change(this, 3, v); }
  get host() { return of(this).p[4]; } set host(v) { change(this, 4, v); }
  get hostname() { return of(this).p[5]; } set hostname(v) { change(this, 5, v); }
  get port() { return of(this).p[6]; } set port(v) { change(this, 6, v); }
  get pathname() { return of(this).p[7]; } set pathname(v) { change(this, 7, v); }
  get search() { return of(this).p[8]; } set search(v) { change(this, 8, v); refreshQuery(this); }
  get hash() { return of(this).p[9]; } set hash(v) { change(this, 9, v); }
  get searchParams() { const s = of(this); if (!s.query) { s.query = new URLSearchParams(s.p[8]); of(s.query).url = this; } return s.query; }
  toString() { return this.href; } toJSON() { return this.href; }
}
const blobs = new Map();
const change = (u, i, v) => { of(u).p = $.urlWith(of(u).p[0], i, str(v)); };
const refreshQuery = (u) => { const q = of(u).query; if (q) of(q).list = fromQuery(of(u).p[8]); };
const unplus = (s) => { const b = []; s = s.replace(/\+/g, " "); if (!s.includes("%")) return s; return s.replace(/(?:%[\da-f]{2})+/gi, (m) => { const l = new Uint8Array(m.length / 3); for (let i = 0; i < l.length; i++) l[i] = parseInt(m.slice(i * 3 + 1, i * 3 + 3), 16); return $.bytes(l.buffer); }); };
const fromQuery = (s) => { s = str(s); if (s.startsWith("?")) s = s.slice(1); return s.split("&").filter((x) => x).map((x) => { const i = x.indexOf("="); return i < 0 ? [unplus(x), ""] : [unplus(x.slice(0, i)), unplus(x.slice(i + 1))]; }); };
const formText = (s) => encodeURIComponent(s.toWellFormed()).replace(/%20/g, "+").replace(/[!'()~]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
class URLSearchParams {
  constructor(init = "") { const s = of(this); if (isObj(init)) { if (init[Symbol.iterator]) s.list = Array.from(init, (p) => { p = [...p]; if (p.length !== 2) throw new TypeError("Each pair must have a name and a value"); return p.map(str); }); else s.list = Reflect.ownKeys(init).filter((k) => typeof k === "string" && Object.getOwnPropertyDescriptor(init, k)?.enumerable).map((k) => [k, str(init[k])]); } else s.list = fromQuery(init); }
  get size() { return of(this).list.length; }
  append(k, v) { need(arguments, 2, "append"); of(this).list.push([str(k), str(v)]); this_(this); }
  delete(k, v = undefined) { need(arguments, 1, "delete"); k = str(k); of(this).list = of(this).list.filter((p) => p[0] !== k || v !== undefined && p[1] !== str(v)); this_(this); }
  get(k) { need(arguments, 1, "get"); k = str(k); return of(this).list.find((p) => p[0] === k)?.[1] ?? null; }
  getAll(k) { k = str(k); return of(this).list.filter((p) => p[0] === k).map((p) => p[1]); }
  has(k, v = undefined) { k = str(k); return of(this).list.some((p) => p[0] === k && (v === undefined || p[1] === str(v))); }
  set(k, v) { need(arguments, 2, "set"); k = str(k); const l = of(this).list, i = l.findIndex((p) => p[0] === k); if (i < 0) l.push([k, str(v)]); else { l[i] = [k, str(v)]; of(this).list = l.filter((p, j) => j <= i || p[0] !== k); } this_(this); }
  sort() { of(this).list.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); this_(this); }
  toString() { return of(this).list.map(([k, v]) => `${formText(k)}=${formText(v)}`).join("&"); }
}
const this_ = (q) => { const u = of(q).url; if (u) { const t = q.toString(); change(u, 8, t ? "?" + t : ""); } };
pairs(URLSearchParams, (o) => of(o).list);
expose(URL, URLSearchParams);
$.hide(window, "webkitURL", URL, 5);

// Where we are

class Location { }
const location = Object.create(Location.prototype), here = () => new URL($.pageUrl());
{
  const d = (get, set) => ({ get, set, enumerable: true, configurable: false });
  const part = (k) => d(() => here()[k], (v) => { const u = here(); u[k] = v; goTo(u.href, false); });
  Object.defineProperties(location, {
    href: d(() => $.pageUrl(), (v) => goTo(v, false)), origin: d(() => here().origin, undefined),
    protocol: part("protocol"), host: part("host"), hostname: part("hostname"), port: part("port"), pathname: part("pathname"), search: part("search"), hash: part("hash"),
    assign: { value: function assign(v) { goTo(v, false); }, enumerable: true }, replace: { value: function replace(v) { goTo(v, true); }, enumerable: true }, reload: { value: function reload() { $.go($.pageUrl(), "GET", "", "", true); }, enumerable: true },
    toString: { value: function toString() { return $.pageUrl(); }, enumerable: true }, ancestorOrigins: { value: Object.assign([], { contains() { return false; } }), enumerable: true },
  });
}
/** What an element says about referrers, if it makes sense. */
const policyOf = (e) => { const v = lower(e.getAttribute("referrerpolicy") ?? ""); return CHOICES.referrerPolicy.includes(v) ? v : ""; };
const markFrom = (e) => { const v = policyOf(e); return v ? ["float-policy", v] : []; };
const goTo = (to, replacing, policy = "") => {
  const p = $.url(str(to), baseOf(document), document.characterSet);
  if (!p) oops("SyntaxError", `'${to}' is not a valid address.`);
  if (p[1] === "javascript:") { const r = runAddress(p[0], window); if (r !== undefined) queueTask(() => { document.open(); document.write(r); document.close(); }); return; }
  const now = $.pageUrl(), strip = (u) => u.replace(/#.*$/, "");
  if (strip(p[0]) === strip(now) && p[0].includes("#")) {
    if (p[0] === now) { toFragment(); return; }
    entries.splice(place_ + (replacing ? 0 : 1), Infinity, { state: null, url: p[0] });
    place_ = entries.length - 1;
    $.pageUrl(p[0]);
    $.moved(p[0], replacing, "null");
    toFragment();
    queueTask(() => { fire(window, "popstate", { state: null }, PopStateEvent); fire(window, "hashchange", { oldURL: now, newURL: p[0] }, HashChangeEvent); });
    return;
  }
  $.go(p[0], "GET", "", "", !!replacing, false, policy);
};
/** Brings the fragment's element into view. */
const toFragment = () => {
  const h = here().hash.slice(1);
  $.target(h);
  if (h === "") return;
  let id = h; try { id = decodeURIComponent(h); } catch { }
  const e = $.call($.byId, document, h) ?? $.call($.byId, document, id) ?? $.call($.queryAll, document, "a[name]").find((a) => a.name === id);
  if (e) { for (let d = e.closest("details:not([open])"); d; d = d.parentElement?.closest("details:not([open])")) d.open = true; reveal(e, "start"); } else if (lower(id) === "top") window.scrollTo(0, 0);
};
const entries = [{ state: null, url: $.pageUrl() }];
let place_ = 0, stopsBefore = 0;
class History {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return stopsBefore + entries.length; } get state() { return entries[place_].state; } get scrollRestoration() { return of(this).restore ?? "auto"; } set scrollRestoration(v) { of(this).restore = v; }
  pushState(state, _, url = null) { enter(state, url, false); } replaceState(state, _, url = null) { enter(state, url, true); }
  go(n = 0) { n = whole(n); if (n === 0) { location.reload(); return; } $.travel(n); }
  back() { this.go(-1); } forward() { this.go(1); }
}
const enter = (state, url, replacing) => {
  state = unpack(packUp(state, [], true)).data;
  let to = $.pageUrl();
  if (url !== null && url !== undefined) { const p = $.url(str(url), baseOf(document), document.characterSet); if (!p || p[10] !== here().origin || p[10] === "null" && p[0].replace(/[?#].*/, "") !== to.replace(/[?#].*/, "")) oops("SecurityError", `'${url}' is on another site.`); to = p[0]; }
  if (replacing) entries[place_] = { state, url: to }; else { entries.splice(place_ + 1, Infinity, { state, url: to }); place_++; }
  $.pageUrl(to);
  let kept = "null"; try { kept = JSON.stringify(state) ?? "null"; } catch { }
  $.moved(to, replacing, kept);
};
const history = new History(own);

// Bytes and text

const base64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const base64Bytes = (s) => { const b = $.unbase64(s); return new Uint8Array(b); };
const bytesOf = (v) => { if (v instanceof ArrayBuffer) return new Uint8Array(v); if (ArrayBuffer.isView(v)) return new Uint8Array(v.buffer, v.byteOffset, v.byteLength); return new Uint8Array($.bytes(str(v).toWellFormed())); };
const joinBytes = (list) => { let n = 0; for (const b of list) n += b.length; const out = new Uint8Array(n); n = 0; for (const b of list) { out.set(b, n); n += b.length; } return out; };
const whole_ = (u) => u.byteOffset === 0 && u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer;
class TextEncoder { get encoding() { return "utf-8"; } encode(s = "") { return new Uint8Array($.bytes(str(s).toWellFormed())); } encodeInto(s, to) {
    if (!(to instanceof Uint8Array)) throw new TypeError("The destination is not a Uint8Array");
    s = str(s).toWellFormed();
    // No more than three bytes come from one unit, and no fewer than one.
    const b = this.encode(s.length > to.length ? s.slice(0, to.length + 1).toWellFormed() : s);
    let n = Math.min(b.length, to.length), read = 0;
    if (n < b.length) while (n > 0 && (b[n] & 0xc0) === 0x80) n--;
    to.set(n < b.length ? b.subarray(0, n) : b);
    for (let i = 0; i < n; i++) if ((b[i] & 0xc0) !== 0x80) read += b[i] >= 0xf0 ? 2 : 1;
    return { read, written: n };
  } }
class TextDecoder {
  constructor(label = "utf-8", o = {}) { const e = $.charset("named", str(label)); if (!e || e === "replacement") throw new RangeError(`The encoding '${label}' is not supported`); Object.assign(of(this), { e, fatal: !!o?.fatal, bom: !!o?.ignoreBOM, rest: null, begun: false }); }
  get encoding() { need_(this, TextDecoder); return lower(of(this).e); } get fatal() { return of(this).fatal; } get ignoreBOM() { return of(this).bom; }
  decode(v = undefined, o = {}) {
    const s = of(this), more = !!o?.stream;
    let b = v === undefined ? new Uint8Array(0) : bytesOf(v);
    if (s.rest) { b = joinBytes([s.rest, b]); s.rest = null; }
    let [t, bad, used] = $.charset("decode", s.e, whole_(b), more);
    if (bad && s.fatal) { s.begun = false; throw new TypeError("The bytes are not valid text"); }
    if (used < b.length) s.rest = b.slice(used);
    if (!s.begun && t !== "") { s.begun = true; if (!s.bom && t[0] === "\ufeff" && s.e.startsWith("UTF")) t = t.slice(1); }
    if (!more) { s.begun = false; s.rest = null; }
    return t;
  }
}
const need_ = (o, C) => { if (!(o instanceof C)) throw new TypeError("Illegal invocation"); };
/** The text of something fetched: a mark at its start wins, then its header, then `other`. */
const textIn = (bytes, kind, other = "UTF-8") => { const b = whole_(bytesOf(bytes)); return $.charset("decode", $.charset("sniff", b, /charset/i.test(kind) ? kind : "x/x", other), b, false)[0].replace(/^\ufeff/, ""); };
class Blob {
  constructor(parts = [], o = {}) { if (!isObj(parts) || !parts[Symbol.iterator]) throw new TypeError("The parts are not a list"); of(this).bytes = whole_(joinBytes(Array.from(parts, (p) => p instanceof Blob ? new Uint8Array(of(p).bytes) : bytesOf(p)))); const t = o?.type === undefined ? "" : str(o.type); of(this).type = /[^\x20-\x7e]/.test(t) ? "" : lower(t); }
  get size() { return of(this).bytes.byteLength; } get type() { return of(this).type; }
  slice(a = 0, b = this.size, type = "") { return new Blob([of(this).bytes.slice(a, b)], { type }); }
  text() { return Promise.resolve($.bytes(of(this).bytes)); } arrayBuffer() { return Promise.resolve(of(this).bytes.slice(0)); } bytes() { return Promise.resolve(new Uint8Array(of(this).bytes.slice(0))); } stream() { return streamOf(() => new Uint8Array(of(this).bytes)); }
}
class File extends Blob { constructor(parts, name, o = {}) { need(arguments, 2, "File"); super(parts, o); of(this).name = str(name); of(this).date = o?.lastModified ?? Date.now(); } get name() { return of(this).name; } get lastModified() { return of(this).date; } get webkitRelativePath() { return of(this).path ?? ""; } }
class FileList { item(i) { return this[i] ?? null; } }
$.hide(FileList.prototype, Symbol.iterator, Array.prototype.values, 5);
const fileList = (l) => { const f = Object.create(FileList.prototype); l.forEach((x, i) => { f[i] = x; }); return $.hide(f, "length", l.length, 1), f; };
class FileReader extends EventTarget {
  get readyState() { return of(this).state ?? 0; } get result() { return of(this).result ?? null; } get error() { return null; }
  readAsText(b) { readFile(this, b, (x) => $.bytes(x)); } readAsArrayBuffer(b) { readFile(this, b, (x) => x.slice(0)); } readAsBinaryString(b) { readFile(this, b, (x) => { let s = ""; for (const c of new Uint8Array(x)) s += String.fromCharCode(c); return s; }); } readAsDataURL(b) { readFile(this, b, (x) => `data:${b.type || "application/octet-stream"};base64,${$.base64(x)}`); }
  abort() { of(this).turn = {}; }
}
const readFile = (r, b, f) => { if (!(b instanceof Blob)) throw new TypeError("The argument is not a Blob"); const s = of(r), turn = s.turn = {}; s.state = 1; queueTask(() => { if (s.turn !== turn) return; fire(r, "loadstart", {}, ProgressEvent); s.result = f(of(b).bytes); s.state = 2; const init = { lengthComputable: true, loaded: b.size, total: b.size }; fire(r, "progress", init, ProgressEvent); fire(r, "load", init, ProgressEvent); fire(r, "loadend", init, ProgressEvent); }); };
constants(FileReader, { EMPTY: 0, LOADING: 1, DONE: 2 });
handlers(FileReader.prototype, ["loadstart", "progress", "load", "abort", "error", "loadend"]);
class FormData {
  constructor(form = undefined, by = undefined) {
    of(this).list = []; if (form === undefined) return; if (!(form instanceof HTMLFormElement)) throw new TypeError("The argument is not a form");
    if (by !== undefined && by !== null) { if (!(by instanceof HTMLElement)) throw new TypeError("The submitter is not an element"); if (!submits(by)) throw new TypeError("The submitter doesn't submit anything"); if (by.form !== form) oops("NotFoundError", "The submitter belongs to another form."); }
    const l = formEntries(form, by ?? undefined); if (l === null) oops("InvalidStateError", "The form is being read already."); of(this).list = l;
  }
  append(k, v, name = undefined) { of(this).list.push([str(k), entry(v, name)]); } delete(k) { of(this).list = of(this).list.filter((p) => p[0] !== str(k)); }
  get(k) { return of(this).list.find((p) => p[0] === str(k))?.[1] ?? null; } getAll(k) { return of(this).list.filter((p) => p[0] === str(k)).map((p) => p[1]); } has(k) { return of(this).list.some((p) => p[0] === str(k)); }
  set(k, v, name = undefined) { k = str(k); const l = of(this).list, i = l.findIndex((p) => p[0] === k); if (i < 0) l.push([k, entry(v, name)]); else { l[i] = [k, entry(v, name)]; of(this).list = l.filter((p, j) => j <= i || p[0] !== k); } }
}
const entry = (v, name) => { if (v instanceof Blob) return v instanceof File && name === undefined ? v : new File([v], name === undefined ? "blob" : str(name).toWellFormed(), { type: v.type, ...(v instanceof File ? { lastModified: v.lastModified } : {}) }); if (name !== undefined) throw new TypeError("Only a file has a name"); return str(v).toWellFormed(); };
pairs(FormData, (o) => of(o).list);
const submits = (e) => e.localName === "button" ? e.type === "submit" : e.localName === "input" && (e.type === "submit" || e.type === "image");
/** What a form holds, once its page has had a say; nothing while that is already going on. */
const formEntries = (form, by, charset = undefined) => {
  const s = of(form); if (s.reading) return null; s.reading = true;
  try { const d = new FormData(); of(d).list = entriesOf(form, by, charset).map(([k, v]) => [str(k).toWellFormed(), v instanceof Blob ? v : str(v).toWellFormed()]); fire(form, "formdata", { bubbles: true, formData: d }, FormDataEvent); return [...of(d).list]; } finally { s.reading = false; }
};
/** Line ends as forms send them. */
const crlf = (v) => typeof v === "string" ? v.replace(/\r\n?|\n/g, "\r\n") : v;
const multipart = (data, charset = "UTF-8") => { const mark = "----FloatFormBoundary" + crypto.randomUUID().replace(/-/g, "").slice(0, 16), out = [], q = (s) => s.replace(/"/g, "%22").replace(/\r/g, "%0D").replace(/\n/g, "%0A"), bytesOf = (t) => /^UTF-/.test(charset) ? new TextEncoder().encode(t) : new Uint8Array($.charset("encode", charset, t)); for (let [k, v] of data) { k = crlf(k); v = crlf(v); out.push(bytesOf(`--${mark}\r\nContent-Disposition: form-data; name="${q(k)}"${typeof v === "string" ? "" : `; filename="${q(v.name)}"\r\nContent-Type: ${v.type || "application/octet-stream"}`}\r\n\r\n`), typeof v === "string" ? bytesOf(v) : new Uint8Array(of(v).bytes), bytesOf("\r\n")); } out.push(bytesOf(`--${mark}--\r\n`)); return [whole_(joinBytes(out)), mark]; };
expose(TextEncoder, TextDecoder, Blob, File, FileList, FileReader, FormData);

// Fetching

let askId = 0;
const asks = new Map();
/** Sends a request whose answer `x` hears in parts: `head`, `piece` and then `over`, with what went wrong if anything did. */
const askParts = (method, url, headers, body, x, script = true) => { const id = ++askId; asks.set(id, x); $.ask(id, method, url, headers, body, script); return id; };
/** Sends a request and hands over the answer once all of it is here. */
const ask = (method, url, headers, body, f, script = true, holds = true) => {
  let a; const list = [];
  return askParts(method, url, headers, body, { holds, head(h) { if (h.ok) a = h; else f(h); }, piece(b) { list.push(new Uint8Array(b)); }, over(why) { if (why) { f({ ok: false, why }); return; } a.bytes = whole_(list.length === 1 ? list[0] : joinBytes(list)); f(a); } }, script);
};
/** Sends a request and has everything stand still until its answer is here. */
/** Shows the user something and waits for what they say to it. Without a window, the console has to do. */
const askUser = (kind, text, given = "") => {
  if (family.may.has("sandbox") && !family.may.has("allow-modals")) return [false, ""];
  const a = $.far() ? $.askNow("ASK", kind, ["given", given], text) : null;
  if (!a) $.log(`[${kind}] ${text}`);
  return a ?? [kind === "confirm" || kind === "prompt" && given !== "", given];
};
const askNow = (method, url, headers, body) => { const a = $.askNow(method, url, headers, body); if (a === null) oops("InvalidAccessError", "Nothing can be waited for here."); const [ok, status, text, at, heads, bytes] = a; return { ok, status, text, url: at, headers: heads, bytes }; };
const dropAsk = (id) => { if (asks.delete(id)) $.drop(id); };
/** The body of an answer, part of which is still to come. */
class Coming { constructor() { this.list = []; this.done = false; this.why = null; this.wake = []; this.id = 0; } }
const comes = (c, b) => { if (b) c.list.push(new Uint8Array(b)); const l = c.wake; c.wake = []; for (const f of l) f(); };
const endComing = (c, why) => { if (c.done) return; c.done = true; c.why = why; comes(c); };
const moreOf = (c) => new Promise((f) => c.wake.push(f));
const allOf = async (c) => { while (!c.done) await moreOf(c); if (c.why) throw c.why; return c.list.length === 1 ? c.list[0].slice().buffer : whole_(joinBytes(c.list)); };
const streamComing = (c) => {
  let i = 0; const f = (v) => fine(v);
  const rs = makeByteReadable(() => { }, async () => { const k = rs.control; while (i >= c.list.length && !c.done) await moreOf(c); if (i < c.list.length) { bcEnqueue(k, c.list[i++].slice()); return; } if (c.why) { bcError(k, c.why); return; } bcClose(k); if (k.pending.length) bcRespond(k, 0); }, () => { if (!c.done) dropAsk(c.id); return f(); });
  return rs.self;
};
// Scripts, pictures and other files

const loadLink = (e) => {
  const href = e.href, rel = lower(e.rel);
  if (!href || of(e).got === href || e.hasAttribute("disabled") && /(^|\s)stylesheet(\s|$)/.test(rel)) return;
  if (/(^|\s)(stylesheet)(\s|$)/.test(rel)) { of(e).got = href; if (rules()) { const ok = $.guard("want", docOf(e), "style-src-elem", href, e, !!of(e).was); of(e).was = true; breached(); of(e).refused = !ok; if (!ok) { queueTask(() => fire(e, "error")); return; } } const done = (ok) => fire(e, ok ? "load" : "error"); if ($.sheetText(href) !== null) queueTask(() => done(true)); else (sheets.get(href) ?? sheets.set(href, []).get(href)).push(done); $.wantSheet(href, e); }
  else if (/(^|\s)(preload|modulepreload|prefetch)(\s|$)/.test(rel)) {
    of(e).got = href; const as = lower(e.getAttribute("as") ?? ""), part = rel.includes("modulepreload") || as === "script" ? "script-src-elem" : { font: "font-src", image: "img-src", style: "style-src-elem", fetch: "connect-src", track: "media-src", video: "media-src", audio: "media-src", worker: "worker-src" }[as], ok = !part || mayLoad(docOf(e), part, href, e);
    queueTask(() => fire(e, ok ? "load" : "error"));
  }
};
const sheets = new Map();
const scriptKind = (e) => { const t = lower((e.getAttribute("type") ?? (e.getAttribute("language") ? "text/" + e.getAttribute("language") : "")).trim()); return t === "" || /^(text|application)\/(x-)?(java|ecma|j|live)script(1\.\d)?$/.test(t) ? "classic" : t === "module" ? "module" : t === "importmap" ? "importmap" : ""; };
const execute = (e, text, url) => { const saved = running, w = viewOf(e); running = e; try { $.script(text, url, w)(); } catch (x) { report(x, w); } running = saved; $.jobs(); };
const importMap = (text) => { try { const m = JSON.parse(text), out = []; for (const [k, v] of Object.entries(m.imports ?? {})) out.push(/^(\.{0,2}\/|[a-z]+:)/i.test(k) ? $.url(k, baseOf(document), document.characterSet)?.[0] ?? k : k, $.url(v, baseOf(document), document.characterSet)?.[0] ?? v); $.importMap(out); } catch (x) { report(x); } };
let moduleId = 0;
const runModule = (e, text) => { if (isMuted(docOf(e))) return Promise.resolve(); const read = !!of(e).read, d = docOf(e); if (e.getAttribute("src") === null && !mayHave(d, "script-src-elem", text, e, read)) return Promise.resolve(); if (rules()) $.guard("import", d, "script-src-elem", "", e, read); const src = e.getAttribute("src"), url = src !== null ? e.src : `${baseOf(document).replace(/#.*/, "")}#module-${++moduleId}`; const p = src !== null ? $.module(url) : $.module(url, text); return p.then(() => { if (src !== null) fire(e, "load"); }, (x) => { report(x); if (src !== null) fire(e, "error"); }); };
/** Runs a script a page has put in, once its text is here. */
const runScript = (e) => {
  const s = of(e), src = e.getAttribute("src");
  if (s.started || src === null && e.text === "" || !e.isConnected) return;
  const kind = scriptKind(e);
  if (kind === "") return;
  s.started = true;
  if (kind === "classic" && e.noModule) return;
  if (src === null && kind !== "module" && !mayHave(docOf(e), "script-src-elem", e.text, e)) return;
  if (kind === "importmap") { importMap(e.text); return; }
  if (kind === "module") { runModule(e, e.text); return; }
  if (src === null) { execute(e, e.text, docOf(e).URL); return; }
  if (!e.src || src === "") { queueTask(() => fire(e, "error")); return; }
  loadScript(e, !e.async);
};
let ordered = [];
/** Sends for a script's file, and hands it over if it may run. */
const askScript = (e, url, f) => {
  const heads = headsOf(e, url), cors = !!heads?.includes("cors");
  if (!heads) { queueTask(() => f({ ok: false, headers: [] })); return; }
  ask("GET", url, heads, "", (a) => f(vetScript(e, a, cors)), cors);
};
/** What goes along with the request for a script, or nothing if it may not be loaded. */
const headsOf = (e, url) => {
  const how = e.getAttribute("crossorigin"), cors = how !== null && /^https?:/.test(url);
  if (!mayLoad(docOf(e), "script-src-elem", url, e, !!of(e).read)) return null;
  return ["float-kind", "script", ...guardMark(docOf(e), "script-src-elem", url, e, !!of(e).read), ...markFrom(e), ...(cors ? ["float-mode", "cors", "float-credentials", lower(how) === "use-credentials" ? "include" : "same-origin"] : [])];
};
const vetScript = (e, a, cors) => {
  if (!a.ok) return a;
  const kind = essence(headerIn(a, "content-type")), no = (why) => { $.log(`${a.url} was not run: ${why}`); return { ...a, ok: false }; };
  if (/^(audio|image|video)\//.test(kind) || kind === "text/csv") return no(`it is ${kind}`);
  if (/^\s*nosniff\s*(,|$)/i.test(headerIn(a, "x-content-type-options")) && !/^(text|application)\/(x-)?(java|ecma|j|live)script(1\.\d)?$/.test(kind)) return no(`it says it is ${kind || "nothing"}`);
  const sum = e.getAttribute("integrity"); if (sum && (/^https?:/.test(a.url) && !cors && $.url(a.url)?.[10] !== here().origin || !intact(whole_(bytesOf(a.bytes)), sum))) return no("it is not the file that was meant");
  return a;
};
const loadScript = (e, inOrder) => {
  const x = { e, got: null };
  if (inOrder) ordered.push(x);
  askScript(e, e.src, (a) => {
    x.got = a;
    if (!inOrder) { finishScript(x); return; }
    while (ordered.length && ordered[0].got) finishScript(ordered.shift());
  });
};
const finishScript = ({ e, got }) => { if (!got.ok || got.status >= 400) { fire(e, "error"); return; } execute(e, textIn(got.bytes, headerIn(got, "content-type"), e.getAttribute("charset") && $.charset("named", e.getAttribute("charset")) || docOf(e).characterSet), got.url); fire(e, "load"); };
const headerIn = (a, k) => { for (let i = 0; i < a.headers.length; i += 2) if (lower(a.headers[i]) === k) return a.headers[i + 1]; return ""; };
/** Frames hold a document of their own, whose scripts don't run yet. */
const frameDoc = (text, kind, url, view) => {
  const d = /[\/+]xml\b/.test(kind) ? $.parseDoc(text, kind) : $.parseDoc(/^text\/html/.test(kind) || kind === "" ? text : /^image\//.test(kind) ? `<!doctype html><img src="${url}">` : `<!doctype html><pre>${escapeXml(text)}</pre>`);
  Object.assign(of(d), { url, view, kind: kind || "text/html" });
  return d;
};
/** What a window has before any page script runs. */
let builtins = [];
const freshRegistry = (f) => { const r = new CustomElementRegistry(); of(r).doc = () => f.document; return r; };
const frameOf = (e) => {
  if (!e.isConnected) return null;
  const s = of(e);
  if (s.frame) return s.frame;
  const w = Object.create(EventTarget.prototype), f = s.frame = { window: w, document: null, url: "about:blank" };
  const place = { get href() { if (f.away) forbid(); return f.url; }, set href(v) { goFrame(e, v); }, assign(v) { goFrame(e, v); }, replace(v) { goFrame(e, v); }, reload() { goFrame(e, f.url); }, toString() { return f.url; } };
  ["protocol", "username", "password", "host", "hostname", "port", "pathname", "search", "hash", "origin"].forEach((k) => Object.defineProperty(place, k, { get() { if (f.away) forbid(); try { return new URL(f.url)[k]; } catch { return ""; } }, enumerable: true }));
  Object.defineProperties(w, Object.getOwnPropertyDescriptors({
    get document() { if (f.away) forbid(); return f.document; }, get location() { return place; }, set location(v) { goFrame(e, v); }, get parent() { return viewOf(e); }, get top() { return window.top; }, get frameElement() { if (f.away) forbid(); return e; }, get localStorage() { if (f.away) forbid(); return storageOf(w, "local"); }, get sessionStorage() { if (f.away) forbid(); return storageOf(w, "session"); }, get customElements() { return of(w).registry; }, get self() { return w; }, get window() { return w; }, get frames() { return w; }, get length() { return 0; }, get name() { return e.name; }, get closed() { return !e.isConnected; }, get origin() { if (f.away) forbid(); return window.origin; }, opener: null,
    get innerWidth() { return e.clientWidth; }, get innerHeight() { return e.clientHeight; }, get scrollX() { return $.call($.scrolled, e)[0]; }, get scrollY() { return $.call($.scrolled, e)[1]; }, get pageXOffset() { return $.call($.scrolled, e)[0]; }, get pageYOffset() { return $.call($.scrolled, e)[1]; },
    getSelection() { return f.document.getSelection(); }, addEventListener(...a) { return EventTarget.prototype.addEventListener.apply(w, a); }, removeEventListener(...a) { return EventTarget.prototype.removeEventListener.apply(w, a); }, dispatchEvent(ev) { return EventTarget.prototype.dispatchEvent.call(w, ev); }, postMessage(v, to = undefined, moved = undefined) { need(arguments, 1, "postMessage"); if (f.away) { postFar(f.away, v, to, moved); return; } postTo(w, v, to, moved, () => { try { return new URL(f.url).origin; } catch { return location.origin; } }); }, stop() { }, focus() { }, blur() { }, close() { }, scrollTo(x = 0, y = 0) { const a = $.call($.scrolled, e); if (isObj(x)) { y = x.top ?? a[1]; x = x.left ?? a[0]; } $.call($.scrollBox, e, +x || 0, +y || 0); const b = $.call($.scrolled, e); if (a[0] !== b[0] || a[1] !== b[1]) queueTask(() => { fire(f.document, "scroll", { bubbles: true }); }); }, scroll(x, y) { w.scrollTo(x, y); }, scrollBy(x = 0, y = 0) { const a = $.call($.scrolled, e); if (isObj(x)) { y = x.top ?? 0; x = x.left ?? 0; } w.scrollTo(a[0] + (+x || 0), a[1] + (+y || 0)); },
  }));
  for (const [k, d] of builtins) if (!(k in w)) { if (d.get) Object.defineProperty(w, k, { get: () => window[k], set(v) { Object.defineProperty(w, k, { value: v, writable: true, enumerable: true, configurable: true }); }, configurable: true, enumerable: d.enumerable }); else $.hide(w, k, d.value, 5); }
  handlers(w, [...globalEvents, ...windowEvents]);
  of(w).frameOf = e; framesHere.add(e); f.bare = new Set(Reflect.ownKeys(w));
  of(w).registry = freshRegistry(f);
  f.document = frameDoc("<!doctype html><html><head></head><body></body></html>", "text/html", "about:blank", w);
  guardFrame(f.document, w, docOf(e), null);
  $.call($.flag, f.document, "quirks", true);
  $.call($.setFrame, e, f.document, document.URL);
  return f;
};
/** Puts a document into a frame, runs its scripts one after another and then tells that it is there. */
const fillFrame = (e, text, kind, url, done, charset = "UTF-8", heads = null) => {
  const f = frameOf(e);
  if (!f) return;
  of(f.document).view = null;
  if (f.url !== "about:blank") {
    // Another page gets a window of its own: nothing the last one put there is left.
    const s = of(f.window); s.registry = freshRegistry(f); s.handlers = undefined; s.listeners = undefined; s.kept = undefined;
    for (const k of Reflect.ownKeys(f.window)) if (!f.bare.has(k)) delete f.window[k];
  }
  f.url = url;
  const xml = /[\/+]xml\b/.test(kind), d = f.document = xml ? $.parseDoc(text, kind) : $.nMake(9, "", "", false, null), scripts = !e.sandbox?.length || e.sandbox.contains("allow-scripts");
  Object.assign(of(d), { url, view: f.window, kind: kind || "text/html", stage: "loading", charset, referrer: of(e).cameFrom ?? "" }); of(e).cameFrom = "";
  guardFrame(d, f.window, docOf(e), /^(about|blob):/.test(url) ? null : heads);
  $.call($.setFrame, e, d, /^about:/.test(url) ? document.URL : url);
  of(d).muted = !scripts;
  const p = startParser(d, false, done, scripts);
  if (xml) {
    const list = [...$.call($.queryAll, d, "script")];
    const next = () => { if (of(d).parser !== p) return; const s = list.shift(); if (!s) { finishReading(d, p); return; } p.over = true; if (scripts && !of(s).started && scriptKind(s) === "classic") { of(s).started = true; const src = s.getAttribute("src") ?? s.getAttributeNS("http://www.w3.org/1999/xlink", "href"); if (src !== null) { askScript(s, $.url(src, d.baseURI)?.[0] ?? src, (a) => { finishScript({ e: s, got: a }); next(); }); return; } execute(s, s.text, url); } next(); };
    next();
    return;
  }
  $.call($.pWrite, d, /^text\/html/.test(kind) || kind === "" ? text : /^image\//.test(kind) ? `<!doctype html><img src="${url}">` : `<!doctype html><pre>${escapeXml(text)}</pre>`);
  drive(d);
};
const goFrame = (e, url, method = "GET", body = "", type = "") => {
  const s = of(e), turn = s.turn = (s.turn ?? 0) + 1, done = () => { if (s.turn !== turn) return; if (e.isConnected) fire(e, "load"); frameDone(e); };
  url = url === "" ? "about:blank" : $.url(str(url), document.baseURI)?.[0] ?? "about:blank";
  if (/^javascript:/.test(url)) { const f = frameOf(e); queueTask(() => { if (s.turn !== turn || !e.isConnected) return; const r = f.away ? undefined : runAddress(url, f.window, e); if (r === undefined) done(); else fillFrame(e, r, "text/html", f.url, done); }); return; }
  if (!mayLoad(docOf(e), "frame-src", url, e)) { if (s.farId) goneFar(s.farId); frameOf(e); fillFrame(e, "", "text/html", "about:blank", done); return; }
  if (/^about:/.test(url) && $.far() && shutIn(e)) { frameOf(e); fetchFrame(e, "GET", url, "text/html", "", true, () => { }, done); return; }
  if (/^about:/.test(url)) { if (s.farId) goneFar(s.farId); const f = frameOf(e); if (f.url !== url && f.url !== "about:blank" || s.filled) { fillFrame(e, "", "text/html", url, done); return; } f.url = url; s.filled = true; done(); return; }
  if (s.frame && url.includes("#") && url.split("#")[0] === s.frame.url.split("#")[0]) { s.frame.url = url; of(s.frame.document).url = url; return; }
  const shown = (a) => {
    if (s.turn !== turn || !e.isConnected) return;
    const to = a.ok ? $.url(a.url) : null;
    if (to && (to[10] === here().origin && here().origin !== "null" || /^(blob|data):/.test(url))) { const type = mimeAt(a), kind = type?.e ?? "", hash = url.indexOf("#"); s.cameFrom = markIn(a.headers, "float-referrer"); fillFrame(e, $.charset("decode", a.charset = $.charset("sniff", whole_(bytesOf(a.bytes)), type ? type.e + (type.charset ? "; charset=" + type.charset : "") : "text/html", "windows-1252"), whole_(bytesOf(a.bytes)), false)[0].replace(/^\ufeff/, ""), kind, a.url.includes("#") || hash < 0 ? a.url : a.url + url.slice(hash), done, a.charset, a.headers); return; }
    done();
  };
  if ($.far()) {
    const own_ = /^blob:/.test(url) ? local(url) : null, shut = shutIn(e);
    if (own_ && !shut) { queueTask(() => shown(own_)); return; }
    fetchFrame(e, method, url, own_ ? headerIn(own_, "content-type") : type, own_ ? own_.bytes : body, !!own_, shown, done); return;
  }
  ask(method, url, ["float-kind", "frame", ...guardMark(docOf(e), "frame-src", url, e), ...markFrom(e), ...(type ? ["content-type", type] : [])], body, shown, false);
};
/** Takes the page, or the frame that a target names, to an address. */
const navigate = (from, target, url, method = "GET", body = "", type = "", policy = "") => {
  const view = viewOf(from), own_ = of(view).frameOf, name = lower(target ?? "");
  let frame = own_;
  if (name === "_top") { frame = undefined; if (family.top) { steerFar(family.top, url, method, body, type, policy); return; } } else if (name === "_parent") { frame = own_ && of(viewOf(own_)).frameOf; if (!own_ && family.parent) { steerFar(family.parent, url, method, body, type, policy); return; } }
  else if (target && name !== "_self" && name !== "_blank") frame = [...$.call($.queryAll, document, "iframe")].find((e) => e.name === target) ?? null;
  if ((frame === null || name === "_blank") && !/^javascript:/i.test(url)) {
    const rel = lower(from.getAttribute?.("rel") ?? "").split(/[\t\n\f\r ]+/), bare = rel.includes("noreferrer"), lone = bare || rel.includes("noopener") || name === "_blank" && !rel.includes("opener");
    if (method === "GET") openWindow(url, target, bare ? "noreferrer" : lone ? "noopener" : "");
    else { const w = openWindow("about:blank", name === "_blank" ? "" : target); if (w) steerFar(own.get(w).addr, url, method, body, type, policy); }
    return;
  }
  if (frame) { goFrame(frame, url, method, body, type); return; }
  if (/^javascript:/i.test(url)) { queueTask(() => { const r = runAddress(url, view); if (r !== undefined) { view.document.open(); view.document.write(r); view.document.close(); } }); return; }
  if (method === "GET") { goTo(url, false, policy); return; }
  $.go(url, method, body, type, false);
};
/** Whether frames in a document are still on their way, and who wants to know when they aren't. */
const framesPending = (d) => $.call($.queryAll, d, "iframe").some((e) => of(e).pending);
let frameWaiters = [];
const frameDone = (e) => { of(e).pending = false; for (const w of frameWaiters.splice(0)) afterFrames(w.d, w.f); };
const afterFrames = (d, f) => { if (framesPending(d)) frameWaiters.push({ d, f }); else f(); };
const loadFrame = (e) => {
  const s = of(e);
  s.pending = true;
  if (e.hasAttribute("srcdoc") && $.far() && shutIn(e)) { const turn = s.turn = (s.turn ?? 0) + 1; frameOf(e); fetchFrame(e, "GET", "about:srcdoc", "text/html;charset=utf-8", e.getAttribute("srcdoc"), true, () => { }, () => { if (s.turn !== turn) return; if (e.isConnected) fire(e, "load"); frameDone(e); }); return; }
  if (e.hasAttribute("srcdoc")) { if (s.farId) goneFar(s.farId); const turn = s.turn = (s.turn ?? 0) + 1; frameOf(e); queueTask(() => { if (s.turn !== turn || !e.isConnected) return; fillFrame(e, e.getAttribute("srcdoc"), "text/html", "about:srcdoc", () => { fire(e, "load"); frameDone(e); }); }); return; }
  frameOf(e);
  goFrame(e, e.getAttribute("src") ?? "");
};

// Watching sizes and places

const sizers = new Set(), viewers = new Set();
class ResizeObserver {
  constructor(f) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); Object.assign(of(this), { f, on: new Map() }); }
  observe(e) { if (!(e instanceof Element)) throw new TypeError("The target is not an Element"); of(this).on.set(e, null); sizers.add(this); wake(); } unobserve(e) { of(this).on.delete(e); } disconnect() { of(this).on.clear(); sizers.delete(this); }
}
class ResizeObserverEntry { } class IntersectionObserverEntry { }
class IntersectionObserver {
  constructor(f, o = {}) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); const t = o.threshold === undefined ? [0] : [].concat(o.threshold).map(Number); Object.assign(of(this), { f, on: new Map(), root: o.root ?? null, margin: o.rootMargin ?? "0px", steps: t.sort((a, b) => a - b), records: [] }); }
  get root() { return of(this).root; } get rootMargin() { const m = str(of(this).margin).trim().split(/\s+/); return [m[0], m[1] ?? m[0], m[2] ?? m[0], m[3] ?? m[1] ?? m[0]].join(" "); } get thresholds() { return of(this).steps; }
  observe(e) { if (!(e instanceof Element)) throw new TypeError("The target is not an Element"); if (!of(this).on.has(e)) of(this).on.set(e, -1); viewers.add(this); wake(); } unobserve(e) { of(this).on.delete(e); } disconnect() { of(this).on.clear(); viewers.delete(this); } takeRecords() { return of(this).records.splice(0); }
}
expose(ResizeObserver, ResizeObserverEntry, IntersectionObserver, IntersectionObserverEntry);
const wake = () => { if (!frames.some((f) => f.f === nothing)) frames.push({ id: ++frameId, f: nothing }); };
const nothing = () => { };
/** Tells the windows of frames that they have another size. */
const sizeFrames = () => {
  let any = false;
  for (const e of [...framesHere]) {
    const s = of(e); if (!e.isConnected || !s.frame || s.frame.away) continue;
    const w = e.clientWidth, h = e.clientHeight, was = s.sized; s.sized = [w, h];
    if (was && (was[0] !== w || was[1] !== h)) { any = true; guard(() => fire(s.frame.window, "resize"), window); $.jobs(); }
  }
  if (any) { choosePictures(); askMedia(); }
};
/** Tells media lists that they have another answer. */
const askMedia = () => { for (const q of mediaLists) { const now = q.matches; if (of(q).was !== now) { of(q).was = now; fire(q, "change", { media: q.media, matches: now }, MediaQueryListEvent); } } };
/** Tells the observers what has changed since they last looked. */
const look = () => {
  for (const o of sizers) {
    const s = of(o), list = [];
    for (const [e, was] of s.on) {
      const r = $.call($.rects, e), cs = (k) => parseFloat($.call($.style, e, k)) || 0;
      const w = Math.max(0, r[2] - cs("padding-left") - cs("padding-right") - cs("border-left-width") - cs("border-right-width")), h = Math.max(0, r[3] - cs("padding-top") - cs("padding-bottom") - cs("border-top-width") - cs("border-bottom-width"));
      if (was && was[0] === w && was[1] === h || !was && w === 0 && h === 0 && false) continue;
      s.on.set(e, [w, h]);
      list.push(Object.assign(Object.create(ResizeObserverEntry.prototype), { target: e, contentRect: new DOMRectReadOnly(cs("padding-left"), cs("padding-top"), w, h), borderBoxSize: [{ inlineSize: r[2], blockSize: r[3] }], contentBoxSize: [{ inlineSize: w, blockSize: h }], devicePixelContentBoxSize: [{ inlineSize: w, blockSize: h }] }));
    }
    if (list.length) { guard(s.f, o, list, o); $.jobs(); }
  }
  for (const o of viewers) {
    const s = of(o), m = o.rootMargin.split(" "), side = (v, n) => v.endsWith("%") ? parseFloat(v) / 100 * n : parseFloat(v) || 0;
    const base = s.root instanceof Element ? rectOf(s.root) : new DOMRect(0, 0, innerWidth, innerHeight);
    const t = base.top - side(m[0], base.height), b = base.bottom + side(m[2], base.height), l = base.left - side(m[3], base.width), r = base.right + side(m[1], base.width);
    for (const [e, was] of s.on) {
      const a = rectOf(e), shown = e.isConnected && $.call($.metrics, e)[6] > 0;
      const x0 = Math.max(a.left, l), x1 = Math.min(a.right, r), y0 = Math.max(a.top, t), y1 = Math.min(a.bottom, b), hit = shown && x1 >= x0 && y1 >= y0, area = hit ? (x1 - x0) * (y1 - y0) : 0, all = a.width * a.height;
      const ratio = !hit ? 0 : all ? area / all : 1, step = hit ? s.steps.filter((k) => ratio >= k).length + 1 : 0;
      if (step === was) continue;
      s.on.set(e, step);
      s.records.push(Object.assign(Object.create(IntersectionObserverEntry.prototype), { target: e, isIntersecting: hit, intersectionRatio: ratio, boundingClientRect: a, intersectionRect: hit ? new DOMRect(x0, y0, x1 - x0, y1 - y0) : new DOMRect(), rootBounds: new DOMRect(l, t, r - l, b - t), time: performance.now(), isVisible: false }));
    }
    const list = s.records.splice(0);
    if (list.length) { guard(s.f, o, list, o); $.jobs(); }
  }
  askMedia();
};

// Odds and ends

const mediaLists = new Set();
class MediaQueryList extends EventTarget { get media() { return of(this).media; } get matches() { return $.media(of(this).media); } addListener(f) { this.addEventListener("change", f); } removeListener(f) { this.removeEventListener("change", f); } }
handlers(MediaQueryList.prototype, ["change"]);
const active = () => $.clock() - activeAt < 5000;
/** Something that a page may do once for each thing the user does. */
const useUp = () => { activeAt = -1e9; };
class UserActivation { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get hasBeenActive() { return touchedAt > 0; } get isActive() { return active(); } }
expose(UserActivation);
class Navigator {
  get userActivation() { return of(this).activation ??= new UserActivation(own); }
  get userAgent() { return "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Float/0.1 Chrome/131.0.0.0 Safari/537.36"; } get appName() { return "Netscape"; } get appCodeName() { return "Mozilla"; } get appVersion() { return this.userAgent.slice(8); } get product() { return "Gecko"; } get productSub() { return "20030107"; } get vendor() { return ""; } get vendorSub() { return ""; } get platform() { return "Linux x86_64"; }
  get language() { return "en-US"; } get languages() { return Object.freeze(["en-US", "en"]); } get onLine() { return true; } get cookieEnabled() { return true; } get hardwareConcurrency() { return 1; } get maxTouchPoints() { return 0; } get webdriver() { return false; } get doNotTrack() { return "1"; } get plugins() { return []; } get mimeTypes() { return []; } get pdfViewerEnabled() { return false; } get deviceMemory() { return 4; }
  get credentials() { return isSafePage() ? credentials : undefined; }
  javaEnabled() { return false; } sendBeacon(u, b = null) { const d = docAtWork(), p = $.url(str(u), baseOf(d), document.characterSet); if (!p) return false; if (!/^https?:/.test(p[0])) throw new TypeError("A beacon goes to the web"); const [x, t] = bodyOf(b); if (!mayLoad(d, "connect-src", p[0])) return true; ask("POST", p[0], [...guardMark(d, "connect-src", p[0]), "float-parting", "1", "float-credentials", "include", ...(t ? ["content-type", t] : [])], x ?? "", () => { }, true, false); return true; } vibrate() { return false; }
  get clipboard() { return { writeText: (t) => { $.copy?.(str(t)); return Promise.resolve(); }, readText: () => Promise.reject(new DOMException("Reading the clipboard is not allowed.", "NotAllowedError")) }; } get permissions() { return { query: (d) => Promise.resolve({ name: d?.name, state: "denied", onchange: null, addEventListener() { }, removeEventListener() { } }) }; }
}
class Performance extends EventTarget {
  now() { return $.clock() - timeOrigin; } get timeOrigin() { return timeOrigin; } toJSON() { return { timeOrigin }; }
  mark(name, o = {}) { const m = { name: str(name), entryType: "mark", startTime: o.startTime ?? this.now(), duration: 0, detail: o.detail ?? null }; marks.push(m); return m; } measure(name, a = undefined, b = undefined) { const at = (x, d) => x === undefined ? d : typeof x === "number" ? x : marks.findLast((m) => m.name === x)?.startTime ?? oops("SyntaxError", `There is no mark '${x}'.`); if (isObj(a)) { b = a.end; a = a.start; } const s = at(a, 0), m = { name: str(name), entryType: "measure", startTime: s, duration: at(b, this.now()) - s, detail: null }; marks.push(m); return m; }
  getEntries() { return marks.slice(); } getEntriesByType(t) { return marks.filter((m) => m.entryType === t); } getEntriesByName(n, t = undefined) { return marks.filter((m) => m.name === n && (t === undefined || m.entryType === t)); } clearMarks(n = undefined) { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].entryType === "mark" && (n === undefined || marks[i].name === n)) marks.splice(i, 1); } clearMeasures() { for (let i = marks.length - 1; i >= 0; i--) if (marks[i].entryType === "measure") marks.splice(i, 1); } clearResourceTimings() { } setResourceTimingBufferSize() { }
  get timing() { return { navigationStart: timeOrigin, fetchStart: timeOrigin, domContentLoadedEventEnd: timeOrigin, loadEventEnd: timeOrigin, responseStart: timeOrigin, domInteractive: timeOrigin, domComplete: timeOrigin }; } get navigation() { return { type: 0, redirectCount: 0 }; } get memory() { return { usedJSHeapSize: 0, totalJSHeapSize: 0, jsHeapSizeLimit: 0 }; }
}
const marks = [];
class PerformanceObserver { constructor() { } observe() { } disconnect() { } takeRecords() { return []; } static get supportedEntryTypes() { return ["mark", "measure"]; } }
const performance = Object.create(Performance.prototype);
class Crypto { getRandomValues(a) { if (!ArrayBuffer.isView(a) || a instanceof Float32Array || a instanceof Float64Array) oops("TypeMismatchError", "The argument is not an array of integers."); if (a.byteLength > 65536) (() => { throw new QuotaExceededError("That is too many bytes at once."); })(); const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), r = new Uint8Array($.randomBytes(b.length)); b.set(r); return a; } randomUUID() { const b = new Uint8Array($.randomBytes(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; } get subtle() { return subtle; } }
const subtle = { async digest(how, data) { const n = str(isObj(how) ? how.name : how).toUpperCase(), r = $.digest(n, whole_(bytesOf(data))); if (!r) oops("NotSupportedError", `${n} is not supported.`); return r; } };
const crypto = Object.create(Crypto.prototype);
class Screen { get width() { return $.screen()[0]; } get height() { return $.screen()[1]; } get availWidth() { return this.width; } get availHeight() { return this.height; } get availTop() { return 0; } get availLeft() { return 0; } get colorDepth() { return 24; } get pixelDepth() { return 24; } get orientation() { return { type: "landscape-primary", angle: 0, addEventListener() { }, removeEventListener() { } }; } }
const screen = Object.create(Screen.prototype);
const sockets = new Map();
class WebSocket extends EventTarget {
  constructor(u, names = []) {
    super(); need(arguments, 1, "WebSocket");
    const p = $.url(str(u), baseOf(docAtWork()), document.characterSet); if (!p) oops("SyntaxError", `'${u}' is not a valid address.`);
    const url = p[0].replace(/^http(s?):/, "ws$1:"); if (!/^wss?:/.test(url)) oops("SyntaxError", "A web socket's address starts with ws: or wss:."); if (url.includes("#")) oops("SyntaxError", "A web socket's address can't have a fragment.");
    names = isObj(names) && names[Symbol.iterator] ? [...names].map(str) : [str(names)];
    if (names.some((n) => !/^[!#$%&'*+\-.^_`|~\w]+$/.test(n)) || new Set(names.map(lower)).size !== names.length) oops("SyntaxError", "The protocols are not valid.");
    const s = Object.assign(of(this), { url, state: 0, kind: "blob", queued: 0, name: "", id: ++askId });
    sockets.set(s.id, {
      opened: (name) => { if (s.state !== 0) return; if (names.length && !names.includes(name) && name) { this.close(); return; } s.state = 1; s.name = name; fire(this, "open"); },
      said: (v) => { if (s.state !== 1) return; fire(this, "message", { data: typeof v === "string" ? v : s.kind === "arraybuffer" ? v : new Blob([v]), origin: $.url(url)[10] }, MessageEvent); },
      shut: (code, reason, wasClean) => { s.state = 3; s.queued = 0; if (!wasClean) fire(this, "error"); fire(this, "close", { code, reason: wasClean ? reason : "", wasClean }, window.CloseEvent); },
    });
    if (!mayLoad(docAtWork(), "connect-src", url)) { queueTask(() => sockets.get(s.id)?.shut(1006, "", false)); return; }
    $.talk(s.id, url, names);
  }
  get url() { return of(this).url; } get readyState() { return of(this).state; } get bufferedAmount() { return of(this).queued; } get protocol() { return of(this).name; } get extensions() { return ""; }
  get binaryType() { return of(this).kind; } set binaryType(v) { if (v === "blob" || v === "arraybuffer") of(this).kind = v; }
  send(v) {
    need(arguments, 1, "send"); const s = of(this); if (s.state === 0) oops("InvalidStateError", "The connection isn't open yet.");
    const b = v instanceof Blob ? of(v).bytes : v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? whole_(bytesOf(v)) : str(v).toWellFormed(), n = typeof b === "string" ? $.bytes(b).byteLength : b.byteLength;
    s.queued += n; if (s.state !== 1) return;
    $.write(s.id, b); queueTask(() => { s.queued = Math.max(0, s.queued - n); });
  }
  close(code = undefined, reason = undefined) {
    if (code !== undefined) { code = Math.min(65535, Math.max(0, Math.round(+code || 0))); if (code !== 1000 && !(code >= 3000 && code <= 4999)) oops("InvalidAccessError", `The code must be 1000 or between 3000 and 4999, not ${code}.`); }
    if (reason !== undefined && $.bytes(str(reason).toWellFormed()).byteLength > 123) oops("SyntaxError", "The reason is too long.");
    const s = of(this); if (s.state > 1) return;
    if (s.state === 0) { s.state = 2; const x = sockets.get(s.id); sockets.delete(s.id); $.drop(s.id); queueTask(() => x.shut(1006, "", false)); return; }
    s.state = 2; $.hangUp(s.id, code ?? (reason === undefined ? 0 : 1000), str(reason ?? "").toWellFormed());
  }
}
constants(WebSocket, { CONNECTING: 0, OPEN: 1, CLOSING: 2, CLOSED: 3 }); handlers(WebSocket.prototype, ["open", "message", "error", "close"]);
class EventSource extends EventTarget {
  constructor(u, init = undefined) { super(); need(arguments, 1, "EventSource"); const p = $.url(str(u), baseOf(document), document.characterSet); if (!p) oops("SyntaxError", `'${u}' is not a valid address.`); Object.assign(of(this), { url: p[0], creds: !!init?.withCredentials, doc: docAtWork(), state: 0, id: 0, wait: 3000, last: "" }); connectSource(this); }
  get url() { return of(this).url; } get readyState() { return of(this).state; } get withCredentials() { return of(this).creds; }
  close() { const s = of(this); s.state = 2; dropAsk(s.id); }
}
constants(EventSource, { CONNECTING: 0, OPEN: 1, CLOSED: 2 }); handlers(EventSource.prototype, ["open", "message", "error"]);
const connectSource = (e) => {
  const s = of(e), dec = new TextDecoder(); let rest = "", first = true, data = [], type = "", from = "", last = s.last;
  const lost = () => { if (s.state === 2) return; s.state = 0; fire(e, "error"); if (s.state === 0) queueTask(() => { if (s.state === 0) connectSource(e); }, s.wait); };
  const line = (l) => {
    if (l === "") { s.last = last; if (data.length) fire(e, type || "message", { data: data.join("\n"), origin: from, lastEventId: s.last }, MessageEvent); data = []; type = ""; return; }
    const i = l.indexOf(":"); if (i === 0) return; const k = i < 0 ? l : l.slice(0, i), v = i < 0 ? "" : l.slice(i + 1).replace(/^ /, "");
    if (k === "data") data.push(v); else if (k === "event") type = v; else if (k === "id") { if (!v.includes("\0")) last = v; } else if (k === "retry" && /^\d+$/.test(v)) s.wait = +v;
  };
  if (!mayLoad(s.doc, "connect-src", s.url)) { queueTask(() => { s.state = 2; fire(e, "error"); }); return; }
  s.id = askParts("GET", s.url, [...guardMark(s.doc, "connect-src", s.url), "accept", "text/event-stream", "cache-control", "no-cache", ...(s.last ? ["last-event-id", s.last] : []), ...(s.creds ? ["float-credentials", "include"] : [])], "", {
    stop() { s.state = 2; fire(e, "error"); },
    head(a) { if (s.state === 2) return; if (!a.ok) { lost(); return; } if (a.status !== 200 || !/^text\/event-stream\s*(;|$)/i.test(headerIn(a, "content-type"))) { s.state = 2; dropAsk(s.id); fire(e, "error"); return; } from = $.url(a.url)[10]; s.state = 1; fire(e, "open"); },
    piece(b) { let t = dec.decode(b, { stream: true }); if (first && t) { first = false; t = t.replace(/^\ufeff/, ""); } rest += t; for (;;) { const m = /\r\n|\n|\r(?!$)/.exec(rest); if (!m || s.state === 2) break; const l = rest.slice(0, m.index); rest = rest.slice(m.index + m[0].length); line(l); } },
    over() { if (rest.endsWith("\r")) line(rest.slice(0, -1)); lost(); },
  });
};
if (isSafePage()) expose(Credential, CredentialsContainer, PublicKeyCredential, AuthenticatorResponse, AuthenticatorAttestationResponse, AuthenticatorAssertionResponse);
expose(MediaQueryList, Storage, Navigator, Performance, PerformanceObserver, Crypto, Screen, Location, History, MessagePort, MessageChannel, BroadcastChannel, WebSocket, EventSource);



const show = (v, depth, seen) => {
  if (typeof v === "string") return depth ? JSON.stringify(v) : v; if (typeof v === "bigint") return v + "n"; if (Object.is(v, -0)) return "-0"; if (!isObj(v)) return String(v);
  if (typeof v === "function") return `[${/^class\b/.test(Function.prototype.toString.call(v)) ? "class" : "Function"} ${v.name || "(anonymous)"}]`;
  if (v instanceof Error) return v.stack || `${v.name}: ${v.message}`; if ($.isNode(v)) return v.nodeType === 1 ? v.cloneNode(false).outerHTML : v.nodeName; if (v === window) return "[Window]";
  if (seen.includes(v)) return "[Circular]"; if (depth > 2) return Array.isArray(v) ? "[Array]" : "[Object]"; seen = [...seen, v];
  const each = (l) => l.slice(0, 100).join(", ") + (l.length > 100 ? ", ..." : "");
  if (v instanceof Date) return isNaN(v) ? "Invalid Date" : v.toISOString(); if (v instanceof RegExp) return String(v);
  if (Array.isArray(v) || ArrayBuffer.isView(v) && !(v instanceof DataView)) return `[${each(Array.from(v).map((x) => show(x, depth + 1, seen)))}]`;
  if (v instanceof Map) return `Map(${v.size}) {${each([...v].map(([a, b]) => `${show(a, depth + 1, seen)} => ${show(b, depth + 1, seen)}`))}}`; if (v instanceof Set) return `Set(${v.size}) {${each([...v].map((a) => show(a, depth + 1, seen)))}}`; if (v instanceof Promise) return "Promise {}";
  let name = ""; try { const c = v.constructor?.name; if (c && c !== "Object") name = c + " "; } catch { }
  let keys = []; try { keys = Object.keys(v); } catch { }
  return `${name}{${keys.length ? " " + each(keys.map((k) => { const d = Object.getOwnPropertyDescriptor(v, k); return `${/^[\w$]+$/.test(k) ? k : JSON.stringify(k)}: ${d && d.get ? "[Getter]" : show(v[k], depth + 1, seen)}`; })) + " " : ""}}`;
};
const lineOf = (list) => { if (typeof list[0] === "string" && list[0].includes("%")) { let i = 1; const t = list[0].replace(/%([sdifoOc%])/g, (m, c) => { if (c === "%") return "%"; if (i >= list.length) return m; const v = list[i++]; return c === "c" ? "" : c === "d" || c === "i" ? str(parseInt(v)) : c === "f" ? str(parseFloat(v)) : show(v, 0, []); }); list = [t, ...list.slice(i)]; } return list.map((v) => show(v, 0, [])).join(" "); };
let indent = ""; const counts = {}, clocks = {};
const log = (...l) => $.log(indent + lineOf(l));
const console = { log, info: log, debug: log, warn: log, error: log, dir: (v) => log(v), dirxml: log, table: (v) => log(v), trace: (...l) => log("Trace:", ...l), assert: (ok, ...l) => { if (!ok) log("Assertion failed:", ...l); }, group: (...l) => { if (l.length) log(...l); indent += "  "; }, groupCollapsed: (...l) => { if (l.length) log(...l); indent += "  "; }, groupEnd: () => { indent = indent.slice(2); }, count: (k = "default") => { log(`${k}: ${counts[k] = (counts[k] ?? 0) + 1}`); }, countReset: (k = "default") => { counts[k] = 0; }, time: (k = "default") => { clocks[k] = performance.now(); }, timeEnd: (k = "default") => { log(`${k}: ${(performance.now() - (clocks[k] ?? 0)).toFixed(2)} ms`); }, timeLog: (k = "default") => { log(`${k}: ${(performance.now() - (clocks[k] ?? 0)).toFixed(2)} ms`); }, clear() { }, profile() { }, profileEnd() { }, timeStamp() { } };

const functions = {
  setTimeout(f, ms = 0, ...args) { need(arguments, 1, "setTimeout"); return startTimer(timed(f), ms, args, false); }, setInterval(f, ms = 0, ...args) { need(arguments, 1, "setInterval"); return startTimer(timed(f), ms, args, true); }, clearTimeout(id = undefined) { timers.delete(Number(id)); }, clearInterval(id = undefined) { timers.delete(Number(id)); },
  requestAnimationFrame(f) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); frames.push({ id: ++frameId, f }); return frameId; }, cancelAnimationFrame(id) { const x = frames.find((q) => q.id === id); if (x) x.gone = true; }, requestIdleCallback(f) { idle.push({ id: ++frameId, f }); return frameId; }, cancelIdleCallback(id) { const i = idle.findIndex((x) => x.id === id); if (i >= 0) idle.splice(i, 1); },
  queueMicrotask(f) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); Promise.resolve().then(() => { guard(f, undefined); }); }, reportError(e) { report(e); }, fetch, structuredClone,
  atob(s) { s = str(s).replace(/[\t\n\f\r ]/g, ""); if (s.length % 4 === 0) s = s.replace(/==?$/, ""); if (s.length % 4 === 1 || /[^A-Za-z\d+\/]/.test(s)) oops("InvalidCharacterError", "The string is not correctly encoded."); let out = ""; for (const c of base64Bytes(s)) out += String.fromCharCode(c); return out; },
  btoa(s) { s = str(s); const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) oops("InvalidCharacterError", "The string holds characters outside Latin-1."); b[i] = c; } return $.base64(b.buffer); },
  getComputedStyle(e, part = undefined) { if ($.judging()) judgeFields();
    if (!(e instanceof Element)) throw new TypeError("The argument is not an Element");
    part = part === undefined || part === null ? "" : str(part);
    if (part[0] !== ":") return styleFor({ e, fixed: true, part: "" });
    const p = pseudoIn(part);
    return styleFor({ e, fixed: true, part: p ?? "", gone: p === null });
  }, getSelection() { return selectionOf(document); },
  matchMedia(q) { const m = Object.create(MediaQueryList.prototype); of(m).media = $.queries(str(q)).join(", "); of(m).was = m.matches; mediaLists.add(m); return m; },
  scrollTo(x = 0, y = 0) { if (isObj(x)) { y = x.top ?? pageYOffset; x = x.left ?? pageXOffset; } const a = $.scroll(); $.scrollTo(+x || 0, +y || 0); const b = $.scroll(); if (a[0] !== b[0] || a[1] !== b[1]) scrolled(); }, scroll(x, y) { window.scrollTo(x, y); }, scrollBy(x = 0, y = 0) { if (isObj(x)) { y = x.top ?? 0; x = x.left ?? 0; } window.scrollTo(pageXOffset + (+x || 0), pageYOffset + (+y || 0)); },
  alert(v = "") { askUser("alert", str(v)); }, confirm(v = "") { return askUser("confirm", str(v))[0]; }, prompt(v = "", other = "") { const [yes, text] = askUser("prompt", str(v), str(other)); return yes ? text : null; }, print() { },
  postMessage(v, to = undefined, moved = undefined) { need(arguments, 1, "postMessage"); postTo(window, v, to, moved, () => window.origin); },
  open(u = "", name = undefined, features = undefined) { return openWindow(u, name, features); }, close() { if (family.opener || family.may.has("opened")) $.kin("close", [family.own], [], []); }, stop() { }, focus() { }, blur() { }, moveTo() { }, moveBy() { }, resizeTo() { }, resizeBy() { },
};
/** Scrolls as someone would: the innermost thing that can still go that way, then the page unless it says not to. */
const scrollFrom = (t, dx, dy) => {
  const goes = (e, way) => /auto|scroll/.test($.call($.style, e, `overflow-${way}`));
  for (let e = t; e && !isRoot(e); e = above(e)) {
    const x = goes(e, "x") ? dx : 0, y = goes(e, "y") ? dy : 0;
    if (!x && !y) continue;
    const a = $.call($.scrolled, e); scrollBox(e, a[0] + x, a[1] + y); const b = $.call($.scrolled, e);
    if (a[0] !== b[0] || a[1] !== b[1]) return;
    if (/contain|none/.test(getComputedStyle(e).getPropertyValue("overscroll-behavior-y"))) return;
  }
  const h = document.documentElement, shut = (way) => { const v = $.call($.style, h, `overflow-${way}`); return /hidden|clip/.test(v === "visible" && document.body ? $.call($.style, document.body, `overflow-${way}`) : v); };
  window.scrollBy(shut("x") ? 0 : dx, shut("y") ? 0 : dy);
};
let scrollQueued = false;
const scrolled = () => { if (scrollQueued) return; scrollQueued = true; frames.push({ id: ++frameId, f: () => { scrollQueued = false; fire(document, "scroll", { bubbles: true }); fire(document, "scrollend", { bubbles: true }); } }); };
for (const k in functions) Object.defineProperty(window, k, { value: functions[k], writable: true, enumerable: true, configurable: true });
class Window extends EventTarget { constructor() { super(); throw new TypeError("Illegal constructor"); } }
expose(Window);
// Elements with an id, or some with a name, can be reached by it.
const named = new Proxy(Object.create(EventTarget.prototype), {
  has(o, k) { return k in o || typeof k === "string" && findNamed(k) !== null; },
  get(o, k, self) { if (k in o || typeof k !== "string") return Reflect.get(o, k, self); return findNamed(k) ?? undefined; },
  set(o, k, v, self) { return Reflect.defineProperty(self, k, { value: v, writable: true, enumerable: true, configurable: true }); },
  getOwnPropertyDescriptor(o, k) { if (typeof k !== "string") return undefined; const v = findNamed(k); return v ? { value: v, writable: true, enumerable: false, configurable: true } : undefined; }, ownKeys() { return []; }, preventExtensions() { return false; },
});
const findNamed = (k) => { if (k === "" || /^\d+$/.test(k)) return null; const e = $.call($.byId, document, k); if (e) return e; if (!/["\\\]\n]/.test(k)) { const x = $.call($.query, document, `embed[name="${k}"], form[name="${k}"], img[name="${k}"], object[name="${k}"]`); if (x) return x; const f = $.call($.query, document, `iframe[name="${k}"]`); if (f) return f.contentWindow; } return null; };
Object.setPrototypeOf(Window.prototype, named);
Object.setPrototypeOf(window, Window.prototype);
handlers(window, [...globalEvents, ...windowEvents]);
/** The pseudo-element a text names, or null when it names none. */
const pseudoIn = (t) => {
  if (/^::?(before|after|first-line|first-letter)$/i.test(t)) return lower(t.replace(/^:+/, ""));
  if (/^::(marker|placeholder|selection|backdrop|file-selector-button|target-text|spelling-error|grammar-error|details-content|view-transition|checkmark|picker-icon|search-text|scroll-marker|scroll-marker-group|-webkit-scrollbar(-\w+)?)$/i.test(t)) return lower(t.slice(2));
  const m = /^::(highlight|picker|view-transition-(?:group|image-pair|old|new))\(\s*((?:[-\w\x80-\uffff]|\\[\da-f]{1,6}\s?|\\[^\da-f\n])+)\s*\)?$/i.exec(t);
  return m && !/^-?\d/.test(m[2]) && (lower(m[1]) !== "picker" || lower(m[2]) === "select") ? `${lower(m[1])}(${m[2]})` : null;
};
const customElements = new CustomElementRegistry();
of(customElements).doc = () => document;
{
  const fixed = { document, history, navigator: Object.create(Navigator.prototype), screen, performance, crypto, customElements, CSS, console, indexedDB: undefined, visualViewport: null, external: {}, isSecureContext: isSafePage(), crossOriginIsolated: false, origin: nobody ? "null" : location.origin, crossOriginIsolated: false, clientInformation: null, name: family.name, status: "", closed: false, opener: family.opener ? farWindow(family.opener) : null, length: 0, frameElement: null, screenX: 0, screenY: 0, screenLeft: 0, screenTop: 0, self: window, window, top: family.top ? farWindow(family.top) : window, parent: family.parent ? farWindow(family.parent) : window, frames: window, event: undefined };
  delete fixed.indexedDB;
  fixed.clientInformation = fixed.navigator;
  fixed.visualViewport = Object.defineProperties(new EventTarget(), Object.getOwnPropertyDescriptors({ get width() { return innerWidth; }, get height() { return innerHeight; }, offsetLeft: 0, offsetTop: 0, get pageLeft() { return scrollX; }, get pageTop() { return scrollY; }, scale: 1 }));
  for (const k in fixed) Object.defineProperty(window, k, { value: fixed[k], writable: !/^(document|window|top|location)$/.test(k), enumerable: true, configurable: $.worker() > 0 || !/^(document|window|top|location)$/.test(k) });
  const read = (k, get) => Object.defineProperty(window, k, { get, set(v) { Object.defineProperty(window, k, { value: v, writable: true, enumerable: true, configurable: true }); }, enumerable: true, configurable: true });
  read("innerWidth", () => Math.floor($.screen()[0])); read("innerHeight", () => Math.floor($.screen()[1])); read("outerWidth", () => Math.round($.screen()[0] * $.screen()[2])); read("outerHeight", () => Math.round($.screen()[1] * $.screen()[2])); read("devicePixelRatio", () => $.screen()[2]);
  for (const k of ["scrollX", "pageXOffset"]) read(k, () => $.scroll()[0]); for (const k of ["scrollY", "pageYOffset"]) read(k, () => $.scroll()[1]);
  $.hide(window, "WebAssembly", WebAssembly, 5);
  Object.defineProperty(window, "indexedDB", { get() { return indexedDB; }, enumerable: true, configurable: true });
  for (const [k, which] of [["localStorage", "local"], ["sessionStorage", "session"]]) Object.defineProperty(window, k, { get() { return nobody ? oops("SecurityError", "This page belongs to no site, so nothing can be kept for it.") : storageOf(window, which); }, set: undefined, enumerable: true, configurable: true });
  Object.defineProperty(window, "location", { get: () => location, set: (v) => goTo(v, false), enumerable: true, configurable: $.worker() > 0 });
}

// What the browser calls

const mouse = { over: null, down: null, on: null, button: 0, last: 0, count: 0, at: [0, 0] };
const point = (type, target, x, y, init = {}, from = originOf(docOf(target))) => fire(target, type, { bubbles: true, cancelable: true, composed: true, view: viewOf(target), clientX: x - from[0], clientY: y - from[1], screenX: x, screenY: y, movementX: x - mouse.at[0], movementY: y - mouse.at[1], ...init }, type.startsWith("pointer") || type === "click" || type === "auxclick" || type === "contextmenu" ? PointerEvent : MouseEvent);
/** What is at a point of the window. In a picture with a map, that is one of the map's areas. */
const hitAt = (x, y) => {
  const e = $.at(x, y); if (e?.localName !== "img") return e;
  const name = /^[^#]*#(.+)$/.exec(e.getAttribute("usemap") ?? "")?.[1]; if (!name) return e;
  const map = $.call($.queryAll, $.call($.nRoot, e), "map").find((m) => m.getAttribute("name") === name || m.id === name); if (!map) return e;
  const [u, v] = originOf(docOf(e)), r = rectOf(e), m = $.call($.metrics, e), px = x - u - r.left - (parseFloat($.call($.style, e, "padding-left")) || 0) - (parseFloat($.call($.style, e, "border-left-width")) || 0), py = y - v - r.top - (parseFloat($.call($.style, e, "padding-top")) || 0) - (parseFloat($.call($.style, e, "border-top-width")) || 0);
  for (const a of $.call($.queryAll, map, "area")) {
    const c = (a.getAttribute("coords") ?? "").split(/[\s,;]+/).filter((w) => w).map((w) => parseFloat(w) || 0), kind = lower(a.getAttribute("shape") ?? "rect");
    if (kind === "default") return a;
    if (/^circ/.test(kind)) { if (c.length >= 3 && c[2] > 0 && (px - c[0]) ** 2 + (py - c[1]) ** 2 <= c[2] ** 2) return a; continue; }
    if (/^poly/.test(kind)) { let on = false; const n = c.length >> 1; if (n >= 3) for (let i = 0, j = n - 1; i < n; j = i++) if (c[i * 2 + 1] > py !== c[j * 2 + 1] > py && px < (c[j * 2] - c[i * 2]) * (py - c[i * 2 + 1]) / (c[j * 2 + 1] - c[i * 2 + 1]) + c[i * 2]) on = !on; if (on) return a; continue; }
    if (c.length >= 4 && px >= Math.min(c[0], c[2]) && px < Math.max(c[0], c[2]) && py >= Math.min(c[1], c[3]) && py < Math.max(c[1], c[3])) return a;
  }
  return e;
};
const typing = (e) => e && (e.localName === "textarea" || e.localName === "input" && valueMode(e.type) === "value") && !disabledNow(e) && !e.hasAttribute("readonly");
/** Puts text in place of what is selected in a field, as typing does. */
const type = (e, text, how, ask = true) => {
  let [a, b] = caret(e);
  if (how === "deleteContentBackward" && a === b) a = Math.max(0, a - (/[\udc00-\udfff]/.test(shownOf(e)[a - 1] ?? "") ? 2 : 1)); else if (how === "deleteContentForward" && a === b) b = Math.min(shownOf(e).length, b + 1); else if (how === "deleteWordBackward" && a === b) a = shownOf(e).slice(0, a).replace(/\S*\s*$/, "").length;
  const v = shownOf(e), max = e.localName === "textarea" || /^(text|search|url|tel|email|password)$/.test(e.type) ? e.maxLength : -1;
  if (text && max >= 0) text = text.slice(0, Math.max(0, max - (v.length - (b - a))));
  if (ask && !fire(e, "beforeinput", { bubbles: true, cancelable: true, composed: true, data: text || null, inputType: how }, InputEvent)) return;
  if (!text && a === b) return;
  { const s = of(e), l = s.back_ ??= [], last = l.at(-1), now = $.clock(); s.on_ = []; if (last && last[3] === how && now - last[4] < 1500 && s.caretWas === a) last[4] = now; else l.push([v, ...caret(e), how, now]); if (l.length > 200) l.shift(); s.caretWas = a + text.length; }
  setShown(e, v.slice(0, a) + text + v.slice(b));
  if (!of(e).typed) { of(e).typed = true; of(e).before = v; } of(e).edited = true; fault = null;
  putCaret(e, a + text.length, a + text.length);
  fire(e, "input", { bubbles: true, composed: true, data: text || null, inputType: how }, InputEvent);
  if (e.localName === "input" && e.list && e === focused) opened = chooser = e;
};
/** The slider or list that the mouse is moving, and what has been opened to choose from. */
let sliding = null, choices = [];
const isList = (e) => e.multiple || e.size > 1;
const shutOption = (o) => o.disabled || o.parentElement?.localName === "optgroup" && o.parentElement.disabled;
/** Whether something can be opened to fill in a field with. */
const opens = (e) => e.localName === "select" ? !isList(e) : e.localName === "input" && (e.type === "color" || e.type in kindsOf && e.type !== "time" || !!e.list);
const openFor = (e) => { if (opens(e) && !disabledNow(e)) opened = chooser = e; };
const choicesOf = (e) => {
  if (e.localName !== "select") { const w = lower(shownOf(e)); return optionsOf(e.list).filter((o) => !o.disabled && (lower(o.value).includes(w) || lower(o.label).includes(w))).map((o) => [o.label && o.label !== o.value ? `${o.value}\t\t${o.label}` : o.value, o]); }
  const out = [], walk = (p, deep) => { for (const k of p.children) if (k.localName === "option") { if (!k.hasAttribute("hidden")) out.push([(deep ? "\u2003" : "") + k.label, k]); } else if (k.localName === "optgroup") { out.push([k.label, null]); walk(k, true); } else if (k.localName === "hr") out.push(["\u2014", null]); else walk(k, deep); };
  walk(e, false); return out;
};
/** Chooses an option of a list; with shift all from the one before, with ctrl besides the others. */
const choose_ = (e, o, held) => {
  const l = optionsOf(e), s = of(e);
  if (!e.multiple) e.selectedIndex = l.indexOf(o);
  else if (held.shiftKey && s.first) { const a = l.indexOf(s.first), b = l.indexOf(o); l.forEach((x, i) => { x.selected = i >= Math.min(a, b) && i <= Math.max(a, b) && !shutOption(x); }); }
  else { if (held.ctrlKey || held.metaKey) o.selected = !o.selected; else for (const x of l) x.selected = x === o; s.first = o; }
  s.last = o;
  if (isList(e)) { const r = rectOf(o), q = rectOf(e); if (r.top < q.top) e.scrollTop -= q.top - r.top; else if (r.bottom > q.bottom) e.scrollTop += r.bottom - q.bottom; }
};
const tellChosen = (e) => { fire(e, "input", { bubbles: true, composed: true }); fire(e, "change", { bubbles: true }); };
const slideTo = (e, part) => { const was = e.value, lo = readNumber(e.min, 0), hi = Math.max(readNumber(e.max, 100), lo); e.value = str(lo + (hi - lo) * Math.min(Math.max(part, 0), 1)); if (e.value !== was) fire(e, "input", { bubbles: true, composed: true }); };
const slideAt = (e, x) => { const r = rectOf(e); slideTo(e, (x - r.left - 8) / Math.max(r.width - 16, 1)); };
/** Steps as an arrow key does. */
const stepUser = (e, n) => { const was = e.value; stepBy(e, n, true); if (e.value !== was) tellChosen(e); };
/** What the mouse is selecting: from where, and in characters, words or blocks. */
let picking = null;
const unitAt = (p, count) => { if (count === 1 || p[0].nodeType !== 3) return [p[0], p[1], p[0], p[1]]; if (count === 2) { const [a, b] = wordAt(p[0].data, p[1]); return [p[0], a, p[0], b]; } return blockEnds(p[0]); };
const pickFrom = (t, field, x, y, held) => {
  picking = null;
  if (field) { const sel = selectionOf(document); if (!sel.isCollapsed) sel.removeAllRanges(); const at = $.caretAt(field, x, y), v = shownOf(field), [a, b] = mouse.count === 1 ? [at, at] : mouse.count === 2 ? wordAt(v, at) : [v.lastIndexOf("\n", at - 1) + 1, (v.indexOf("\n", at) + v.length + 1) % (v.length + 1)]; const from = held.shiftKey ? caret(field)[0] : a; field.setSelectionRange(Math.min(from, a), Math.max(from, b)); picking = { field, a: from, b: held.shiftKey ? from : b }; return; }
  const sel = selectionOf(document);
  const host = hostFor(t); if (host && !(t.closest?.("button, select, input"))) { const p = placeAt(host, x, y); if (!fire(t, "selectstart", { bubbles: true, cancelable: true })) return; const s = selectionOf(docOf(host)); if (held.shiftKey && s.rangeCount) { picking = { from: [s.anchorNode, s.anchorOffset, s.anchorNode, s.anchorOffset], count: 1, host }; s.extend(...p); return; } const u = unitAt(p, mouse.count); picking = { from: u, count: mouse.count, host }; hung = p[2] && mouse.count === 1 ? p : null; of(host).goalAt = null; s.setBaseAndExtent(...u); return; }
  if (t.closest?.("a[href], img, button, select, input, [draggable=true]")) return;
  const p = $.textAt(x, y, 2);
  if (!p || typing(p[0]) || !fire(p[0].parentElement ?? t, "selectstart", { bubbles: true, cancelable: true })) { if (!sel.isCollapsed) sel.removeAllRanges(); return; }
  if (held.shiftKey && sel.rangeCount) { picking = { from: [sel.anchorNode, sel.anchorOffset, sel.anchorNode, sel.anchorOffset], count: 1 }; pickOn(x, y); return; }
  const u = unitAt(p, mouse.count);
  picking = { from: u, count: mouse.count };
  sel.setBaseAndExtent(...u);
};
const pickOn = (x, y) => {
  if (y < 0 || y > innerHeight) { if (picking.field) scrollFrom(picking.field, 0, y < 0 ? -20 : 20); else window.scrollBy(0, y < 0 ? y : y - innerHeight); }
  if (picking.field) { const f = picking.field, at = $.caretAt(f, x, y); f.setSelectionRange(Math.min(picking.a, at), Math.max(picking.b, at), at < picking.a ? "backward" : "forward"); return; }
  const p = picking.host ? placeAt(picking.host, x, y) : $.textAt(x, y, 1), a = picking.from;
  if (picking.host) { const b = unitAt(p, picking.count), back = comparePoints(b[0], b[1], a[0], a[1]) < 0; selectionOf(docOf(picking.host)).setBaseAndExtent(back ? a[2] : a[0], back ? a[3] : a[1], back ? b[0] : b[2], back ? b[1] : b[3]); return; }
  if (!p || typing(p[0]) || rootOf(p[0]) !== document || !$.call($.nContains, document, a[0])) return;
  const b = unitAt(p, picking.count), back = comparePoints(b[0], b[1], a[0], a[1]) < 0;
  selectionOf(document).setBaseAndExtent(back ? a[2] : a[0], back ? a[3] : a[1], back ? b[0] : b[2], back ? b[1] : b[3]);
};
const focusables = () => tabScope([...$.call($.nKids, document, false)], focused);
/** The button that the space bar holds down. */
let keyed = null;
let asked = null, opened = null, chooser = null;
/** Where the picture is that stands for the page. */
const iconUrl = () => {
  let best = null, most = -1;
  for (const e of document.querySelectorAll("link[rel~=icon i][href]")) {
    if (e.media && !matchMedia(e.media).matches) continue;
    // The closest to what is shown, or a drawing.
    const size = e.type === "image/svg+xml" ? 32 : Math.max(0, ...(e.getAttribute("sizes") ?? "").split(" ").map((x) => parseInt(x, 10) || 0)), worth = size === 0 ? 0 : size < 32 ? size : 1000 - Math.min(size, 900);
    if (worth >= most) { best = e; most = worth; }
  }
  return best ? best.href : /^https?:/.test($.pageUrl()) ? new URL("/favicon.ico", $.pageUrl()).href : "";
};
const fetchIcon = () => { const e = document.createElement("img"); e.onload = () => { const { url } = picOf(e); if ($.board("source", url)) $.board("small", url); e.removeAttribute("src"); }; e.src = iconUrl(); };
let finding = { word: "", at: 0, last: null };
/** Brings what was found into view, also in the boxes around it that scroll. */
const bringUp = ([n, a, m, b, top, bottom]) => {
  const p = n.parentElement;
  for (let e = p; e && e !== document.documentElement && e !== document.body; e = e.parentElement) if (e.scrollHeight > e.clientHeight && $.call($.style, e, "overflow-y") !== "visible") { p.scrollIntoView({ block: "center" }); const r = document.createRange(); r.setStart(n, a); r.setEnd(m, b); const c = r.getClientRects()[0]; if (c) { top = c.top; bottom = c.bottom; } break; }
  if (top < 0 || bottom > innerHeight) window.scrollTo({ left: pageXOffset, top: pageYOffset + top - innerHeight / 3, behavior: "instant" });
};
const hooks = {
  words() { return document.body ? document.body.innerText : ""; },
  tick(...a) { if (farOf.size) sweepFar(); return tick(...a); }, jobs() { $.jobs(); },
  answer(id, ok, status, text, url, headers) { const x = asks.get(id); if (!ok) asks.delete(id); x?.head({ ok, status, text, url, headers }); },
  piece(id, b) { asks.get(id)?.piece(b); }, ended(id, why) { const x = asks.get(id); asks.delete(id); x?.over(why); },
  opened(id, name) { sockets.get(id)?.opened(name); }, said(id, v) { sockets.get(id)?.said(v); }, hungUp(id, code, why, clean) { const x = sockets.get(id); sockets.delete(id); x?.shut(code, why, clean); },
  halt() { for (const [id, x] of [...asks]) { dropAsk(id); if (x.stop) x.stop(); else x.over("stopped"); } },
  picture(url, ok) { settlePicture(url, ok); }, font() { tallyFonts(); }, sheet(url, ok) { const l = sheets.get(url); sheets.delete(url); for (const f of l ?? []) f(ok); },
  heardFrom, becomeWorker,
  work, workModule,
  workerLost(id) { const x = workers.get(id); workers.delete(id); x?.lost(); },
  settled() { if (framesPending(document) || readerIn(document)) return false; for (const x of asks.values()) if (x.holds) return false; return true; },
  waiting() { return asks.size + pictures.size; },
  script(e) { return reach(document, e); }, blocked() { return of(document).parser.blocked; }, late() { return of(document).parser.late.shift() ?? null; },
  isModule(e) { return scriptKind(e) === "module"; }, module(e) { return runModule(e, e.text); },
  /** Fetches and runs a script everything else waits for. */
  run(e) {
    const p = readerIn(document), heads = headsOf(e, e.src); if (p) p.blocked = null;
    let got = { ok: false, headers: [] };
    if (heads) { got = local(e.src) ?? askNow("GET", e.src, heads.includes("cors") ? heads : ["float-plain", "1", ...heads], ""); if (got.ok && got.status >= 400) $.log(`${got.url} answered ${got.status}`); got = vetScript(e, got, heads.includes("cors")); }
    during(document, () => finishScript({ e, got }));
  },
  /** Brings what the parser has made to life. */
  grown() { enliven(document); },
  parsed() { of(document).parser.over = true; $.call($.pEnd, document); settleIn(document); for (const e of $.call($.queryAll, document, "[autofocus]")) { setFocus(e); break; } },
  stage(s) { setStageOf(document, s); },
  ready() { fire(document, "DOMContentLoaded", { bubbles: true }); },
  loaded() { stage = "complete"; queueTask(tallyFonts); fire(document, "readystatechange"); fire(window, "load"); fire(window, "pageshow", { persisted: false }, PageTransitionEvent); if (here().hash) toFragment(); },
  leave() { for (const w of windowsHere()) { fire(w, "pagehide", { persisted: false }, PageTransitionEvent); fire(w, "unload"); } areas.local.save(); areas.session.save(); saveBases(); },
  unhandled(p, v) { if (fire(window, "unhandledrejection", { cancelable: true, promise: p, reason: v }, PromiseRejectionEvent)) $.log("Uncaught (in promise) " + (isObj(v) && !v.stack ? show(v, 0, []) : spelled(v))); },
  resized() { fire(window, "resize"); choosePictures(); }, scrolled,
  /** Goes through the part of the history that this page made itself; answers whether that got there. */
  travelled(n) {
    if (place_ + n < 0 || place_ + n >= entries.length) return false;
    const from = entries[place_].url, e = entries[place_ += n];
    $.pageUrl(e.url);
    if (e.url.includes("#") || from.includes("#")) toFragment();
    fire(window, "popstate", { state: e.state }, PopStateEvent);
    if (from !== e.url && from.replace(/#.*$/, "") === e.url.replace(/#.*$/, "")) fire(window, "hashchange", { oldURL: from, newURL: e.url }, HashChangeEvent);
    return true;
  },
  /** Tells the page how many stops the tab made before it, and what a script said about this one. */
  placed(count, state) { stopsBefore = count; if (state) try { entries[0].state = JSON.parse(state); } catch { } },
  move(x, y, buttons, held) {
    const t = hitAt(x, y) ?? document.documentElement;
    if (!t) return;
    if (t !== mouse.over) {
      const old = mouse.over?.isConnected ? mouse.over : null, up = (e) => { const l = []; for (; e; e = above(e)) l.push(e); return l; }, a = up(old), b = up(t);
      mouse.over = t; $.hover(t);
      if (old) { point("pointerout", old, x, y, { relatedTarget: t }); point("mouseout", old, x, y, { relatedTarget: t }); for (const e of a) if (!b.includes(e)) { point("pointerleave", e, x, y, { bubbles: false, relatedTarget: t }); point("mouseleave", e, x, y, { bubbles: false, relatedTarget: t }); } }
      point("pointerover", t, x, y, { relatedTarget: old }); point("mouseover", t, x, y, { relatedTarget: old });
      for (const e of b.reverse()) if (!a.includes(e)) { point("pointerenter", e, x, y, { bubbles: false, relatedTarget: old }); point("mouseenter", e, x, y, { bubbles: false, relatedTarget: old }); }
    }
    if (sliding && buttons & 1) { if (sliding.localName === "input") slideAt(sliding, x); else { const o = t.closest?.("option"); if (o && sliding.contains(o) && !shutOption(o)) choose_(sliding, o, { shiftKey: sliding.multiple }); } }
    else if (picking && buttons & 1) pickOn(x, y); else picking = null;
    point("pointermove", t, x, y, { buttons, pointerId: 1, pointerType: "mouse", isPrimary: true, ...held }); point("mousemove", t, x, y, { buttons, ...held });
    mouse.at = [x, y];
  },
  down(x, y, button, held) {
    const t = hitAt(x, y) ?? document.documentElement, now = $.clock();
    mouse.count = now - mouse.last < 400 && mouse.on === t ? mouse.count + 1 : 1; mouse.last = now; mouse.down = mouse.on = t; mouse.button = button;
    $.press(t);
    const init = { button, buttons: 1 << button, detail: mouse.count, pointerId: 1, pointerType: "mouse", isPrimary: true, ...held };
    point("pointerdown", t, x, y, init);
    if (!point("mousedown", t, x, y, init)) return;
    let f = t; while (f && !canFocus(f) && !(own.get(f)?.shadow && of(own.get(f).shadow).delegates && (holds(own.get(f).shadow, focused) || delegateOf(f)))) f = slotFor(f) ?? above(f);
    const l = t.closest?.("label")?.control;
    if (f || !l) setFocus(f ?? null, { preventScroll: true });
    if (button === 0 && t.closest) {
      const l = t.closest("select, input");
      if (l && !disabledNow(l)) {
        if (l.localName === "select") { if (!isList(l)) openFor(l); else { const o = t.closest("option"); sliding = l; of(l).was = optionsOf(l).map((x) => x.selected).join(); if (o && !shutOption(o)) choose_(l, o, held); } }
        else if (l.type === "range") { sliding = l; of(l).was = l.value; slideAt(l, x); }
        else if (opens(l) && !l.readOnly && l.type !== "color" && (l.type in kindsOf ? x > rectOf(l).right - 24 : !shownOf(l) || mouse.count === 2)) openFor(l);
      }
    }
    if (button === 0) pickFrom(t, f && typing(f) ? f : null, x, y, held);
  },
  up(x, y, button, held) {
    const t = hitAt(x, y) ?? document.documentElement, init = { button, buttons: 0, detail: mouse.count, pointerId: 1, pointerType: "mouse", isPrimary: true, ...held };
    $.press(null); picking = null; const slid = sliding; sliding = null;
    point("pointerup", t, x, y, init); point("mouseup", t, x, y, init);
    if (slid) { const now = slid.localName === "select" ? optionsOf(slid).map((o) => o.selected).join() : slid.value; if (now !== of(slid).was) { if (slid.localName === "select") fire(slid, "input", { bubbles: true, composed: true }); fire(slid, "change", { bubbles: true }); } }
    let c = mouse.down; const over = []; for (let e = t; e; e = above(e)) over.push(e); while (c && !over.includes(c)) c = above(c);
    mouse.down = null;
    if (!c) return;
    if (button === 0) { point("click", c, x, y, init); if (mouse.count === 2) point("dblclick", c, x, y, init); } else { if (button === 2 && point("contextmenu", c, x, y, init)) asked = [x, y, c.closest?.("a[href], area[href]")?.href ?? "", c.localName === "img" ? c.currentSrc || c.src : ""]; if (point("auxclick", c, x, y, init) && button === 1) { const l = c.closest?.("a[href], area[href]"); if (l) $.go(l.href, "GET", "", "", false, true); } }
  },
  wheel(x, y, dx, dy, held) {
    const t = hitAt(x, y) ?? document.documentElement;
    if (!fire(t, "wheel", { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, deltaX: dx, deltaY: dy, ...held }, WheelEvent)) return;
    scrollFrom(t, dx, dy);
  },
  /** What the window saw: the mouse, or a key with its name, place and text. */
  kin, breached,
  input(what, a) {
    if (what === "down" || what === "key") touchedAt = activeAt = $.clock();
    if (what === "blur") { if (focused) setFocus(null); return true; }
    if (passOn(what, a)) return true;
    if (what === "login") { fillLogin(a[0], a[1]); return true; }
    if (what === "down" || what === "key" && a[2] === "Enter") noteLogin();
    const bits = (n) => ({ shiftKey: !!(n & 1), ctrlKey: !!(n & 4), altKey: !!(n & 8), metaKey: !!(n & 64) }), h = hooks;
    Object.assign(keysHeld, bits(a[what === "wheel" ? 4 : what === "key" || what === "keyUp" ? 0 : 3]));
    const held = { ...keysHeld };
    switch (what) {
      case "pull": window.scrollTo(a[0] < 0 ? pageXOffset : a[0], a[1] < 0 ? pageYOffset : a[1]); return true;
      case "move": h.move(a[0], a[1], a[2], held); return true; case "down": h.down(a[0], a[1], a[2], held); return true; case "up": h.up(a[0], a[1], a[2], held); return true;
      case "wheel": h.wheel(a[0], a[1], a[2], a[3], held); return true; case "leave": $.hover(null); return true;
      case "key": return h.key(a[2], a[3], a[4], held, !!a[1]); case "keyUp": h.keyUp(a[2], a[3], held); return true; case "paste": h.paste(a[0]); return true;
    }
    return false;
  },
  cursor() {
    const e = mouse.over;
    if (farOver?.isConnected && of(farOver).cursor_) return of(farOver).cursor_;
    if (!e?.isConnected) return "default";
    const c = $.call($.style, e, "cursor");
    if (c && c !== "auto") return c;
    return e.closest("a[href], area[href], label, summary, button, select") ? (e.closest("a[href], area[href]") ? "pointer" : "default") : typing(e) || canEdit(e) ? "text" : "default";
  },
  /** Marks where the page says `word`, scrolls to the next of those places, and tells how many there are. */
  find(word, step) {
    const all = [], root = document.body ?? document.documentElement;
    if (word.trim() && root) {
      // All of the text in one, with something no word has between blocks.
      const nodes = [], starts = []; let text = "", last = null;
      const blocks = new Map(), blockOf = (e) => { if (blocks.has(e)) return blocks.get(e); const b = e.parentElement && /^(inline|contents)$/.test($.call($.style, e, "display")) ? blockOf(e.parentElement) : e; blocks.set(e, b); return b; };
      const walk = document.createTreeWalker(root, 5, (n) => n.nodeType === 3 || !/^(script|style|noscript|template|textarea|select|br)$/.test(n.localName) ? 1 : n.localName === "br" ? 1 : 2);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        if (n.nodeType !== 3) { if (n.localName === "br") text += "\n"; continue; }
        const b = blockOf(n.parentElement ?? root); if (b !== last) { text += "\uffff"; last = b; }
        nodes.push(n); starts.push(text.length); text += n.data;
      }
      const say = new RegExp(word.trim().replace(/[\\^$.*+?()[\]{}|\/-]/g, "\\$&").replace(/\s+/g, "\\s+"), "giu"), r = document.createRange(); let i = 0;
      for (let m; all.length < 1000 && (m = say.exec(text));) {
        if (!m[0]) { say.lastIndex++; continue; }
        const from = m.index, to = from + m[0].length;
        while (i + 1 < nodes.length && starts[i + 1] <= from) i++;
        let j = i; while (j + 1 < nodes.length && starts[j + 1] < to) j++;
        r.setStart(nodes[i], Math.min(from - starts[i], nodes[i].data.length)); r.setEnd(nodes[j], to - starts[j]);
        const at = r.getClientRects(); if (at.length && $.call($.style, nodes[i].parentElement ?? root, "visibility") === "visible") all.push([nodes[i], r.startOffset, nodes[j], r.endOffset, at[0].top, at[0].bottom, at[0].left]);
      }
    }
    const old = finding;
    if (word !== old.word) finding = { word, at: Math.max(0, all.findIndex((x) => x[5] > 0)), last: null }; else finding.at = all.length ? (finding.at + step + all.length) % all.length : 0;
    const e = all[finding.at];
    if (e) { const p = e[0].parentElement; if (p) bringUp(e); } else if (!word && old.last) { try { selectionOf(document).setBaseAndExtent(...old.last); } catch { } }
    finding.last = e ? e.slice(0, 4) : null;
    $.found(all.flatMap((x) => x.slice(0, 4)), finding.at);
    return word.trim() ? `${all.length ? finding.at + 1 : 0} of ${all.length}` : "";
  },
  /** A key going down; `text` is what it types. Answers whether the page made use of it. */
  key(key, code, text, held, again) {
    const t = focused ?? document.body ?? document.documentElement, n = { Enter: 13, Escape: 27, Backspace: 8, Tab: 9, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, PageUp: 33, PageDown: 34, " ": 32, Shift: 16, Control: 17, Alt: 18 }[key] ?? (key.length === 1 ? upper(key).charCodeAt(0) : 0);
    if (!t) return false;
    const init = { bubbles: true, cancelable: true, composed: true, view: window, key, code, keyCode: n, which: n, repeat: !!again, ...held };
    if (!fire(t, "keydown", init, KeyboardEvent)) return true;
    if (text && !held.ctrlKey && !held.metaKey && !fire(t, "keypress", { ...init, charCode: key === "Enter" ? 13 : text.charCodeAt(0), keyCode: key === "Enter" ? 13 : text.charCodeAt(0) }, KeyboardEvent)) return true;
    const e = focused;
    if (key === "Tab") { keyed = null; $.press(null); const l = focusables(); if (l.length) { const i = l.indexOf(e); setFocus(l[(i + (held.shiftKey ? (i < 0 ? 0 : -1) : 1) + l.length) % l.length]); } return true; }
    if (typing(e)) {
      const [a, b] = caret(e), to = (p) => putCaret(e, held.shiftKey ? Math.min(a, p) : p, held.shiftKey ? Math.max(b, p) : p), v = shownOf(e);
      switch (key) {
        case "Backspace": type(e, "", held.ctrlKey || held.altKey ? "deleteWordBackward" : "deleteContentBackward"); return true; case "Delete": type(e, "", "deleteContentForward"); return true;
        case "ArrowLeft": to(held.ctrlKey ? v.slice(0, a).replace(/[\p{L}\p{N}_]*[^\p{L}\p{N}_]*$/u, "").length : a !== b && !held.shiftKey ? a : Math.max(0, a - 1)); return true; case "ArrowRight": to(held.ctrlKey ? b + v.slice(b).match(/^[^\p{L}\p{N}_]*[\p{L}\p{N}_]*/u)[0].length : a !== b && !held.shiftKey ? b : Math.min(v.length, b + 1)); return true; case "Home": to(held.ctrlKey ? 0 : v.lastIndexOf("\n", a - 1) + 1); return true; case "End": { const i = held.ctrlKey ? -1 : v.indexOf("\n", b); to(i < 0 ? v.length : i); return true; }
        case "ArrowUp": case "ArrowDown": if (held.altKey && opens(e)) { openFor(e); return true; } if (steps(e)) { stepUser(e, key === "ArrowUp" ? 1 : -1); return true; } if (key === "ArrowDown" && e.list) { openFor(e); return true; } if (e.localName !== "textarea") return true; { const s = v.lastIndexOf("\n", a - 1) + 1, col = a - s; if (key === "ArrowUp") { if (s === 0) return true; const p = v.lastIndexOf("\n", s - 2) + 1; to(Math.min(p + col, s - 1)); } else { const q = v.indexOf("\n", a); if (q < 0) return true; const r = v.indexOf("\n", q + 1); to(Math.min(q + 1 + col, r < 0 ? v.length : r)); } return true; }
        case "Enter": if (e.localName === "textarea") { type(e, "\n", "insertLineBreak"); return true; } { tellChange(e); const f = formOf(e); if (f) enterForm(f); return true; }
      }
      if (held.ctrlKey || held.metaKey) { if (lower(key) === "a") { e.select(); return true; } if (/^[zy]$/i.test(key)) { fieldBack(e, lower(key) === "y" || held.shiftKey); return true; } if (lower(key) === "c" || lower(key) === "x") { const cut = lower(key) === "x", got = clipboard(cut ? "cut" : "copy", e, ""); if (got !== null) $.copy(got); else if (a !== b && e.type !== "password") { $.copy(v.slice(a, b)); if (cut) type(e, "", "deleteByCut"); } return true; } return false; }
      if (text) { type(e, text, "insertText"); return true; }
      return false;
    }
    const text_ = editing(); if (text_ && editKey(text_, key, text, held)) return true;
    const sel = selectionOf(document);
    if (held.ctrlKey || held.metaKey) {
      if (lower(key) === "a") { const b = document.body ?? document.documentElement; if ($.call($.style, b, "user-select") !== "none") sel.selectAllChildren(b); return true; }
      if (lower(key) === "c" || lower(key) === "x") { const text = sel.toString(), got = clipboard(lower(key) === "x" ? "cut" : "copy", e ?? (sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement) ?? t, ""); if (got !== null) $.copy(got); else if (text) $.copy(text); return got !== null || !!text; }
    }
    if (held.shiftKey && !sel.isCollapsed && /^(Arrow|Home|End)/.test(key)) { const w = held.ctrlKey || held.altKey, u = { ArrowLeft: ["backward", w ? "word" : "character"], ArrowRight: ["forward", w ? "word" : "character"], ArrowUp: ["backward", "line"], ArrowDown: ["forward", "line"], Home: ["backward", w ? "documentboundary" : "lineboundary"], End: ["forward", w ? "documentboundary" : "lineboundary"] }[key]; sel.modify("extend", ...u); return true; }
    if (e?.localName === "input" && e.type === "range" && !disabledNow(e)) {
      const by = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[key];
      if (by) { stepUser(e, by); return true; }
      if (key === "Home" || key === "End") { slideTo(e, key === "Home" ? 0 : 1); fire(e, "change", { bubbles: true }); return true; }
    }
    if (e?.localName === "select" && !disabledNow(e) && !held.ctrlKey && !held.metaKey) {
      const l = optionsOf(e), open = !isList(e), from = e.multiple && of(e).last ? l.indexOf(of(e).last) : e.selectedIndex;
      let i = from;
      if (open && (key === " " || key === "Enter" || held.altKey && key === "ArrowDown")) { openFor(e); return true; }
      if (key === "ArrowUp" || key === "ArrowDown") do i += key === "ArrowUp" ? -1 : 1; while (l[i] && shutOption(l[i]));
      else if (key === "Home") i = l.findIndex((o) => !shutOption(o)); else if (key === "End") i = l.findLastIndex((o) => !shutOption(o));
      else if (text && text !== " ") {
        const now = $.clock(), s = of(e); s.word_ = now - (s.wordAt ?? 0) < 1000 ? s.word_ + lower(text) : lower(text); s.wordAt = now;
        const same = [...s.word_].every((c) => c === s.word_[0]), w = same ? s.word_[0] : s.word_, n = l.length, first = from + (same ? 1 : 0);
        for (let k = 0; k < n; k++) { const o = l[(first + k + n) % n]; if (!shutOption(o) && lower(o.label).startsWith(w)) { i = l.indexOf(o); break; } }
      } else i = -2;
      if (i !== -2) { if (l[i] && (i !== from || e.multiple)) { choose_(e, l[i], {}); tellChosen(e); } return true; }
    }
    if (e?.localName === "input" && e.type === "radio" && /^Arrow/.test(key) && !held.ctrlKey && !held.altKey && !held.metaKey) {
      const l = radiosOf(e).filter((x) => !disabledNow(x) && boxed(x)), n = l.length, to = l[(l.indexOf(e) + (key === "ArrowDown" || key === "ArrowRight" ? 1 : n - 1)) % n];
      if (to && to !== e) { setFocus(to); to.click(); } return true;
    }
    if (e && key === " " && !again && (/^(button|summary)$/.test(e.localName) || e.localName === "input" && /^(checkbox|radio|submit|image|reset|button|file|color)$/.test(e.type))) { if (!disabledNow(e)) { keyed = e; $.press(e); } return true; }
    if (e && key === "Enter") { if (e.localName === "input" && /^(checkbox|radio|range|color|file)$/.test(e.type)) { const f = formOf(e); if (f) enterForm(f); return true; } if (activates(e)) { e.click(); return true; } }
    if (key === "Escape") { const d = $.call($.queryAll, document, "dialog[open]").pop(); if (d && fire(d, "cancel", { cancelable: true })) d.close(); return !!d; }
    const page = innerHeight * 0.875, by = { ArrowDown: 40, ArrowUp: -40, PageDown: page, PageUp: -page, " ": held.shiftKey ? -page : page, Home: -1e9, End: 1e9 }[key];
    const aside = { ArrowLeft: -40, ArrowRight: 40 }[key];
    if ((by || aside) && !held.ctrlKey && !held.altKey && !held.metaKey) { scrollFrom(focused ?? mouse.over ?? document.documentElement, aside ?? 0, by ?? 0); return true; }
    return false;
  },
  keyUp(key, code, held) { const t = focused ?? document.body ?? document.documentElement; const go = !t || fire(t, "keyup", { bubbles: true, cancelable: true, composed: true, view: window, key, code, ...held }, KeyboardEvent); if (key === " " && keyed) { const e = keyed; keyed = null; $.press(null); if (go && e === focused && e.isConnected) e.click(); } },
  paste(text) { const h = editing(); if (h) { pasteInto(h, text); return; } const t = focused ?? document.body ?? document.documentElement; if (t && clipboard("paste", t, text) === null && typing(focused)) type(focused, focused.localName === "textarea" ? text : text.replace(/[\r\n]+/g, " "), "insertFromPaste"); },
  /** Where the user asked for a menu, and the link and the picture there. */
  context() { const a = asked; asked = null; return a; },
  /** Where the `<select>` is that was just opened, which choice it has, and all of them. */
  menu() { if (farMenu) { const m = farMenu; farMenu = null; farChoice = m.id; return m.list; } const e = opened; opened = null; if (!e?.isConnected) return null; const r = rectOf(e), at = [r.x, r.y, r.width, r.height];
    if (e.localName !== "select" && !e.list) return [...at, e.type === "color" ? -3 : -2, e.type, shownOf(e), e.min, e.max];
    choices = choicesOf(e);
    if (!choices.length && e.localName === "select") return null;
    return [...at, e.localName === "select" ? choices.findIndex((c) => c[1] === optionsOf(e)[e.selectedIndex]) : -1.25, ...choices.map(([name, o]) => (!o || shutOption(o) ? "\u0001" : "") + name)]; },
  choose(i, text = "") {
    if (farChoice) { $.kin("choose", [text], [farChoice, i], []); farChoice = 0; return; }
    const e = chooser, o = choices[i]?.[1]; chooser = null; choices = [];
    if (!e) return;
    if (e.localName === "select") { if (o && !shutOption(o) && optionsOf(e)[e.selectedIndex] !== o) { choose_(e, o, {}); tellChosen(e); } return; }
    const v = o ? o.value : i === -2 ? text : null; if (v === null || v === e.value) return;
    e.value = v; tellChosen(e);
  },
  /** Whether the page asks for a password, and what the user has just given. */
  login() { return passwordsHere().length ? "1" : ""; }, typed() { const t = noted; noted = ""; return t; },
  judge() { judgeFields(); }, badge() { fetchIcon(); },
  /** Whether the page has something to say about being left, once the user has touched it. */
  wary() { return touchedAt > 0 && windowsHere().some((w) => handlerOf(w, "beforeunload") || own.get(w)?.listeners?.get("beforeunload")?.length) ? "1" : ""; },
  /** Lets the page say whether anything would be lost if it were left now. */
  holds() { let held = ""; for (const w of windowsHere()) { const e = new BeforeUnloadEvent(own); of(e).trusted = true; if (!dispatch(w, e) || e.returnValue) held = "1"; } return held; },
  /** Lets a test in the page use the mouse and the keys. */
  automate(name) { Object.defineProperty(window, name, { value: hooks.input, configurable: true }); },
  title() { return document.title; }, link() { if (fault && fault.e === focused) { const r = rectOf(focused), [x, y] = originOf(docOf(focused)); return `!${Math.round(r.left + x)} ${Math.round(r.bottom + y)} ${fault.text}`; } const a = mouse.over?.closest?.("a[href], area[href]"); return a ? a.href : ""; }, icon() { return stage === "complete" ? iconUrl() : ""; },
};
dressAll();
builtins = Object.entries(Object.getOwnPropertyDescriptors(window));
return hooks;
