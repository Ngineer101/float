// The window

let stage = "loading", running = null, timeOrigin = $.clock();
const document = $.document();
of(document).parser = { sync: true, held: 0, closed: true, blocked: null, late: [], over: false };
const queueTask = (f, ms = 0) => { startTimer(f, ms, [], false); };

// Timers

const timers = new Map();
let timerId = 0, nesting = 0;
const startTimer = (f, ms, args, again) => {
  ms = Math.max(0, Number(ms) || 0);
  if (nesting > 4 && ms < 4) ms = 4;
  const id = ++timerId;
  timers.set(id, { id, f, args, at: $.clock() + ms, every: again ? Math.max(ms, 1) : -1, level: nesting + 1 });
  return id;
};
const timed = (f) => typeof f === "function" ? f : new Function(str(f));
let frames = [], frameId = 0;
const idle = [];
/** Runs what is due, answering how many milliseconds remain until the next, or -1 for never. */
const tick = (paint) => {
  const now = $.clock(), due = [...timers.values()].filter((t) => t.at <= now).sort((a, b) => a.at - b.at || a.id - b.id);
  for (const t of due) {
    if (!timers.has(t.id)) continue;
    if (t.every < 0) timers.delete(t.id); else t.at = Math.max(now, t.at) + t.every;
    nesting = t.level;
    guard(t.f, window, ...t.args);
    $.jobs();
    nesting = 0;
  }
  if (paint) {
    moveOn();
    const list = frames;
    frames = [];
    for (const x of list) if (!x.gone) { guard(x.f, window, frameTime); $.jobs(); }
    look();
  }
  if (timers.size === 0 && idle.length) { const x = idle.shift(); guard(x.f, window, { didTimeout: false, timeRemaining: () => 40 }); $.jobs(); }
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
  static revokeObjectURL(id) { blobs.delete(str(id)); }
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
/** `forEach`, `keys`, `values` and `entries` over pairs. */
const pairs = (c, list) => {
  const p = c.prototype, walk = (name, pick) => { $.hide(p, name, { *[name]() { for (let i = 0; i < list(this).length; i++) yield pick(list(this)[i]); } }[name], 7); };
  walk("entries", (x) => [x[0], x[1]]); walk("keys", (x) => x[0]); walk("values", (x) => x[1]);
  $.hide(p, Symbol.iterator, p.entries, 5);
  $.hide(p, "forEach", function forEach(f, self = undefined) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); for (let i = 0; i < list(this).length; i++) { const x = list(this)[i]; Reflect.apply(f, self, [x[1], x[0], this]); } }, 7);
};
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
const goTo = (to, replacing) => {
  const p = $.url(str(to), baseOf(document), document.characterSet);
  if (!p) oops("SyntaxError", `'${to}' is not a valid address.`);
  if (p[1] === "javascript:") { try { (0, eval)(decodeURIComponent(p[0].slice(11))); } catch (x) { report(x); } return; }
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
  $.go(p[0], "GET", "", "", !!replacing);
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
  state = structuredClone(state);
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
class File extends Blob { constructor(parts, name, o = {}) { need(arguments, 2, "File"); super(parts, o); of(this).name = str(name); of(this).date = o?.lastModified ?? Date.now(); } get name() { return of(this).name; } get lastModified() { return of(this).date; } get webkitRelativePath() { return ""; } }
class FileList { item(i) { return this[i] ?? null; } }
$.hide(FileList.prototype, Symbol.iterator, Array.prototype.values, 5);
class FileReader extends EventTarget {
  get readyState() { return of(this).state ?? 0; } get result() { return of(this).result ?? null; } get error() { return null; }
  readAsText(b) { readFile(this, b, (x) => $.bytes(x)); } readAsArrayBuffer(b) { readFile(this, b, (x) => x.slice(0)); } readAsBinaryString(b) { readFile(this, b, (x) => { let s = ""; for (const c of new Uint8Array(x)) s += String.fromCharCode(c); return s; }); } readAsDataURL(b) { readFile(this, b, (x) => `data:${b.type || "application/octet-stream"};base64,${$.base64(x)}`); }
  abort() { of(this).turn = {}; }
}
const readFile = (r, b, f) => { if (!(b instanceof Blob)) throw new TypeError("The argument is not a Blob"); const s = of(r), turn = s.turn = {}; s.state = 1; queueTask(() => { if (s.turn !== turn) return; fire(r, "loadstart", {}, ProgressEvent); s.result = f(of(b).bytes); s.state = 2; const init = { lengthComputable: true, loaded: b.size, total: b.size }; fire(r, "progress", init, ProgressEvent); fire(r, "load", init, ProgressEvent); fire(r, "loadend", init, ProgressEvent); }); };
constants(FileReader, { EMPTY: 0, LOADING: 1, DONE: 2 });
handlers(FileReader.prototype, ["loadstart", "progress", "load", "abort", "error", "loadend"]);
class FormData {
  constructor(form = undefined, by = undefined) { of(this).list = form === undefined ? [] : entriesOf(form, by).map(([k, v]) => [k, v instanceof Blob ? v : str(v)]); if (form !== undefined) fire(form, "formdata", { bubbles: true, formData: this }, FormDataEvent); }
  append(k, v, name = undefined) { of(this).list.push([str(k), entry(v, name)]); } delete(k) { of(this).list = of(this).list.filter((p) => p[0] !== str(k)); }
  get(k) { return of(this).list.find((p) => p[0] === str(k))?.[1] ?? null; } getAll(k) { return of(this).list.filter((p) => p[0] === str(k)).map((p) => p[1]); } has(k) { return of(this).list.some((p) => p[0] === str(k)); }
  set(k, v, name = undefined) { k = str(k); const l = of(this).list, i = l.findIndex((p) => p[0] === k); if (i < 0) l.push([k, entry(v, name)]); else { l[i] = [k, entry(v, name)]; of(this).list = l.filter((p, j) => j <= i || p[0] !== k); } }
}
const entry = (v, name) => v instanceof Blob ? (v instanceof File && name === undefined ? v : new File([v], name ?? "blob", { type: v.type })) : str(v);
pairs(FormData, (o) => of(o).list);
/** Line ends as forms send them. */
const crlf = (v) => typeof v === "string" ? v.replace(/\r\n?|\n/g, "\r\n") : v;
const multipart = (data) => { const mark = "----FloatFormBoundary" + crypto.randomUUID().replace(/-/g, "").slice(0, 16), out = [], q = (s) => s.replace(/"/g, "%22").replace(/\r?\n/g, "%0D%0A"); for (let [k, v] of data) { k = crlf(k); v = crlf(v); out.push(bytesOf(`--${mark}\r\nContent-Disposition: form-data; name="${q(k)}"${typeof v === "string" ? "" : `; filename="${q(v.name)}"\r\nContent-Type: ${v.type || "application/octet-stream"}`}\r\n\r\n`), typeof v === "string" ? bytesOf(v) : new Uint8Array(of(v).bytes), bytesOf("\r\n")); } out.push(bytesOf(`--${mark}--\r\n`)); return [whole_(joinBytes(out)), mark]; };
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
const dropAsk = (id) => { if (asks.delete(id)) $.drop(id); };
/** The body of an answer, part of which is still to come. */
class Coming { constructor() { this.list = []; this.done = false; this.why = null; this.wake = []; this.id = 0; } }
const comes = (c, b) => { if (b) c.list.push(new Uint8Array(b)); const l = c.wake; c.wake = []; for (const f of l) f(); };
const endComing = (c, why) => { if (c.done) return; c.done = true; c.why = why; comes(c); };
const moreOf = (c) => new Promise((f) => c.wake.push(f));
const allOf = async (c) => { while (!c.done) await moreOf(c); if (c.why) throw c.why; return c.list.length === 1 ? c.list[0].slice().buffer : whole_(joinBytes(c.list)); };
const streamComing = (c) => { let i = 0; return new ReadableStream({ type: "bytes", async pull(k) { while (i >= c.list.length && !c.done) await moreOf(c); if (i < c.list.length) { k.enqueue(c.list[i++].slice()); return; } if (c.why) { k.error(c.why); return; } k.close(); k.byobRequest?.respond(0); }, cancel() { if (!c.done) dropAsk(c.id); } }); };
const header = (k) => { k = lower(str(k)); if (!/^[!#$%&'*+\-.^_`|~\da-z]+$/.test(k)) throw new TypeError(`'${k}' is not a valid header name`); return k; };
class Headers {
  constructor(init = undefined) { of(this).list = []; if (init === undefined || init === null) return; if (init instanceof Headers) of(this).list = of(init).list.map((x) => [...x]); else if (init[Symbol.iterator]) for (const p of init) { const l = [...p]; if (l.length !== 2) throw new TypeError("Each header must be a pair"); this.append(l[0], l[1]); } else for (const k of Object.keys(init)) this.append(k, init[k]); }
  append(k, v) { k = header(k); v = str(v).trim(); if (/[\0\r\n]/.test(v)) throw new TypeError("The value is not valid"); const x = of(this).list.find((p) => p[0] === k); if (x && k !== "set-cookie") x[1] += ", " + v; else { of(this).list.push([k, v]); of(this).list.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0); } }
  delete(k) { k = header(k); of(this).list = of(this).list.filter((p) => p[0] !== k); } get(k) { k = header(k); return of(this).list.find((p) => p[0] === k)?.[1] ?? null; } has(k) { k = header(k); return of(this).list.some((p) => p[0] === k); }
  set(k, v) { this.delete(k); this.append(k, v); } getSetCookie() { return of(this).list.filter((p) => p[0] === "set-cookie").map((p) => p[1]); }
}
pairs(Headers, (o) => of(o).list);
/** A body's bytes, and the type they have unless told otherwise. */
const bodyOf = (v) => v === null || v === undefined ? [null, null] : v instanceof Blob ? [of(v).bytes, v.type || null] : v instanceof URLSearchParams ? [$.bytes(v.toString()), "application/x-www-form-urlencoded;charset=UTF-8"] : v instanceof FormData ? (() => { const [b, m] = multipart(v); return [b, `multipart/form-data; boundary=${m}`]; })() : v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? [whole_(bytesOf(v)), null] : v instanceof ReadableStream ? [v, null] : [$.bytes(str(v).toWellFormed()), "text/plain;charset=UTF-8"];
const body = {
  get body() { const s = of(this); if (s.body === null) return null; return s.stream ??= s.body instanceof ReadableStream ? s.body : s.body instanceof Coming ? streamComing(s.body) : streamOf(() => new Uint8Array(s.body.slice(0))); }, get bodyUsed() { const s = of(this); return !!(s.used || s.stream && own.get(s.stream).disturbed); },
  async arrayBuffer() { const s = of(this); if (s.used || s.stream && (own.get(s.stream).reader || own.get(s.stream).disturbed)) throw new TypeError("The body has already been read"); if (s.body === null) return new ArrayBuffer(0); s.used = true; if (s.body instanceof ReadableStream) { const l = []; for await (const c of s.body) l.push(typeof c === "string" ? bytesOf(c) : c); return whole_(joinBytes(l)); } return s.body instanceof Coming ? allOf(s.body) : s.body.slice(0); },
  async text() { const t = $.bytes(await this.arrayBuffer()); return t[0] === "\ufeff" ? t.slice(1) : t; }, async json() { return JSON.parse(await this.text()); }, async blob() { return new Blob([await this.arrayBuffer()], { type: this.headers.get("content-type") ?? "" }); }, async bytes() { return new Uint8Array(await this.arrayBuffer()); },
  async formData() { const t = await this.text(), f = new FormData(); const m = /boundary=("?)([^";]+)\1/.exec(this.headers.get("content-type") ?? ""); if (!m) { for (const [k, v] of new URLSearchParams(t)) f.append(k, v); return f; } for (const part of t.split("--" + m[2]).slice(1, -1)) { const i = part.indexOf("\r\n\r\n"), n = /name="([^"]*)"/.exec(part), file = /filename="([^"]*)"/.exec(part.slice(0, i)), v = part.slice(i + 4, -2); f.append(n?.[1] ?? "", file ? new File([v], file[1]) : v); } return f; },
};
class Request {
  constructor(to, init = {}) {
    need(arguments, 1, "Request");
    const s = of(this), from = to instanceof Request ? of(to) : null, p = from ? null : $.url(str(isObj(to) ? to.href ?? to : to), baseOf(document), document.characterSet);
    if (!from && !p) throw new TypeError(`Failed to parse URL from ${to}`);
    if (p && (p[2] || p[3])) throw new TypeError("The address holds a password");
    s.url = from ? from.url : p[0]; const m = init.method === undefined ? from?.method ?? "GET" : str(init.method);
    if (!/^[!#$%&'*+\-.^_`|~\w]+$/.test(m)) throw new TypeError(`'${m}' is not a valid method`); if (/^(connect|trace|track)$/i.test(m)) throw new TypeError(`'${m}' is not allowed`);
    s.method = /^(get|head|post|put|delete|options)$/i.test(m) ? upper(m) : m; s.headers = new Headers(init.headers ?? from?.headers);
    if (init.body !== undefined && init.body !== null && /^(GET|HEAD)$/.test(s.method)) throw new TypeError("This method can't have a body");
    const [b, type] = init.body === undefined && from ? [from.body, null] : bodyOf(init.body); s.body = b; if (type && !s.headers.has("content-type")) s.headers.append("content-type", type);
    s.signal = init.signal ?? from?.signal ?? new AbortSignal(own); for (const [k, v] of [["mode", "cors"], ["credentials", "same-origin"], ["cache", "default"], ["redirect", "follow"], ["referrer", "about:client"], ["referrerPolicy", ""], ["integrity", ""], ["keepalive", false]]) s[k] = init[k] ?? from?.[k] ?? v;
  }
  clone() { if (this.bodyUsed) throw new TypeError("The body has already been read"); return new Request(this); } get destination() { return ""; } get duplex() { return "half"; }
}
for (const k of ["url", "method", "headers", "signal", "mode", "credentials", "cache", "redirect", "referrer", "referrerPolicy", "integrity", "keepalive"]) Object.defineProperty(Request.prototype, k, { get() { return of(this)[k]; }, enumerable: true, configurable: true });
mix(Request, body);
class Response {
  constructor(b = null, init = {}) { const s = of(this), n = init?.status ?? 200; if (n < 200 || n > 599) throw new RangeError("The status is out of range"); const [x, type] = bodyOf(b); if (x !== null && [101, 204, 205, 304].includes(n)) throw new TypeError("This status can't have a body"); Object.assign(s, { status: n, statusText: str(init?.statusText ?? ""), headers: new Headers(init?.headers), body: x, type: "default", url: "", redirected: false }); if (type && !s.headers.has("content-type")) s.headers.append("content-type", type); }
  get ok() { const n = of(this).status; return n >= 200 && n < 300; }
  clone() { if (this.bodyUsed) throw new TypeError("The body has already been read"); const s = of(this), r = new Response(); Object.assign(of(r), s, { headers: new Headers(s.headers), stream: undefined }); if (s.body instanceof ReadableStream) { const [a, b] = teeOf(own.get(s.body)).map((x) => x.self); s.body = a; s.stream = undefined; of(r).body = b; } return r; }
  static error() { const r = new Response(); Object.assign(of(r), { status: 0, type: "error" }); return r; } static json(v, init = {}) { const h = new Headers(init.headers); if (!h.has("content-type")) h.set("content-type", "application/json"); return new Response(JSON.stringify(v), { ...init, headers: h }); } static redirect(u, n = 302) { return new Response(null, { status: 200, headers: { location: $.url(str(u), baseOf(document), document.characterSet)[0] } }); }
}
for (const k of ["status", "statusText", "headers", "type", "url", "redirected"]) Object.defineProperty(Response.prototype, k, { get() { return of(this)[k]; }, enumerable: true, configurable: true });
mix(Response, body);
/** Fetches `data:` and `blob:` addresses without the network. */
const local = (url) => { if (url.startsWith("blob:")) { const b = blobs.get(url.replace(/#.*/, "")); return b ? { ok: true, status: 200, text: "OK", url, headers: ["content-type", b.type], bytes: of(b).bytes } : { ok: false, why: "The blob is gone" }; } return null; };
const request = (method, url, headers, body_, f) => { const l = local(url); if (l) { queueTask(() => f(l)); return 0; } return ask(method, url, headers, body_, f); };
const requestParts = (method, url, headers, body_, x) => { const l = local(url); if (l) { queueTask(() => { x.head(l); if (!l.ok) return; if (l.bytes.byteLength) x.piece(l.bytes); x.over(""); }); return 0; } return askParts(method, url, headers, body_, x); };
const fetch = function fetch(to, init = undefined) {
  return new Promise((ok, no) => {
    const r = new Request(to, init), s = of(r);
    if (s.signal.aborted) { no(s.signal.reason); return; }
    let over = false, id = 0, coming = null;
    s.signal.addEventListener("abort", () => { if (over) return; over = true; dropAsk(id); no(s.signal.reason); if (coming) endComing(coming, s.signal.reason); });
    const x = {
      head(a) {
        if (over) return;
        if (!a.ok) { over = true; no(new TypeError("Failed to fetch")); return; }
        const res = new Response(), t = of(res); const h = new Headers(); for (let i = 0; i < a.headers.length; i += 2) { try { h.append(a.headers[i], a.headers[i + 1]); } catch { } }
        coming = new Coming(); coming.id = id;
        Object.assign(t, { status: a.status, statusText: a.text, headers: h, url: a.url.replace(/#.*/, ""), redirected: a.url.replace(/#.*/, "") !== s.url.replace(/#.*/, ""), body: [204, 304].includes(a.status) ? null : coming, type: $.url(a.url)?.[10] === here().origin ? "basic" : "cors" });
        ok(res);
      },
      piece(b) { if (!over) comes(coming, b); }, over(why) { if (over) return; over = true; if (!coming) { no(new TypeError("Failed to fetch")); return; } endComing(coming, why ? new TypeError("The connection was lost") : null); },
    };
    const send = (b) => { id = requestParts(s.method, s.url, [...s.headers].flat().concat(s.credentials === "omit" ? ["float-credentials", "omit"] : s.credentials === "include" ? ["float-credentials", "include"] : []), b ?? "", x); };
    if (s.body instanceof ReadableStream || s.body instanceof Coming) new Response(s.body instanceof Coming ? streamComing(s.body) : s.body).arrayBuffer().then(send, no); else send(s.body);
  });
};
class XMLHttpRequestEventTarget extends EventTarget { }
handlers(XMLHttpRequestEventTarget.prototype, ["loadstart", "progress", "abort", "error", "load", "timeout", "loadend"]);
class XMLHttpRequestUpload extends XMLHttpRequestEventTarget { }
class XMLHttpRequest extends XMLHttpRequestEventTarget {
  constructor() { super(); Object.assign(of(this), { state: 0, headers: [], got: null, kind: "", ms: 0, creds: false }); }
  get readyState() { return of(this).state; } get status() { return of(this).got?.status ?? 0; } get statusText() { return of(this).got?.text ?? ""; } get responseURL() { return of(this).got?.url.replace(/#.*/, "") ?? ""; } get upload() { return of(this).up ??= new XMLHttpRequestUpload(); }
  get responseType() { return of(this).kind; } set responseType(v) { if (["", "text", "json", "blob", "arraybuffer", "document"].includes(v)) of(this).kind = v; } get timeout() { return of(this).ms; } set timeout(v) { of(this).ms = +v || 0; } get withCredentials() { return of(this).creds; } set withCredentials(v) { of(this).creds = !!v; }
  get responseText() { const s = of(this); if (s.kind !== "" && s.kind !== "text") oops("InvalidStateError", "The response is not text."); s.fresh?.(); s.fresh = null; return s.got && s.state > 2 ? s.words ??= textIn(s.got.bytes, this.getResponseHeader("content-type") ?? "") : ""; }
  get responseXML() { return this.responseText ? new DOMParser().parseFromString(this.responseText, /html/.test(this.getResponseHeader("content-type") ?? "") ? "text/html" : "text/xml") : null; }
  get response() { const s = of(this); if (s.kind === "" || s.kind === "text") return this.responseText; if (s.state !== 4 || !s.got) return null; if (s.value !== undefined) return s.value; try { return s.value = s.kind === "json" ? JSON.parse($.bytes(s.got.bytes)) : s.kind === "blob" ? new Blob([s.got.bytes], { type: this.getResponseHeader("content-type") ?? "" }) : s.kind === "arraybuffer" ? s.got.bytes : new DOMParser().parseFromString($.bytes(s.got.bytes), "text/html"); } catch { return null; } }
  open(method, url, _async = true) { need(arguments, 2, "open"); const p = $.url(str(url), baseOf(document), document.characterSet); if (!p) oops("SyntaxError", `'${url}' is not a valid address.`); const s = of(this); if (_async === false) $.log("XMLHttpRequest: a page can't wait for an answer here; it comes later"); dropAsk(s.id); Object.assign(s, { turn: null, up: s.up, method: /^(get|head|post|put|delete|options)$/i.test(method) ? upper(method) : str(method), url: p[0], headers: [], got: null, words: undefined, value: undefined, sent: false, over: false }); setStage(this, 1); }
  setRequestHeader(k, v) { const s = of(this); if (s.state !== 1 || s.sent) oops("InvalidStateError", "The request is not open."); k = header(k); const x = s.headers.find((h) => h[0] === k); if (x) x[1] += ", " + v; else s.headers.push([k, str(v).trim()]); }
  overrideMimeType(v) { of(this).mime = v; }
  getResponseHeader(k) { const h = of(this).got?.headers ?? []; k = lower(str(k)); const out = []; for (let i = 0; i < h.length; i += 2) if (lower(h[i]) === k) out.push(h[i + 1]); return out.length ? out.join(", ") : null; }
  getAllResponseHeaders() { const h = of(this).got?.headers ?? [], out = []; for (let i = 0; i < h.length; i += 2) out.push(`${lower(h[i])}: ${h[i + 1]}\r\n`); return out.sort().join(""); }
  send(v = null) {
    const s = of(this);
    if (s.state !== 1 || s.sent) oops("InvalidStateError", "The request is not open.");
    const [b, type] = /^(GET|HEAD)$/.test(s.method) ? [null, null] : bodyOf(v);
    if (type && !s.headers.some((h) => h[0] === "content-type")) s.headers.push(["content-type", type]);
    s.sent = true; fire(this, "loadstart", {}, ProgressEvent);
    let last = 0; const list = [], turn = s.turn = {};
    const size = () => { const n = list.reduce((n, b) => n + b.length, 0), all = +this.getResponseHeader("content-length") || 0; return { lengthComputable: all > 0 && !this.getResponseHeader("content-encoding"), loaded: n, total: this.getResponseHeader("content-encoding") ? 0 : all }; };
    const gather = () => { if (s.got) { s.got.bytes = whole_(joinBytes(list)); s.words = undefined; } };
    const end = (type_) => { if (s.over) return; s.over = true; const init = type_ === "load" ? size() : { loaded: 0, total: 0 }; if (type_ !== "load") s.got = null; else gather(); s.fresh = null; setStage(this, 4); if (s.turn !== turn) return; if (type_ !== "load" && s.up) { fire(s.up, type_, init, ProgressEvent); fire(s.up, "loadend", init, ProgressEvent); } fire(this, type_, init, ProgressEvent); if (s.turn === turn) fire(this, "loadend", init, ProgressEvent); };
    s.end = end;
    if (s.ms > 0) queueTask(() => { if (!s.over && s.turn === turn) { dropAsk(s.id); end("timeout"); } }, s.ms);
    if (b !== null && s.up) { const n = b.byteLength ?? b.length ?? 0; fire(s.up, "loadstart", { lengthComputable: true, loaded: 0, total: n }, ProgressEvent); s.sentUp = () => { const i = { lengthComputable: true, loaded: n, total: n }; for (const t of ["progress", "load", "loadend"]) fire(s.up, t, i, ProgressEvent); }; }
    s.id = requestParts(s.method, s.url, s.headers.flat().concat(s.creds ? ["float-credentials", "include"] : []), b ?? "", {
      head: (a) => { if (s.over || s.turn !== turn) return; if (!a.ok) { end("error"); return; } s.sentUp?.(); s.sentUp = null; s.got = a; a.bytes = new ArrayBuffer(0); setStage(this, 2); },
      piece: (p) => { if (s.over || s.turn !== turn) return; list.push(new Uint8Array(p)); s.fresh = gather; const t = performance.now(); if (s.state < 3 || t - last > 50) { last = t; setStage(this, 3); if (s.turn === turn) fire(this, "progress", size(), ProgressEvent); } },
      over: (why) => { if (s.over || s.turn !== turn) return; if (why) { end("error"); return; } if (s.state < 3) setStage(this, 3); if (s.turn === turn) { fire(this, "progress", size(), ProgressEvent); end("load"); } },
    });
  }
  abort() { const s = of(this); dropAsk(s.id); if (s.sent && !s.over) s.end("abort"); if (s.state === 4) s.state = 0; s.got = null; }
}
const setStage = (x, n) => { of(x).state = n; fire(x, "readystatechange"); };
handlers(XMLHttpRequest.prototype, ["readystatechange"]);
for (const [i, k] of ["UNSENT", "OPENED", "HEADERS_RECEIVED", "LOADING", "DONE"].entries()) constants(XMLHttpRequest, { [k]: i });
expose(Headers, Request, Response, XMLHttpRequestEventTarget, XMLHttpRequestUpload, XMLHttpRequest);

// Scripts, pictures and other files

const pictures = new Map();
const loadImage = (e) => { const u = e.currentSrc; if (!u) { pictures.delete(e); return; } if (pictures.get(e) === u && $.pictureSize(u)) return; pictures.set(e, u); if ($.pictureSize(u)) queueTask(() => settlePicture(u, true)); else $.want(u); };
/** Tells every element showing a picture how it went. */
const settlePicture = (url, ok) => { for (const [e, u] of [...pictures]) if (u === url) { pictures.delete(e); if (ok) of(e).broken = false; fire(e, ok ? "load" : "error"); } };
const loadLink = (e) => {
  const href = e.href, rel = lower(e.rel);
  if (!href || of(e).got === href) return;
  if (/(^|\s)(stylesheet)(\s|$)/.test(rel)) { of(e).got = href; const done = (ok) => fire(e, ok ? "load" : "error"); if ($.sheetText(href) !== null) queueTask(() => done(true)); else (sheets.get(href) ?? sheets.set(href, []).get(href)).push(done); $.wantSheet(href); }
  else if (/(^|\s)(preload|modulepreload|prefetch)(\s|$)/.test(rel)) { of(e).got = href; queueTask(() => fire(e, "load")); }
};
const sheets = new Map();
const scriptKind = (e) => { const t = lower((e.getAttribute("type") ?? (e.getAttribute("language") ? "text/" + e.getAttribute("language") : "")).trim()); return t === "" || /^(text|application)\/(x-)?(java|ecma|j|live)script(1\.\d)?$/.test(t) ? "classic" : t === "module" ? "module" : t === "importmap" ? "importmap" : ""; };
const execute = (e, text, url) => { const saved = running, w = viewOf(e); running = e; try { $.run(text, url, w); } catch (x) { report(x, w); } running = saved; $.jobs(); };
const importMap = (text) => { try { const m = JSON.parse(text), out = []; for (const [k, v] of Object.entries(m.imports ?? {})) out.push(/^(\.{0,2}\/|[a-z]+:)/i.test(k) ? $.url(k, baseOf(document), document.characterSet)?.[0] ?? k : k, $.url(v, baseOf(document), document.characterSet)?.[0] ?? v); $.importMap(out); } catch (x) { report(x); } };
let moduleId = 0;
const runModule = (e, text) => { const src = e.getAttribute("src"), url = src !== null ? e.src : `${baseOf(document).replace(/#.*/, "")}#module-${++moduleId}`; const p = src !== null ? $.module(url) : $.module(url, text); return p.then(() => { if (src !== null) fire(e, "load"); }, (x) => { report(x); if (src !== null) fire(e, "error"); }); };
/** Runs a script a page has put in, once its text is here. */
const runScript = (e) => {
  const s = of(e), src = e.getAttribute("src");
  if (s.started || src === null && e.text === "" || !e.isConnected) return;
  const kind = scriptKind(e);
  if (kind === "") return;
  s.started = true;
  if (kind === "classic" && e.noModule) return;
  if (kind === "importmap") { importMap(e.text); return; }
  if (kind === "module") { runModule(e, e.text); return; }
  if (src === null) { execute(e, e.text, docOf(e).URL); return; }
  if (!e.src || src === "") { queueTask(() => fire(e, "error")); return; }
  loadScript(e, !e.async);
};
let ordered = [];
const loadScript = (e, inOrder) => {
  const x = { e, got: null };
  if (inOrder) ordered.push(x);
  ask("GET", e.src, ["float-kind", "script"], "", (a) => {
    x.got = a;
    if (!inOrder) { finishScript(x); return; }
    while (ordered.length && ordered[0].got) finishScript(ordered.shift());
  }, false);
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
  const place = { get href() { return f.url; }, set href(v) { goFrame(e, v); }, assign(v) { goFrame(e, v); }, replace(v) { goFrame(e, v); }, reload() { goFrame(e, f.url); }, toString() { return f.url; } };
  ["protocol", "username", "password", "host", "hostname", "port", "pathname", "search", "hash", "origin"].forEach((k) => Object.defineProperty(place, k, { get() { try { return new URL(f.url)[k]; } catch { return ""; } }, enumerable: true }));
  Object.defineProperties(w, Object.getOwnPropertyDescriptors({
    get document() { return f.document; }, get location() { return place; }, set location(v) { goFrame(e, v); }, get parent() { return viewOf(e); }, get top() { return window; }, get frameElement() { return e; }, get customElements() { return of(w).registry; }, get self() { return w; }, get window() { return w; }, get frames() { return w; }, get length() { return 0; }, get name() { return e.name; }, get closed() { return !e.isConnected; }, opener: null,
    get innerWidth() { return e.clientWidth; }, get innerHeight() { return e.clientHeight; }, get scrollX() { return $.call($.scrolled, e)[0]; }, get scrollY() { return $.call($.scrolled, e)[1]; }, get pageXOffset() { return $.call($.scrolled, e)[0]; }, get pageYOffset() { return $.call($.scrolled, e)[1]; },
    getSelection() { return f.document.getSelection(); }, addEventListener(...a) { return EventTarget.prototype.addEventListener.apply(w, a); }, removeEventListener(...a) { return EventTarget.prototype.removeEventListener.apply(w, a); }, dispatchEvent(ev) { return EventTarget.prototype.dispatchEvent.call(w, ev); }, postMessage(data) { const copied = structuredClone(data); queueTask(() => dispatch(w, new MessageEvent("message", { data: copied, origin: location.origin, source: window }))); }, stop() { }, focus() { }, blur() { }, close() { }, scrollTo(x = 0, y = 0) { const a = $.call($.scrolled, e); if (isObj(x)) { y = x.top ?? a[1]; x = x.left ?? a[0]; } $.call($.scrollBox, e, +x || 0, +y || 0); const b = $.call($.scrolled, e); if (a[0] !== b[0] || a[1] !== b[1]) queueTask(() => { fire(f.document, "scroll", { bubbles: true }); }); }, scroll(x, y) { w.scrollTo(x, y); }, scrollBy(x = 0, y = 0) { const a = $.call($.scrolled, e); if (isObj(x)) { y = x.top ?? 0; x = x.left ?? 0; } w.scrollTo(a[0] + (+x || 0), a[1] + (+y || 0)); },
  }));
  for (const [k, d] of builtins) if (!(k in w)) { if (d.get) Object.defineProperty(w, k, { get: () => window[k], set(v) { Object.defineProperty(w, k, { value: v, writable: true, enumerable: true, configurable: true }); }, configurable: true, enumerable: d.enumerable }); else $.hide(w, k, d.value, 5); }
  handlers(w, [...globalEvents, ...windowEvents]);
  of(w).frameOf = e;
  of(w).registry = freshRegistry(f);
  f.document = frameDoc("<!doctype html><html><head></head><body></body></html>", "text/html", "about:blank", w);
  $.call($.flag, f.document, "quirks", true);
  $.call($.setFrame, e, f.document, document.URL);
  return f;
};
/** Puts a document into a frame, runs its scripts one after another and then tells that it is there. */
const fillFrame = (e, text, kind, url, done, charset = "UTF-8") => {
  const f = frameOf(e);
  if (!f) return;
  of(f.document).view = null;
  if (f.url !== "about:blank") of(f.window).registry = freshRegistry(f);
  f.url = url;
  const xml = /[\/+]xml\b/.test(kind), d = f.document = xml ? $.parseDoc(text, kind) : $.nMake(9, "", "", false, null), scripts = !e.sandbox?.length || e.sandbox.contains("allow-scripts");
  Object.assign(of(d), { url, view: f.window, kind: kind || "text/html", stage: "loading", charset });
  $.call($.setFrame, e, d, /^about:/.test(url) ? document.URL : url);
  const p = startParser(d, false, done, scripts);
  if (xml) {
    const list = [...$.call($.queryAll, d, "script")];
    const next = () => { if (of(d).parser !== p) return; const s = list.shift(); if (!s) { finishReading(d, p); return; } p.over = true; if (scripts && !of(s).started && scriptKind(s) === "classic") { of(s).started = true; const src = s.getAttribute("src") ?? s.getAttributeNS("http://www.w3.org/1999/xlink", "href"); if (src !== null) { ask("GET", $.url(src, d.baseURI)?.[0] ?? src, ["float-kind", "script"], "", (a) => { finishScript({ e: s, got: a }); next(); }, false); return; } execute(s, s.text, url); } next(); };
    next();
    return;
  }
  $.call($.pWrite, d, /^text\/html/.test(kind) || kind === "" ? text : /^image\//.test(kind) ? `<!doctype html><img src="${url}">` : `<!doctype html><pre>${escapeXml(text)}</pre>`);
  drive(d);
};
const goFrame = (e, url, method = "GET", body = "", type = "") => {
  const s = of(e), turn = s.turn = (s.turn ?? 0) + 1, done = () => { if (s.turn !== turn) return; if (e.isConnected) fire(e, "load"); frameDone(e); };
  url = url === "" ? "about:blank" : $.url(str(url), document.baseURI)?.[0] ?? "about:blank";
  if (/^javascript:/.test(url)) { frameOf(e); queueTask(done); return; }
  if (/^about:/.test(url)) { const f = frameOf(e); if (f.url !== url && f.url !== "about:blank" || s.filled) { fillFrame(e, "", "text/html", url, done); return; } f.url = url; s.filled = true; done(); return; }
  if (s.frame && url.includes("#") && url.split("#")[0] === s.frame.url.split("#")[0]) { s.frame.url = url; of(s.frame.document).url = url; return; }
  ask(method, url, ["float-kind", "frame", ...(type ? ["content-type", type] : [])], body, (a) => {
    if (s.turn !== turn || !e.isConnected) return;
    const to = a.ok ? $.url(a.url) : null;
    if (to && (to[10] === here().origin && here().origin !== "null" || /^(blob|data):/.test(url))) { const kind = lower(headerIn(a, "content-type")).split(";")[0].trim(), hash = url.indexOf("#"); fillFrame(e, $.charset("decode", a.charset = $.charset("sniff", whole_(bytesOf(a.bytes)), headerIn(a, "content-type") || "text/html", "windows-1252"), whole_(bytesOf(a.bytes)), false)[0].replace(/^\ufeff/, ""), kind, a.url.includes("#") || hash < 0 ? a.url : a.url + url.slice(hash), done, a.charset); return; }
    done();
  }, false);
};
/** Takes the page, or the frame that a target names, to an address. */
const navigate = (from, target, url, method = "GET", body = "", type = "") => {
  const view = viewOf(from), own_ = of(view).frameOf, name = lower(target ?? "");
  let frame = own_;
  if (name === "_top") frame = undefined; else if (name === "_parent") frame = own_ && of(viewOf(own_)).frameOf;
  else if (target && name !== "_self" && name !== "_blank") frame = [...$.call($.queryAll, document, "iframe")].find((e) => e.name === target) ?? null;
  if (frame) { goFrame(frame, url, method, body, type); return; }
  if (/^javascript:/i.test(url)) { queueTask(() => { try { $.run(decodeURIComponent(url.slice(11)), url, view); } catch (x) { report(x, view); } $.jobs(); }); return; }
  if (name === "_blank" || frame === null) { if (method === "GET") { $.go(url, "GET", "", "", false, true); return; } }
  else if (method === "GET") { goTo(url, false); return; }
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
  if (e.hasAttribute("srcdoc")) { const turn = s.turn = (s.turn ?? 0) + 1; frameOf(e); queueTask(() => { if (s.turn !== turn || !e.isConnected) return; fillFrame(e, e.getAttribute("srcdoc"), "text/html", "about:srcdoc", () => { fire(e, "load"); frameDone(e); }); }); return; }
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
  for (const q of mediaLists) { const now = q.matches; if (of(q).was !== now) { of(q).was = now; fire(q, "change", { media: q.media, matches: now }, MediaQueryListEvent); } }
};

// Odds and ends

const mediaLists = new Set();
class MediaQueryList extends EventTarget { get media() { return of(this).media; } get matches() { return $.media(of(this).media); } addListener(f) { this.addEventListener("change", f); } removeListener(f) { this.removeEventListener("change", f); } }
handlers(MediaQueryList.prototype, ["change"]);
class Storage {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return of(this).map.size; } key(i) { return [...of(this).map.keys()][i] ?? null; } getItem(k) { return of(this).map.get(str(k)) ?? null; }
  setItem(k, v) { need(arguments, 2, "setItem"); const s = of(this); k = str(k); v = str(v); if (v.length + k.length > 5_000_000) oops("QuotaExceededError", "There is no more room."); s.map.set(k, v); s.save?.(); }
  removeItem(k) { const s = of(this); if (s.map.delete(str(k))) s.save?.(); } clear() { of(this).map.clear(); of(this).save?.(); }
}
const storageTraps = { get(o, k) { if (typeof k === "string" && !(k in o)) return o.getItem(k) ?? undefined; const v = Reflect.get(o, k, o); return typeof v === "function" ? v.bind(o) : v; }, set(o, k, v) { o.setItem(k, v); return true; }, deleteProperty(o, k) { o.removeItem(k); return true; }, has(o, k) { return k in o || of(o).map.has(k); }, ownKeys(o) { return [...of(o).map.keys()]; }, getOwnPropertyDescriptor(o, k) { const v = of(o).map.get(k); return v === undefined ? undefined : { value: v, writable: true, enumerable: true, configurable: true }; } };
const storage = (kept, save) => { const s = new Storage(own); of(s).map = new Map(kept); of(s).save = save; const p = new Proxy(s, storageTraps); own.set(p, of(s)); return p; };
class Navigator {
  get userAgent() { return "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Float/0.1 Chrome/131.0.0.0 Safari/537.36"; } get appName() { return "Netscape"; } get appCodeName() { return "Mozilla"; } get appVersion() { return this.userAgent.slice(8); } get product() { return "Gecko"; } get productSub() { return "20030107"; } get vendor() { return ""; } get vendorSub() { return ""; } get platform() { return "Linux x86_64"; }
  get language() { return "en-US"; } get languages() { return Object.freeze(["en-US", "en"]); } get onLine() { return true; } get cookieEnabled() { return true; } get hardwareConcurrency() { return 1; } get maxTouchPoints() { return 0; } get webdriver() { return false; } get doNotTrack() { return "1"; } get plugins() { return []; } get mimeTypes() { return []; } get pdfViewerEnabled() { return false; } get deviceMemory() { return 4; }
  javaEnabled() { return false; } sendBeacon(u, b = null) { const p = $.url(str(u), baseOf(document), document.characterSet); if (!p) return false; if (!/^https?:/.test(p[0])) throw new TypeError("A beacon goes to the web"); const [x, t] = bodyOf(b); ask("POST", p[0], ["float-parting", "1", "float-credentials", "include", ...(t ? ["content-type", t] : [])], x ?? "", () => { }, true, false); return true; } vibrate() { return false; }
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
class Crypto { getRandomValues(a) { if (!ArrayBuffer.isView(a) || a instanceof Float32Array || a instanceof Float64Array) oops("TypeMismatchError", "The argument is not an array of integers."); if (a.byteLength > 65536) oops("QuotaExceededError", "That is too many bytes at once."); const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength), r = new Uint8Array($.randomBytes(b.length)); b.set(r); return a; } randomUUID() { const b = new Uint8Array($.randomBytes(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join(""); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; } get subtle() { return subtle; } }
const subtle = { async digest(how, data) { const n = str(isObj(how) ? how.name : how).toUpperCase(), r = $.digest(n, whole_(bytesOf(data))); if (!r) oops("NotSupportedError", `${n} is not supported.`); return r; } };
const crypto = Object.create(Crypto.prototype);
class Screen { get width() { return $.screen()[0]; } get height() { return $.screen()[1]; } get availWidth() { return this.width; } get availHeight() { return this.height; } get availTop() { return 0; } get availLeft() { return 0; } get colorDepth() { return 24; } get pixelDepth() { return 24; } get orientation() { return { type: "landscape-primary", angle: 0, addEventListener() { }, removeEventListener() { } }; } }
const screen = Object.create(Screen.prototype);
const fontSet = { ready: Promise.resolve(), status: "loaded", size: 0, check() { return true; }, load() { return Promise.resolve([]); }, add() { return this; }, delete() { return false; }, has() { return false; }, forEach() { }, addEventListener() { }, removeEventListener() { }, [Symbol.iterator]() { return [][Symbol.iterator](); } };
$.hide(window, "FontFace", class FontFace { constructor(family) { this.family = family; this.status = "loaded"; this.loaded = Promise.resolve(this); } load() { return this.loaded; } }, 5);
class MessagePort extends EventTarget { postMessage(v) { const t = of(this).twin; v = structuredClone(v); if (t) queueTask(() => { if (!of(t).closed) fire(t, "message", { data: v }, MessageEvent); }); } start() { } close() { of(this).closed = true; } }
handlers(MessagePort.prototype, ["message", "messageerror"]);
class MessageChannel { constructor() { const a = Object.create(MessagePort.prototype), b = Object.create(MessagePort.prototype); of(a).twin = b; of(b).twin = a; of(this).a = a; of(this).b = b; } get port1() { return of(this).a; } get port2() { return of(this).b; } }
const channels = new Set();
class BroadcastChannel extends EventTarget { constructor(n) { super(); of(this).name = str(n); channels.add(this); } get name() { return of(this).name; } postMessage(v) { v = structuredClone(v); for (const c of channels) if (c !== this && c.name === this.name) queueTask(() => fire(c, "message", { data: v }, MessageEvent)); } close() { channels.delete(this); } }
handlers(BroadcastChannel.prototype, ["message", "messageerror"]);
const sockets = new Map();
class WebSocket extends EventTarget {
  constructor(u, names = []) {
    super(); need(arguments, 1, "WebSocket");
    const p = $.url(str(u), baseOf(document), document.characterSet); if (!p) oops("SyntaxError", `'${u}' is not a valid address.`);
    const url = p[0].replace(/^http(s?):/, "ws$1:"); if (!/^wss?:/.test(url)) oops("SyntaxError", "A web socket's address starts with ws: or wss:."); if (url.includes("#")) oops("SyntaxError", "A web socket's address can't have a fragment.");
    names = isObj(names) && names[Symbol.iterator] ? [...names].map(str) : [str(names)];
    if (names.some((n) => !/^[!#$%&'*+\-.^_`|~\w]+$/.test(n)) || new Set(names.map(lower)).size !== names.length) oops("SyntaxError", "The protocols are not valid.");
    const s = Object.assign(of(this), { url, state: 0, kind: "blob", queued: 0, name: "", id: ++askId });
    sockets.set(s.id, {
      opened: (name) => { if (s.state !== 0) return; if (names.length && !names.includes(name) && name) { this.close(); return; } s.state = 1; s.name = name; fire(this, "open"); },
      said: (v) => { if (s.state !== 1) return; fire(this, "message", { data: typeof v === "string" ? v : s.kind === "arraybuffer" ? v : new Blob([v]), origin: $.url(url)[10] }, MessageEvent); },
      shut: (code, reason, wasClean) => { s.state = 3; s.queued = 0; if (!wasClean) fire(this, "error"); fire(this, "close", { code, reason: wasClean ? reason : "", wasClean }, window.CloseEvent); },
    });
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
  constructor(u, init = undefined) { super(); need(arguments, 1, "EventSource"); const p = $.url(str(u), baseOf(document), document.characterSet); if (!p) oops("SyntaxError", `'${u}' is not a valid address.`); Object.assign(of(this), { url: p[0], creds: !!init?.withCredentials, state: 0, id: 0, wait: 3000, last: "" }); connectSource(this); }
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
  s.id = askParts("GET", s.url, ["accept", "text/event-stream", "cache-control", "no-store", ...(s.last ? ["last-event-id", s.last] : []), ...(s.creds ? ["float-credentials", "include"] : [])], "", {
    stop() { s.state = 2; fire(e, "error"); },
    head(a) { if (s.state === 2) return; if (!a.ok) { lost(); return; } if (a.status !== 200 || !/^text\/event-stream\s*(;|$)/i.test(headerIn(a, "content-type"))) { s.state = 2; dropAsk(s.id); fire(e, "error"); return; } from = $.url(a.url)[10]; s.state = 1; fire(e, "open"); },
    piece(b) { let t = dec.decode(b, { stream: true }); if (first && t) { first = false; t = t.replace(/^\ufeff/, ""); } rest += t; for (;;) { const m = /\r\n|\n|\r(?!$)/.exec(rest); if (!m || s.state === 2) break; const l = rest.slice(0, m.index); rest = rest.slice(m.index + m[0].length); line(l); } },
    over() { if (rest.endsWith("\r")) line(rest.slice(0, -1)); lost(); },
  });
};
expose(MediaQueryList, Storage, Navigator, Performance, PerformanceObserver, Crypto, Screen, Location, History, MessagePort, MessageChannel, BroadcastChannel, WebSocket, EventSource);


const cloneInto = (v, seen, top) => {
  if (typeof v === "symbol" || typeof v === "function") oops("DataCloneError", `${typeof v === "symbol" ? String(v) : "A function"} could not be cloned.`);
  if (!isObj(v)) return v;
  if (seen.has(v)) return seen.get(v);
  const put = (o) => { seen.set(v, o); return o; }, tag = $.kind(v);
  if ($.isNode(v) || v === window) oops("DataCloneError", "This object could not be cloned.");
  if (v instanceof Blob) return put(v);
  if (Array.isArray(v)) { const o = put(new Array(v.length)); for (const k of Object.keys(v)) o[k] = cloneInto(v[k], seen); return o; }
  if (v instanceof Date) return put(new Date(+v)); if (v instanceof RegExp) return put(new RegExp(v.source, v.flags));
  if (v instanceof Map) { const o = put(new Map()); for (const [a, b] of [...v]) o.set(cloneInto(a, seen), cloneInto(b, seen)); return o; } if (v instanceof Set) { const o = put(new Set()); for (const a of [...v]) o.add(cloneInto(a, seen)); return o; }
  if (v instanceof ArrayBuffer) return put(v.slice(0)); if (v instanceof DataView) return put(new DataView(cloneInto(v.buffer, seen), v.byteOffset, v.byteLength)); if (ArrayBuffer.isView(v)) return put(new v.constructor(cloneInto(v.buffer, seen), v.byteOffset, v.length));
  if (v instanceof Boolean || v instanceof Number || v instanceof String) return put(Object(v.valueOf()));
  if (v instanceof DOMException) return put(new DOMException(v.message, v.name));
  if (v instanceof Error) { const C = { EvalError, RangeError, ReferenceError, SyntaxError, TypeError, URIError }[v.name] ?? Error, o = put(new C(v.message)); $.hide(o, "stack", v.stack, 7); if ("cause" in v) $.hide(o, "cause", cloneInto(v.cause, seen), 7); return o; }
  if (v instanceof Promise || v instanceof WeakMap || v instanceof WeakSet) oops("DataCloneError", "This object could not be cloned.");
  const o = put({}); for (const k of Object.keys(v)) o[k] = cloneInto(v[k], seen); return o;
};
const structuredClone = function structuredClone(v, _ = undefined) { need(arguments, 1, "structuredClone"); return cloneInto(v, new Map()); };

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
  getComputedStyle(e, part = undefined) { if (!(e instanceof Element)) throw new TypeError("The argument is not an Element"); part = part ? str(part) : ""; if (part && !/^::?(before|after)$/.test(part)) return styleFor({ e, fixed: true, part: "none" }); return part ? styleFor({ e, fixed: true, part }) : of(e).computed ??= styleFor({ e, fixed: true, part }); }, getSelection() { return theSelection; },
  matchMedia(q) { const m = Object.create(MediaQueryList.prototype); of(m).media = str(q).trim().toLowerCase(); of(m).was = m.matches; mediaLists.add(m); return m; },
  scrollTo(x = 0, y = 0) { if (isObj(x)) { y = x.top ?? pageYOffset; x = x.left ?? pageXOffset; } const a = $.scroll(); $.scrollTo(+x || 0, +y || 0); const b = $.scroll(); if (a[0] !== b[0] || a[1] !== b[1]) scrolled(); }, scroll(x, y) { window.scrollTo(x, y); }, scrollBy(x = 0, y = 0) { if (isObj(x)) { y = x.top ?? 0; x = x.left ?? 0; } window.scrollTo(pageXOffset + (+x || 0), pageYOffset + (+y || 0)); },
  alert(v = "") { $.log("[alert] " + str(v)); }, confirm(v = "") { $.log("[confirm] " + str(v)); return true; }, prompt(v = "", other = null) { $.log("[prompt] " + str(v)); return other === null ? null : str(other); }, print() { },
  postMessage(v, to = "/", _ = undefined) { v = structuredClone(v); if (isObj(to)) to = to.targetOrigin ?? "/"; if (to !== "*" && to !== "/" && $.url(str(to))?.[10] !== location.origin) return; queueTask(() => fire(window, "message", { data: v, origin: location.origin, source: window }, MessageEvent)); },
  open(u = "", name = "_blank") { if (u) navigate(document.documentElement, name || "_blank", $.url(str(u), baseOf(document))?.[0] ?? oops("SyntaxError", `'${u}' is not a valid address.`)); return null; }, close() { }, stop() { }, focus() { }, blur() { }, moveTo() { }, moveBy() { }, resizeTo() { }, resizeBy() { },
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
const customElements = new CustomElementRegistry();
of(customElements).doc = () => document;
const CSS = { escape(s) { return str(s).replace(/[\0-\x1f\x7f]|^-?\d|^-$|[^\x80-\uffff\w-]/g, (c, i) => c === "\0" ? "\ufffd" : c.length === 2 ? `-\\${c.charCodeAt(1).toString(16)} ` : /[\x01-\x1f\x7f\d]/.test(c) ? `\\${c.charCodeAt(0).toString(16)} ` : "\\" + c); }, supports(a, b = undefined) { if (b !== undefined) return (known.has(lower(str(a))) || str(a).startsWith("--")) && $.supports(str(a), str(b)); const m = /^\(?\s*([\w-]+)\s*:\s*([^)]*(?:\([^)]*\))?[^)]*)\)?$/.exec(str(a)); return m ? CSS.supports(m[1], m[2]) : false; }, registerProperty() { }, px: (v) => ({ value: v, unit: "px", toString: () => v + "px" }) };
{
  const fixed = { document, history, navigator: Object.create(Navigator.prototype), screen, performance, crypto, customElements, CSS, console, localStorage: storage($.stored(true), () => $.store(true, [...of_(0)].flat())), sessionStorage: storage($.stored(false), () => $.store(false, [...of_(1)].flat())), indexedDB: undefined, visualViewport: null, external: {}, isSecureContext: location.protocol === "https:" || location.hostname === "localhost", origin: location.origin, crossOriginIsolated: false, clientInformation: null, name: "", status: "", closed: false, opener: null, length: 0, frameElement: null, devicePixelRatio: 1, screenX: 0, screenY: 0, screenLeft: 0, screenTop: 0, self: window, window, top: window, parent: window, frames: window, event: undefined };
  function of_(i) { return i === 0 ? own.get(kept[0]).map : own.get(kept[1]).map; }
  const kept = [fixed.localStorage, fixed.sessionStorage].map((p) => p);
  delete fixed.indexedDB;
  fixed.clientInformation = fixed.navigator;
  fixed.visualViewport = Object.defineProperties(new EventTarget(), Object.getOwnPropertyDescriptors({ get width() { return innerWidth; }, get height() { return innerHeight; }, offsetLeft: 0, offsetTop: 0, get pageLeft() { return scrollX; }, get pageTop() { return scrollY; }, scale: 1 }));
  for (const k in fixed) Object.defineProperty(window, k, { value: fixed[k], writable: !/^(document|window|top|location)$/.test(k), enumerable: true, configurable: !/^(document|window|top|location)$/.test(k) });
  const read = (k, get) => Object.defineProperty(window, k, { get, set(v) { Object.defineProperty(window, k, { value: v, writable: true, enumerable: true, configurable: true }); }, enumerable: true, configurable: true });
  read("innerWidth", () => $.screen()[0]); read("innerHeight", () => $.screen()[1]); read("outerWidth", () => $.screen()[0]); read("outerHeight", () => $.screen()[1]);
  for (const k of ["scrollX", "pageXOffset"]) read(k, () => $.scroll()[0]); for (const k of ["scrollY", "pageYOffset"]) read(k, () => $.scroll()[1]);
  Object.defineProperty(window, "location", { get: () => location, set: (v) => goTo(v, false), enumerable: true, configurable: false });
}

// What the browser calls

const mouse = { over: null, down: null, button: 0, last: 0, count: 0, at: [0, 0] };
const point = (type, target, x, y, init = {}, from = originOf(docOf(target))) => fire(target, type, { bubbles: true, cancelable: true, composed: true, view: viewOf(target), clientX: x - from[0], clientY: y - from[1], screenX: x, screenY: y, movementX: x - mouse.at[0], movementY: y - mouse.at[1], ...init }, type.startsWith("pointer") || type === "click" || type === "auxclick" || type === "contextmenu" ? PointerEvent : MouseEvent);
const typing = (e) => e && (e.localName === "textarea" || e.localName === "input" && valueMode(e.type) === "value") && !disabledNow(e) && !e.hasAttribute("readonly");
/** Puts text in place of what is selected in a field, as typing does. */
const type = (e, text, how) => {
  let [a, b] = caret(e);
  if (how === "deleteContentBackward" && a === b) a = Math.max(0, a - (/[\udc00-\udfff]/.test(e.value[a - 1] ?? "") ? 2 : 1)); else if (how === "deleteContentForward" && a === b) b = Math.min(e.value.length, b + 1); else if (how === "deleteWordBackward" && a === b) a = e.value.slice(0, a).replace(/\S*\s*$/, "").length;
  const v = e.value, max = parseInt(e.getAttribute("maxlength"));
  if (text && max >= 0) text = text.slice(0, Math.max(0, max - (v.length - (b - a))));
  if (!fire(e, "beforeinput", { bubbles: true, cancelable: true, composed: true, data: text || null, inputType: how }, InputEvent)) return;
  if (!text && a === b) return;
  $.call($.setValue, e, v.slice(0, a) + text + v.slice(b));
  of(e).typed = of(e).edited = true;
  e.setSelectionRange(a + text.length, a + text.length);
  fire(e, "input", { bubbles: true, composed: true, data: text || null, inputType: how }, InputEvent);
};
const focusables = () => tabScope([...$.call($.nKids, document, false)], focused);
let asked = null, opened = null, chooser = null;
let finding = { word: "", at: 0 };
const hooks = {
  tick, jobs() { $.jobs(); },
  answer(id, ok, status, text, url, headers) { const x = asks.get(id); if (!ok) asks.delete(id); x?.head({ ok, status, text, url, headers }); },
  piece(id, b) { asks.get(id)?.piece(b); }, ended(id, why) { const x = asks.get(id); asks.delete(id); x?.over(why); },
  opened(id, name) { sockets.get(id)?.opened(name); }, said(id, v) { sockets.get(id)?.said(v); }, hungUp(id, code, why, clean) { const x = sockets.get(id); sockets.delete(id); x?.shut(code, why, clean); },
  halt() { for (const [id, x] of [...asks]) { dropAsk(id); if (x.stop) x.stop(); else x.over("stopped"); } },
  picture(url, ok) { settlePicture(url, ok); }, sheet(url, ok) { const l = sheets.get(url); sheets.delete(url); for (const f of l ?? []) f(ok); },
  settled() { if (framesPending(document) || readerIn(document)) return false; for (const x of asks.values()) if (x.holds) return false; return true; },
  waiting() { return asks.size + pictures.size; },
  script(e) { return reach(document, e); }, blocked() { return of(document).parser.blocked; }, late() { return of(document).parser.late.shift() ?? null; },
  src(e) { return e.src; }, isModule(e) { return scriptKind(e) === "module"; }, module(e) { return runModule(e, e.text); },
  run(e, ok, text, url) { const p = readerIn(document); if (p) p.blocked = null; during(document, () => { if (!ok) { fire(e, "error"); return; } execute(e, text, url); fire(e, "load"); }); },
  /** Brings what the parser has made to life. */
  grown() { enliven(document); },
  parsed() { of(document).parser.over = true; $.call($.pEnd, document); settleIn(document); for (const e of $.call($.queryAll, document, "[autofocus]")) { setFocus(e); break; } },
  stage(s) { setStageOf(document, s); },
  ready() { fire(document, "DOMContentLoaded", { bubbles: true }); },
  loaded() { stage = "complete"; fire(document, "readystatechange"); fire(window, "load"); fire(window, "pageshow", { persisted: false }, PageTransitionEvent); if (here().hash) toFragment(); },
  leave() { fire(window, "pagehide", { persisted: false }, PageTransitionEvent); fire(window, "unload"); },
  unhandled(p, v) { if (fire(window, "unhandledrejection", { cancelable: true, promise: p, reason: v }, PromiseRejectionEvent)) $.log("Uncaught (in promise) " + (isObj(v) ? v.stack || show(v, 0, []) : str(v))); },
  resized() { fire(window, "resize"); }, scrolled,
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
    const t = $.at(x, y) ?? document.documentElement;
    if (!t) return;
    if (t !== mouse.over) {
      const old = mouse.over?.isConnected ? mouse.over : null, up = (e) => { const l = []; for (; e; e = above(e)) l.push(e); return l; }, a = up(old), b = up(t);
      mouse.over = t; $.hover(t);
      if (old) { point("pointerout", old, x, y, { relatedTarget: t }); point("mouseout", old, x, y, { relatedTarget: t }); for (const e of a) if (!b.includes(e)) { point("pointerleave", e, x, y, { bubbles: false, relatedTarget: t }); point("mouseleave", e, x, y, { bubbles: false, relatedTarget: t }); } }
      point("pointerover", t, x, y, { relatedTarget: old }); point("mouseover", t, x, y, { relatedTarget: old });
      for (const e of b.reverse()) if (!a.includes(e)) { point("pointerenter", e, x, y, { bubbles: false, relatedTarget: old }); point("mouseenter", e, x, y, { bubbles: false, relatedTarget: old }); }
    }
    point("pointermove", t, x, y, { buttons, pointerId: 1, pointerType: "mouse", isPrimary: true, ...held }); point("mousemove", t, x, y, { buttons, ...held });
    mouse.at = [x, y];
  },
  down(x, y, button, held) {
    const t = $.at(x, y) ?? document.documentElement, now = $.clock();
    mouse.count = now - mouse.last < 400 && mouse.down === t ? mouse.count + 1 : 1; mouse.last = now; mouse.down = t; mouse.button = button;
    $.press(t);
    const init = { button, buttons: 1 << button, detail: mouse.count, pointerId: 1, pointerType: "mouse", isPrimary: true, ...held };
    point("pointerdown", t, x, y, init);
    if (!point("mousedown", t, x, y, init)) return;
    let f = t; while (f && !canFocus(f) && !(own.get(f)?.shadow && of(own.get(f).shadow).delegates && (holds(own.get(f).shadow, focused) || delegateOf(f)))) f = slotFor(f) ?? above(f);
    const l = t.closest?.("label")?.control;
    if (f || !l) setFocus(f ?? null, { preventScroll: true });
    if (button === 0 && t.closest) { const l = t.closest("select"); if (l && !l.multiple && !(l.size > 1) && !disabledNow(l)) opened = chooser = l; }
    if (f && typing(f)) f.setSelectionRange(...(mouse.count > 1 ? [0, f.value.length] : [0, 0].fill($.caretAt(f, x, y))));
  },
  up(x, y, button, held) {
    const t = $.at(x, y) ?? document.documentElement, init = { button, buttons: 0, detail: mouse.count, pointerId: 1, pointerType: "mouse", isPrimary: true, ...held };
    $.press(null);
    point("pointerup", t, x, y, init); point("mouseup", t, x, y, init);
    let c = mouse.down; const over = []; for (let e = t; e; e = above(e)) over.push(e); while (c && !over.includes(c)) c = above(c);
    mouse.down = null;
    if (!c) return;
    if (button === 0) { point("click", c, x, y, init); if (mouse.count === 2) point("dblclick", c, x, y, init); } else { if (button === 2 && point("contextmenu", c, x, y, init)) asked = [x, y, c.closest?.("a[href], area[href]")?.href ?? "", c.localName === "img" ? c.currentSrc || c.src : ""]; if (point("auxclick", c, x, y, init) && button === 1) { const l = c.closest?.("a[href], area[href]"); if (l) $.go(l.href, "GET", "", "", false, true); } }
  },
  wheel(x, y, dx, dy, held) {
    const t = $.at(x, y) ?? document.documentElement;
    if (!fire(t, "wheel", { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, deltaX: dx, deltaY: dy, ...held }, WheelEvent)) return;
    scrollFrom(t, dx, dy);
  },
  /** What the window saw: the mouse, or a key with its name, place and text. */
  input(what, a) {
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
    if (!e?.isConnected) return "default";
    const c = $.call($.style, e, "cursor");
    if (c && c !== "auto") return c;
    return e.closest("a[href], area[href], label, summary, button, select") ? (e.closest("a[href], area[href]") ? "pointer" : "default") : typing(e) ? "text" : "default";
  },
  /** Scrolls to the next place where the page says `word`, and tells how many there are. */
  find(word, step) {
    const w = lower(word), all = [];
    if (w) { const walk = document.createTreeWalker(document.body ?? document, 4); for (let n = walk.nextNode(); n; n = walk.nextNode()) if (lower(n.data).includes(w) && $.call($.rects, n.parentNode)?.length && !/^(script|style|title|textarea)$/.test(n.parentNode.localName)) all.push(n.parentNode); }
    if (word !== finding.word) finding = { word, at: 0 }; else finding.at = all.length ? (finding.at + step + all.length) % all.length : 0;
    const e = all[finding.at];
    if (e) { const r = rectOf(e); if (r.top < 0 || r.bottom > innerHeight) window.scrollTo(pageXOffset, pageYOffset + r.top - innerHeight / 3); }
    return w ? `${all.length ? finding.at + 1 : 0} of ${all.length}` : "";
  },
  /** A key going down; `text` is what it types. Answers whether the page made use of it. */
  key(key, code, text, held, again) {
    const t = focused ?? document.body ?? document.documentElement, n = { Enter: 13, Escape: 27, Backspace: 8, Tab: 9, Delete: 46, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35, PageUp: 33, PageDown: 34, " ": 32, Shift: 16, Control: 17, Alt: 18 }[key] ?? (key.length === 1 ? upper(key).charCodeAt(0) : 0);
    if (!t) return false;
    const init = { bubbles: true, cancelable: true, composed: true, view: window, key, code, keyCode: n, which: n, repeat: !!again, ...held };
    if (!fire(t, "keydown", init, KeyboardEvent)) return true;
    if (text && !held.ctrlKey && !held.metaKey && !fire(t, "keypress", { ...init, charCode: key === "Enter" ? 13 : text.charCodeAt(0), keyCode: key === "Enter" ? 13 : text.charCodeAt(0) }, KeyboardEvent)) return true;
    const e = focused;
    if (key === "Tab") { const l = focusables(); if (l.length) { const i = l.indexOf(e); setFocus(l[(i + (held.shiftKey ? (i < 0 ? 0 : -1) : 1) + l.length) % l.length]); } return true; }
    if (typing(e)) {
      const [a, b] = caret(e), to = (p) => e.setSelectionRange(held.shiftKey ? Math.min(a, p) : p, held.shiftKey ? Math.max(b, p) : p), v = e.value;
      switch (key) {
        case "Backspace": type(e, "", held.ctrlKey || held.altKey ? "deleteWordBackward" : "deleteContentBackward"); return true; case "Delete": type(e, "", "deleteContentForward"); return true;
        case "ArrowLeft": to(a !== b && !held.shiftKey ? a : Math.max(0, a - 1)); return true; case "ArrowRight": to(a !== b && !held.shiftKey ? b : Math.min(v.length, b + 1)); return true; case "Home": to(v.lastIndexOf("\n", a - 1) + 1); return true; case "End": { const i = v.indexOf("\n", b); to(i < 0 ? v.length : i); return true; }
        case "ArrowUp": case "ArrowDown": if (e.type === "number") { stepBy(e, key === "ArrowUp" ? 1 : -1); fire(e, "input", { bubbles: true }); return true; } if (e.localName !== "textarea") return true; { const s = v.lastIndexOf("\n", a - 1) + 1, col = a - s; if (key === "ArrowUp") { if (s === 0) return true; const p = v.lastIndexOf("\n", s - 2) + 1; to(Math.min(p + col, s - 1)); } else { const q = v.indexOf("\n", a); if (q < 0) return true; const r = v.indexOf("\n", q + 1); to(Math.min(q + 1 + col, r < 0 ? v.length : r)); } return true; }
        case "Enter": if (e.localName === "textarea") { type(e, "\n", "insertLineBreak"); return true; } { if (of(e).typed) { of(e).typed = false; fire(e, "change", { bubbles: true }); } const f = formOf(e); if (f) { const by = controlsOf(f).find((c) => c.type === "submit" || c.type === "image"); if (by) by.click(); else submitForm(f, null); } return true; }
      }
      if (held.ctrlKey || held.metaKey) { if (lower(key) === "a") { e.select(); return true; } if (lower(key) === "c" || lower(key) === "x") { $.copy(v.slice(a, b)); if (lower(key) === "x") type(e, "", "deleteByCut"); return true; } return false; }
      if (text) { type(e, text, "insertText"); return true; }
      return false;
    }
    if (e?.localName === "select" && (key === "ArrowUp" || key === "ArrowDown")) { const l = optionsOf(e); let i = e.selectedIndex; do i += key === "ArrowUp" ? -1 : 1; while (l[i]?.disabled); if (l[i]) { e.selectedIndex = i; fire(e, "input", { bubbles: true }); fire(e, "change", { bubbles: true }); } return true; }
    if (e && (key === "Enter" && !(e.localName === "input" && /checkbox|radio/.test(e.type)) || key === " " && /^(button|input|summary)$/.test(e.localName))) { if (activates(e)) { e.click(); return true; } }
    if (key === "Escape") { const d = $.call($.queryAll, document, "dialog[open]").pop(); if (d && fire(d, "cancel", { cancelable: true })) d.close(); return !!d; }
    const page = innerHeight * 0.875, by = { ArrowDown: 40, ArrowUp: -40, PageDown: page, PageUp: -page, " ": held.shiftKey ? -page : page, Home: -1e9, End: 1e9 }[key];
    const aside = { ArrowLeft: -40, ArrowRight: 40 }[key];
    if ((by || aside) && !held.ctrlKey && !held.altKey && !held.metaKey) { scrollFrom(focused ?? mouse.over ?? document.documentElement, aside ?? 0, by ?? 0); return true; }
    return false;
  },
  keyUp(key, code, held) { const t = focused ?? document.body ?? document.documentElement; if (t) fire(t, "keyup", { bubbles: true, cancelable: true, composed: true, view: window, key, code, ...held }, KeyboardEvent); },
  paste(text) { if (typing(focused)) type(focused, text, "insertFromPaste"); },
  /** Where the user asked for a menu, and the link and the picture there. */
  context() { const a = asked; asked = null; return a; },
  /** Where the `<select>` is that was just opened, which choice it has, and all of them. */
  menu() { const e = opened; opened = null; if (!e?.isConnected) return null; const r = rectOf(e); return [r.x, r.y, r.width, r.height, e.selectedIndex, ...optionsOf(e).map((o) => (o.disabled ? "\u0001" : "") + o.label)]; },
  choose(i) { const e = chooser, o = e && optionsOf(e)[i]; chooser = null; if (!o || o.disabled || e.selectedIndex === i) return; e.selectedIndex = i; fire(e, "input", { bubbles: true }); fire(e, "change", { bubbles: true }); },
  /** Lets a test in the page use the mouse and the keys. */
  automate(name) { Object.defineProperty(window, name, { value: hooks.input, configurable: true }); },
  title() { return document.title; }, icon() { return $.call($.query, document, "link[rel~=icon]")?.href ?? ""; },
};
builtins = Object.entries(Object.getOwnPropertyDescriptors(window));
return hooks;
