// Fetching as pages do it: headers, requests, answers and their bodies

/** `forEach`, `keys`, `values` and `entries` over pairs. */
const pairs = (c, list) => {
  const made = Object.create(Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()))), walks = new WeakMap();
  $.hide(made, "next", function next() { const w = walks.get(this); if (!w) throw new TypeError("Illegal invocation"); const l = list(w.o); return w.i < l.length ? { value: w.pick(l[w.i++]), done: false } : { value: undefined, done: true }; }, 7);
  $.hide(made, Symbol.toStringTag, `${c.name} Iterator`, 4);
  const p = c.prototype, walk = (name, pick) => { $.hide(p, name, { [name]() { list(this); const it = Object.create(made); walks.set(it, { o: this, i: 0, pick }); return it; } }[name], 7); };
  walk("entries", (x) => [x[0], x[1]]); walk("keys", (x) => x[0]); walk("values", (x) => x[1]);
  $.hide(p, Symbol.iterator, p.entries, 5);
  $.hide(p, "forEach", function forEach(f, self = undefined) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); for (let i = 0; i < list(this).length; i++) { const x = list(this)[i]; Reflect.apply(f, self, [x[1], x[0], this]); } }, 7);
};

const TOKEN = /^[!#$%&'*+\-.^_`|~\dA-Za-z]+$/;
const byteText = (v) => { v = str(v); if (/[^\0-\xff]/.test(v)) throw new TypeError("The text holds characters that no header can carry"); return v; };
const headerName = (k) => { k = byteText(k); if (!TOKEN.test(k)) throw new TypeError(`'${k}' is not a valid header name`); return k; };
const headerValue = (v) => { v = byteText(v).replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, ""); if (/[\0\r\n]/.test(v)) throw new TypeError("The value is not valid for a header"); return v; };
const FORBIDDEN = new Set("accept-charset accept-encoding access-control-request-headers access-control-request-method access-control-request-private-network connection content-length cookie cookie2 date dnt expect host keep-alive origin referer set-cookie te trailer transfer-encoding upgrade via".split(" "));
/** Whether only the browser itself may send this. */
const forbiddenHeader = (k, v = "") => { k = lower(k); return FORBIDDEN.has(k) || k.startsWith("proxy-") || k.startsWith("sec-") || (k === "x-http-method" || k === "x-http-method-override" || k === "x-method-override") && v.split(",").some((m) => /^(connect|trace|track)$/i.test(m.trim())); };
const essence = (v) => { const m = /^[\t\n\r ]*([!#$%&'*+\-.^_`|~\w]+\/[!#$%&'*+\-.^_`|~\w]+)[\t\n\r ]*(;|$)/.exec(v); return m ? lower(m[1]) : ""; };
const plainForm = (v) => ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"].includes(essence(v));
const UNSAFE = /[\0-\x08\x0a-\x1f"():<>?@[\\\]{}\x7f]/;
/** Whether a request of the old kind may carry this header. */
const simpleHeader = (k, v) => { k = lower(k); if (v.length > 128) return false; if (k === "accept") return !UNSAFE.test(v); if (k === "accept-language" || k === "content-language") return !/[^\dA-Za-z *,\-.;=]/.test(v); return k === "content-type" && !UNSAFE.test(v) && plainForm(v); };
class Headers {
  constructor(init = undefined) { Object.assign(of(this), { list: [], guard: "" }); if (init !== undefined) fillHeaders(this, init); }
  append(k, v) { need(arguments, 2, "append"); addHeader(this, k, v, false); }
  set(k, v) { need(arguments, 2, "set"); addHeader(this, k, v, true); }
  delete(k) { need(arguments, 1, "delete"); k = headerName(k); const s = of(this); if (s.guard === "immutable") throw new TypeError("These headers can't be changed"); if (s.guard.startsWith("request") && forbiddenHeader(k)) return; if (s.guard === "request-no-cors" && !/^(accept|accept-language|content-language|content-type|range)$/i.test(k)) return; k = lower(k); s.list = s.list.filter((p) => p[0] !== k); }
  get(k) { need(arguments, 1, "get"); return headerOf(this, lower(headerName(k))); }
  has(k) { need(arguments, 1, "has"); k = lower(headerName(k)); return of(this).list.some((p) => p[0] === k); }
  getSetCookie() { return of(this).list.filter((p) => p[0] === "set-cookie").map((p) => p[1]); }
}
const headerOf = (h, k) => { const l = of(h).list.filter((p) => p[0] === k); return l.length ? l.map((p) => p[1]).join(", ") : null; };
const addHeader = (h, k, v, anew) => {
  k = headerName(k); v = headerValue(v);
  const s = of(h), low = lower(k);
  if (s.guard === "immutable") throw new TypeError("These headers can't be changed");
  if (s.guard.startsWith("request") && forbiddenHeader(k, v) || s.guard === "response" && low === "set-cookie") return;
  if (s.guard === "request-no-cors") { const was = anew ? null : headerOf(h, low); if (!simpleHeader(k, was === null ? v : was + ", " + v)) return; }
  const same = s.list.find((p) => p[0] === low);
  if (anew && same) { same[1] = v; same[2] = same[2]; let first = true; s.list = s.list.filter((p) => p[0] !== low || first && !(first = false)); } else s.list.push([low, v, same ? same[2] : k]);
  if (s.guard === "request-no-cors") s.list = s.list.filter((p) => p[0] !== "range");
};
const fillHeaders = (h, init) => {
  if (!isObj(init)) throw new TypeError("The headers are neither a list nor an object");
  const each = init[Symbol.iterator];
  if (each !== undefined && each !== null) {
    if (typeof each !== "function") throw new TypeError("The headers can't be walked through");
    const it = Reflect.apply(each, init, []), all = [];
    for (; ;) { const { done, value } = it.next(); if (done) break; if (!isObj(value) || typeof value[Symbol.iterator] !== "function") throw new TypeError("Each header must be a pair"); const l = [...value]; if (l.length !== 2) throw new TypeError("Each header must be a pair"); all.push([byteText(l[0]), byteText(l[1])]); }
    for (const [k, v] of all) addHeader(h, k, v, false);
    return;
  }
  const all = new Map();
  for (const k of Reflect.ownKeys(init)) { const d = Reflect.getOwnPropertyDescriptor(init, k); if (!d?.enumerable) continue; if (typeof k === "symbol") throw new TypeError("A symbol can't name a header"); const name = byteText(k); all.set(name, byteText(init[k])); }
  for (const [k, v] of all) addHeader(h, k, v, false);
};
pairs(Headers, (o) => { const out = []; for (const k of [...new Set(of(o).list.map((p) => p[0]))].sort()) if (k === "set-cookie") out.push(...of(o).list.filter((p) => p[0] === k)); else out.push([k, headerOf(o, k)]); return out; });
const newHeaders = (guard, list = []) => { const h = new Headers(); of(h).list = list; of(h).guard = guard; return h; };
/** An answer's headers, as the browser hands them over. */
const headersFrom = (l, guard) => { const out = []; for (let i = 0; i < l.length; i += 2) if (!l[i].startsWith("float-")) out.push([lower(l[i]), l[i + 1].replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, ""), l[i]]); return newHeaders(guard, out); };
/** The headers with the names as the page wrote them. */
const sentHeaders = (h) => { const m = new Map(); for (const [k, v, as] of of(h).list) { const x = m.get(k); if (x) x[1] += ", " + v; else m.set(k, [as, v]); } return [...m.values()].flat(); };

/** A body's bytes or stream, and the type they have unless told otherwise. */
const bodyOf = (v) => v === null || v === undefined ? [null, null] : v instanceof Blob ? [of(v).bytes, v.type || null] : v instanceof URLSearchParams ? [$.bytes(v.toString()), "application/x-www-form-urlencoded;charset=UTF-8"] : v instanceof FormData ? (() => { const [b, m] = multipart(v); return [b, `multipart/form-data; boundary=${m}`]; })() : v instanceof ArrayBuffer || ArrayBuffer.isView(v) ? [whole_(bytesOf(v)).slice(0), null] : v instanceof ReadableStream ? [streamFree(v), null] : [$.bytes(str(v).toWellFormed()), "text/plain;charset=UTF-8"];
const streamFree = (v) => { const s = own.get(v); if (s.disturbed || s.reader) throw new TypeError("The stream is already being read"); return v; };
/** Whether a body has been read, or is about to be. */
const usedUp = (s) => { const st = s.stream ?? (s.body instanceof ReadableStream ? s.body : null); return !!(s.used || st && (own.get(st).reader || own.get(st).disturbed)); };
const streamFor = (s) => { if (s.body === null) return null; if (!s.stream) { s.stream = s.body instanceof ReadableStream ? s.body : s.body instanceof Coming ? streamComing(s.body) : streamOf(() => new Uint8Array(s.body.slice(0))); if (s.used) { const r = s.stream.getReader(); if (!s.busy) r.cancel(); } } return s.stream; };
const drain = (stream) => new Promise((ok, no) => {
  const rs = own.get(stream), r = readerOf(rs), l = [];
  const next = () => readOne(r, {
    chunk(v) { if (!(v instanceof Uint8Array)) { const e = new TypeError("The body holds something other than bytes"); quiet(rsCancel(rs, e)); no(e); return; } l.push(v); queueMicrotask(next); },
    close() { ok(whole_(joinBytes(l))); }, error: no,
  }); next();
});
/** A body that has already come to nothing says so at once. */
const early = (o) => { const s = of(o); return !usedUp(s) && s.body instanceof Coming && s.body.why && !s.stream ? Promise.reject(s.body.why) : null; };
const consume = async (o) => { const s = of(o); if (usedUp(s)) throw new TypeError("The body has already been read"); if (s.body === null) return new ArrayBuffer(0); if (s.stream) return drain(s.stream); if (s.body instanceof ReadableStream) { s.stream = s.body; return drain(s.stream); } s.used = s.busy = true; try { return s.body instanceof Coming ? await allOf(s.body) : s.body.slice(0); } finally { s.busy = false; } };
const kindOf = (o) => { const v = headerOf(of(o).headers, "content-type"); if (v === null) return ""; const e = essence(v.split(",").pop()) || essence(v); if (!e) return ""; let out = e; const seen = new Set(); for (const m of v.matchAll(/;[\t\n\r ]*([^=;]+)=("(?:[^"\\]|\\.)*"?|[^;]*)/g)) { const k = lower(m[1]); if (!TOKEN.test(k) || seen.has(k)) continue; let x = m[2]; if (x[0] === '"') x = x.replace(/^"|"$/g, "").replace(/\\(.)/g, "$1"); else x = x.trimEnd(); if (x === "" && m[2][0] !== '"') continue; seen.add(k); out += `;${k}=${TOKEN.test(x) ? x : `"${x.replace(/["\\]/g, "\\$&")}"`}`; } return out; };
/** Reads what a form would have sent. */
const readForm = (bytes, kind) => {
  const f = new FormData(), type = essence(kind);
  if (type === "application/x-www-form-urlencoded") { for (const [k, v] of new URLSearchParams($.bytes(bytes).replace(/^\ufeff/, ""))) f.append(k, v); return f; }
  const mark = /;\s*boundary=("((?:[^"\\]|\\.)*)"|[^;\s]*)/i.exec(kind), bad = () => { throw new TypeError("The body is not a form"); };
  if (type !== "multipart/form-data" || !mark) bad();
  const edge = "--" + (mark[2] ?? mark[1]), b = new Uint8Array(bytes); let t = ""; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192));
  const plain = (s) => $.bytes(Uint8Array.from(s, (c) => c.charCodeAt(0)).buffer);
  let at = 0; if (!t.startsWith(edge)) bad(); at = edge.length;
  for (; ;) {
    if (t.startsWith("--", at)) { const rest = t.slice(at + 2); if (rest !== "" && rest !== "\r\n" && !rest.startsWith("\r\n")) bad(); return f; }
    while (t[at] === " " || t[at] === "\t") at++;
    if (!t.startsWith("\r\n", at)) bad(); at += 2;
    let name = null, file = null, sort = "text/plain";
    for (; !t.startsWith("\r\n", at);) {
      const end = t.indexOf("\r\n", at); if (end < 0) bad(); const line = t.slice(at, end), c = line.indexOf(":"); if (c < 1 || !TOKEN.test(line.slice(0, c).trim())) bad(); at = end + 2;
      const k = lower(line.slice(0, c).trim()), v = line.slice(c + 1).trim();
      if (k === "content-disposition") { if (!/^form-data;/i.test(v)) bad(); const q = (n) => { const m = new RegExp(`;\\s*${n}="([^"]*)"`, "i").exec(v); return m ? plain(m[1].replace(/%0A/gi, "\n").replace(/%0D/gi, "\r").replace(/%22/g, '"')) : null; }; name = q("name"); if (name === null) bad(); file = q("filename"); } else if (k === "content-type") sort = v;
    }
    if (name === null) bad(); at += 2;
    const end = t.indexOf("\r\n" + edge, at); if (end < 0) bad();
    f.append(name, file === null ? plain(t.slice(at, end)) : new File([b.slice(at, end)], file, { type: sort }));
    at = end + 2 + edge.length;
  }
};
const body = {
  get body() { return streamFor(of(this)); }, get bodyUsed() { const s = of(this), st = s.stream ?? (s.body instanceof ReadableStream ? s.body : null); return !!(s.used || st && own.get(st).disturbed); },
  arrayBuffer() { return early(this) ?? consume(this); }, bytes() { return early(this) ?? consume(this).then((b) => new Uint8Array(b)); }, text() { return early(this) ?? consume(this).then((b) => $.bytes(b).replace(/^\ufeff/, "")); }, json() { return early(this) ?? consume(this).then((b) => parseJson($.bytes(b).replace(/^\ufeff/, ""))); },
  blob() { const kind = kindOf(this); return early(this) ?? consume(this).then((x) => { const b = new Blob([x]); of(b).type = kind; return b; }); }, formData() { const kind = kindOf(this); return early(this) ?? consume(this).then((b) => readForm(b, kind)); },
  textStream() { const s = of(this); if (usedUp(s)) throw new TypeError("The body has already been read"); if (s.body === null) return streamOf(() => new Uint8Array(0)).pipeThrough(new TextDecoderStream()); return streamFor(s).pipeThrough(new TextDecoderStream()); },
};
/** Splits a body that two shall read. */
const twice = (s, t) => { if (s.body === null) { t.body = null; return; } if (!s.stream && !(s.body instanceof ReadableStream)) { t.body = s.body; return; } const [a, b] = teeOf(own.get(streamFor(s)), (v) => structuredClone(v)).map((x) => x.self); s.body = s.stream = a; t.body = b; };

const CHOICES = { mode: ["navigate", "same-origin", "no-cors", "cors"], credentials: ["omit", "same-origin", "include"], cache: ["default", "no-store", "reload", "no-cache", "force-cache", "only-if-cached"], redirect: ["follow", "error", "manual"], referrerPolicy: ["", "no-referrer", "no-referrer-when-downgrade", "same-origin", "origin", "strict-origin", "origin-when-cross-origin", "strict-origin-when-cross-origin", "unsafe-url"], priority: ["high", "low", "auto"], duplex: ["half"] };
class Request {
  constructor(input, init = {}) {
    need(arguments, 1, "Request");
    init ??= {}; if (!isObj(init)) throw new TypeError("The options are not an object");
    const s = of(this), from = input instanceof Request ? of(input) : null, o = {};
    for (const k of ["body", "cache", "credentials", "duplex", "headers", "integrity", "keepalive", "method", "mode", "priority", "redirect", "referrer", "referrerPolicy", "signal", "window"]) { const v = init[k]; if (v === undefined) continue; o[k] = CHOICES[k] ? str(v) : v; if (CHOICES[k] && !CHOICES[k].includes(o[k])) throw new TypeError(`'${o[k]}' is not a valid ${k}`); }
    s.doc = docAtWork(); if (from) s.url = from.url; else { const p = $.url(str(input).toWellFormed(), baseOf(docAtWork()), "UTF-8"); if (!p) throw new TypeError(`Failed to parse URL from ${input}`); if (p[2] || p[3]) throw new TypeError("The address holds a password"); s.url = p[0]; }
    if (o.window !== undefined && o.window !== null) throw new TypeError("The window can only be null");
    Object.assign(s, { mode: from?.mode ?? "cors", credentials: from?.credentials ?? "same-origin", cache: from?.cache ?? "default", redirect: from?.redirect ?? "follow", referrer: from?.referrer ?? "about:client", referrerPolicy: from?.referrerPolicy ?? "", integrity: from?.integrity ?? "", keepalive: from?.keepalive ?? false, method: from?.method ?? "GET" });
    if (Object.keys(o).length) { if (s.mode === "navigate") s.mode = "same-origin"; s.referrer = "about:client"; s.referrerPolicy = ""; }
    if (o.referrer !== undefined) { const r = str(o.referrer); if (r === "") s.referrer = ""; else { const p = $.url(r, baseOf(docAtWork()), "UTF-8"); if (!p) throw new TypeError(`'${r}' is not a valid address`); s.referrer = p[0] === "about:client" || p[10] !== here().origin ? "about:client" : p[0]; } }
    if (o.referrerPolicy !== undefined) s.referrerPolicy = o.referrerPolicy;
    if (o.mode === "navigate") throw new TypeError("Only the browser navigates"); if (o.mode !== undefined) s.mode = o.mode;
    if (o.credentials !== undefined) s.credentials = o.credentials; if (o.cache !== undefined) s.cache = o.cache; if (s.cache === "only-if-cached" && s.mode !== "same-origin") throw new TypeError("'only-if-cached' is only for the same origin");
    if (o.redirect !== undefined) s.redirect = o.redirect; if (o.integrity !== undefined) s.integrity = str(o.integrity); if (o.keepalive !== undefined) s.keepalive = !!o.keepalive;
    if (o.method !== undefined) { const m = byteText(o.method); if (!TOKEN.test(m)) throw new TypeError(`'${m}' is not a valid method`); if (/^(connect|trace|track)$/i.test(m)) throw new TypeError(`'${m}' is not allowed`); s.method = /^(get|head|post|put|delete|options)$/i.test(m) ? upper(m) : m; }
    if (o.signal !== undefined && o.signal !== null && !(o.signal instanceof AbortSignal)) throw new TypeError("The signal is not an AbortSignal");
    const signal = o.signal !== undefined ? o.signal : from?.signal; s.signal = AbortSignal.any(signal ? [signal] : []);
    s.headers = newHeaders("request");
    if (s.mode === "no-cors") { if (!/^(GET|HEAD|POST)$/.test(s.method)) throw new TypeError(`'${s.method}' needs another mode`); of(s.headers).guard = "request-no-cors"; }
    if (Object.keys(o).length) { if (o.headers !== undefined) fillHeaders(s.headers, o.headers); else if (from) for (const p of of(from.headers).list) addHeader(s.headers, p[2], p[1], false); } else of(s.headers).list = of(from ? from.headers : s.headers).list.map((p) => [...p]);
    const given = o.body !== undefined && o.body !== null;
    if ((given || from && from.body !== null) && /^(GET|HEAD)$/.test(s.method)) throw new TypeError("This method can't have a body");
    s.body = null;
    if (given) { if (o.body instanceof ReadableStream) { if (s.keepalive) throw new TypeError("A stream can't outlive its page"); if (o.duplex === undefined) throw new TypeError("A stream needs 'duplex'"); if (s.mode !== "same-origin" && s.mode !== "cors") throw new TypeError("A stream needs another mode"); } const [b, type] = bodyOf(o.body); s.body = b; s.source = !(b instanceof ReadableStream); if (type && headerOf(s.headers, "content-type") === null) addHeader(s.headers, "content-type", type, false); }
    else if (from && from.body !== null) { if (usedUp(from)) throw new TypeError("The body has already been read"); if (from.stream || from.body instanceof ReadableStream) { const st = streamFor(from); s.body = st.pipeThrough(new TransformStream()); own.get(st).disturbed = true; } else { s.body = from.body; from.used = true; } }
  }
  clone() { const s = of(this); if (usedUp(s)) throw new TypeError("The body has already been read"); const r = Object.create(Request.prototype), t = of(r); Object.assign(t, s, { headers: newHeaders(of(s.headers).guard, of(s.headers).list.map((p) => [...p])), signal: AbortSignal.any([s.signal]), stream: undefined }); twice(s, t); return r; }
  get destination() { return ""; } get duplex() { return "half"; } get isReloadNavigation() { return false; } get isHistoryNavigation() { return false; } get isHistoryNavigation() { return false; }
}
for (const k of ["url", "method", "headers", "signal", "mode", "credentials", "cache", "redirect", "referrer", "referrerPolicy", "integrity", "keepalive"]) Object.defineProperty(Request.prototype, k, { get() { return of(this)[k]; }, enumerable: true, configurable: true });
mix(Request, body);
const answerFrom = (list, more, guard = "immutable") => { const r = Object.create(Response.prototype); Object.assign(of(r), { status: 200, statusText: "", headers: newHeaders(guard, list), body: null, type: "default", url: "", redirected: false, ...more }); return r; };
const setUp = (r, init, b, type) => {
  if (init === undefined || init === null) init = {}; if (!isObj(init)) throw new TypeError("The options are not an object");
  const s = of(r), n = init.status === undefined ? 200 : (Math.trunc(Number(init.status)) || 0) & 0xffff, text = init.statusText === undefined ? "" : byteText(init.statusText); if (n < 200 || n > 599) throw new RangeError("The status is out of range"); if (/[^\t \x21-\x7e\x80-\xff]/.test(text)) throw new TypeError("The status text is not valid");
  Object.assign(s, { status: n, statusText: text, headers: newHeaders("response"), body: null, type: "default", url: "", redirected: false }); if (init.headers !== undefined) fillHeaders(s.headers, init.headers);
  if (b !== null) { if ([101, 103, 204, 205, 304].includes(n)) throw new TypeError("This status can't have a body"); s.body = b; if (type && headerOf(s.headers, "content-type") === null) addHeader(s.headers, "content-type", type, false); }
  return r;
};
class Response {
  constructor(b = null, init = {}) { const [x, type] = bodyOf(b); setUp(this, init, x, type); }
  get ok() { const n = of(this).status; return n >= 200 && n < 300; }
  clone() { const s = of(this); if (usedUp(s)) throw new TypeError("The body has already been read"); const r = answerFrom(of(s.headers).list.map((p) => [...p]), { status: s.status, statusText: s.statusText, type: s.type, url: s.url, redirected: s.redirected }, of(s.headers).guard); twice(s, of(r)); return r; }
  static error() { return answerFrom([], { status: 0, type: "error" }); }
  static json(v, init = {}) { need(arguments, 1, "json"); const t = JSON.stringify(v); if (t === undefined) throw new TypeError("The value can't be written as JSON"); return setUp(Object.create(Response.prototype), init, $.bytes(t.toWellFormed()), "application/json"); }
  static redirect(u, n = 302) { need(arguments, 1, "redirect"); const p = $.url(str(u), baseOf(docAtWork()), "UTF-8"); if (!p) throw new TypeError(`'${u}' is not a valid address`); n = Number(n) & 0xffff; if (![301, 302, 303, 307, 308].includes(n)) throw new RangeError("This status doesn't lead elsewhere"); return answerFrom([["location", p[0], "location"]], { status: n }); }
}
for (const k of ["status", "statusText", "headers", "type", "url", "redirected"]) Object.defineProperty(Response.prototype, k, { get() { return of(this)[k]; }, enumerable: true, configurable: true });
mix(Response, body);

/** Fetches `blob:` addresses without the network, or parts of them. */
const local = (url, method = "GET", range = null) => {
  if (!url.startsWith("blob:")) return null; const b = blobs.get(url.replace(/#.*/, "")); if (!b || !(b instanceof Blob) || method !== "GET") return { ok: false, why: "The blob is gone" };
  const all = of(b).bytes; if (range === null) return { ok: true, status: 200, text: "OK", url, headers: ["content-length", String(b.size), "content-type", b.type === "" || essence(b.type) ? b.type : ""], bytes: all };
  const m = /^bytes[\t ]*=[\t ]*(\d*)[\t ]*-[\t ]*(\d*)$/.exec(range); if (!m || m[1] === "" && m[2] === "") return { ok: false, why: "The range is not valid" };
  let a = m[1] === "" ? Math.max(0, b.size - m[2]) : +m[1], z = m[1] === "" || m[2] === "" ? b.size - 1 : Math.min(+m[2], b.size - 1); if (a > z || m[1] !== "" && m[2] !== "" && +m[1] > +m[2] || a >= b.size) return { ok: false, why: "The range is not valid" };
  return { ok: true, status: 206, text: "Partial Content", url, headers: ["content-length", String(z - a + 1), "content-range", `bytes ${a}-${z}/${b.size}`, "content-type", b.type], bytes: all.slice(a, z + 1) };
};
const requestParts = (method, url, headers, body_, x) => { let range = null; for (let i = 0; i < headers.length; i += 2) if (lower(headers[i]) === "range") range = headers[i + 1]; const l = local(url, method, range); if (l) { queueTask(() => { x.head(l); if (!l.ok) return; if (l.bytes.byteLength) x.piece(l.bytes); x.over(""); }); return 0; } return askParts(method, url, noSite() ? [...headers, "float-opaque", "1"] : headers, body_, x); };
/** Whether what runs here belongs to no site, so that all others are strangers to it. */
const noSite = () => { if (nobody) return true; const u = here(); return u.origin === "null" && u.protocol === "data:"; };
const markIn = (l, k) => { for (let i = 0; i < l.length; i += 2) if (l[i] === k) return l[i + 1]; return ""; };
let lasting = 0;
const fetch = function fetch(input, init = undefined) {
  return new Promise((ok, no) => {
    need(arguments, 1, "fetch");
    const r = new Request(input, init), s = of(r), given = s.stream ?? (s.body instanceof ReadableStream ? s.body : null);
    if (s.signal.aborted) { given?.cancel(s.signal.reason).catch(() => { }); no(s.signal.reason); return; }
    let over = false, id = 0, coming = null, res = null; const lost = () => new TypeError("Failed to fetch");
    const size = s.keepalive && s.body?.byteLength || 0; if (lasting + size > 65536) { no(lost()); return; } lasting += size; let owed = size; const settle = () => { lasting -= owed; owed = 0; };
    s.signal.addEventListener("abort", () => {
      const why = s.signal.reason; if (over && !coming) return; const st = coming && (of(res).stream ?? null);
      over = true; settle(); dropAsk(id); no(why); if (given && !own.get(given).reader) given.cancel(why).catch(() => { }); if (coming && !coming.done) { endComing(coming, why); if (st && own.get(st).control) try { bcError(own.get(st).control, why); } catch { } }
    });
    const list = [];
    const x = {
      head(a) {
        if (over) return; settle();
        if (!a.ok) { over = true; no(lost()); return; }
        const kind = markIn(a.headers, "float-type") || "basic", clean = (u) => u.replace(/#.*/, ""), hides = kind.startsWith("opaque");
        coming = new Coming(); coming.id = id;
        res = answerFrom([], hides ? { type: kind, status: 0, url: kind === "opaqueredirect" ? clean(a.url) : "" } : { status: a.status, statusText: a.text, headers: headersFrom(a.headers, "immutable"), url: clean(a.url), redirected: markIn(a.headers, "float-moved") !== "", body: [101, 103, 204, 205, 304].includes(a.status) || s.method === "HEAD" ? null : coming, type: kind });
        if (!s.integrity) { ok(res); if (of(res).body === null) { over = true; dropAsk(id); } } else if (hides) { over = true; no(lost()); }
      },
      piece(b) { if (over) return; if (s.integrity) list.push(new Uint8Array(b)); else comes(coming, b); },
      over(why) {
        if (over) return; over = true; if (!coming) { no(lost()); return; }
        if (!s.integrity) { endComing(coming, why ? new TypeError("The connection was lost") : null); return; }
        const all = whole_(joinBytes(list)); if (why || !intact(all, s.integrity)) { no(lost()); return; } comes(coming, all); endComing(coming, null); ok(res);
      },
    };
    const d = s.doc ?? document; if (!mayLoad(d, "connect-src", s.url)) { over = true; no(lost()); return; }
    const send = (b) => { if (s.signal.aborted) return; id = requestParts(s.method, s.url, sentHeaders(s.headers).concat(guardMark(d, "connect-src", s.url), ["float-mode", s.mode, "float-credentials", s.credentials, "float-cache", s.cache, "float-redirect", s.redirect, "float-referrer", s.referrer || "none"], s.referrerPolicy ? ["float-policy", s.referrerPolicy] : [], given ? ["float-once", "1"] : [], s.keepalive ? ["float-lasting", "1"] : []), b ?? "", x); if (coming) coming.id = id; };
    if (given) drain(given).then(send, (e) => { over = true; no(lost()); }); else if (s.body instanceof Coming) allOf(s.body).then(send, no); else send(s.body);
  });
};
/** Whether a file is what its page expects: the strongest kind of sum counts, and any of those will do. */
const intact = (bytes, want) => {
  let best = 0, sums = []; for (const w of str(want).trim().split(/[\t\n\f\r ]+/)) { const m = /^sha(256|384|512)-([A-Za-z\d+/_-]+={0,2})(\?.*)?$/i.exec(w); if (!m) continue; const n = +m[1]; if (n > best) { best = n; sums = []; } if (n === best) sums.push(m[2].replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "")); }
  return best === 0 || sums.includes($.base64($.digest(`SHA-${best}`, bytes)).replace(/=+$/, ""));
};

// The older way to fetch

class XMLHttpRequestEventTarget extends EventTarget { constructor() { if (new.target === XMLHttpRequestEventTarget) throw new TypeError("Illegal constructor"); super(); } }
handlers(XMLHttpRequestEventTarget.prototype, ["loadstart", "progress", "abort", "error", "load", "timeout", "loadend"]);
class XMLHttpRequestUpload extends XMLHttpRequestEventTarget { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super(); } }
const parseJson = JSON.parse;
/** A type as the standard for them writes it, with its parameters, or nothing if it isn't one. */
const mimeIn = (v) => { const e = essence(v); if (!e) return null; const m = { e, charset: null }; for (const x of v.matchAll(/;[\t\n\r ]*([^=;]+)=("(?:[^"\\]|\\.)*"?|[^;]*)/g)) if (lower(x[1]) === "charset" && m.charset === null) { let c = x[2]; c = c[0] === '"' ? c.replace(/^"|"$/g, "").replace(/\\(.)/g, "$1") : c.trimEnd(); if (c) m.charset = c; } return m; };
const xmlType = (e) => e === "text/xml" || e === "application/xml" || e.endsWith("+xml");
/** The type of an answer: the last one named that makes sense, with the character set that goes with it. */
const mimeOf = (h) => mimeFrom(headerOf(h, "content-type"));
/** The kind in headers as they came. */
const mimeAt = (a) => { const l = []; for (let i = 0; i < a.headers.length; i += 2) if (lower(a.headers[i]) === "content-type") l.push(a.headers[i + 1]); return mimeFrom(l.length ? l.join(", ") : null); };
const mimeFrom = (v) => { if (v === null) return null; let out = null; for (const p of v.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)) { const m = mimeIn(p); if (!m || m.e === "*/*") continue; if (m.charset === null && out?.e === m.e) m.charset = out.charset; out = m; } return out; };
const stillAsks = (s) => s.state === 3 || s.state === 4;
class XMLHttpRequest extends XMLHttpRequestEventTarget {
  constructor() { super(); Object.assign(of(this), { state: 0, headers: newHeaders("request"), got: null, kind: "", ms: 0, creds: false, over: true, list: [], mime: undefined, up: new XMLHttpRequestUpload(own) }); }
  get readyState() { return of(this).state; } get status() { return of(this).got?.status ?? 0; } get statusText() { return of(this).got?.text ?? ""; } get responseURL() { return of(this).got?.url.replace(/#.*/, "") ?? ""; } get upload() { return of(this).up; }
  get responseType() { return of(this).kind; } set responseType(v) { const s = of(this); v = str(v); if (!["", "text", "json", "blob", "arraybuffer", "document"].includes(v)) return; if ($.worker() && v === "document") return; if (stillAsks(s)) oops("InvalidStateError", "The answer is already coming."); if (!$.worker() && s.sync) oops("InvalidAccessError", "A page can't wait for a request like this."); s.kind = v; }
  get timeout() { return of(this).ms; } set timeout(v) { const s = of(this); if (!$.worker() && s.sync) oops("InvalidAccessError", "A page can't wait for a request like this."); s.ms = v >>> 0; s.watch?.(); }
  get withCredentials() { return of(this).creds; } set withCredentials(v) { const s = of(this); if (s.state > 1 || s.sent) oops("InvalidStateError", "The request is already on its way."); s.creds = !!v; }
  get responseText() { const s = of(this); if (s.kind !== "" && s.kind !== "text") oops("InvalidStateError", "The response is not text."); return stillAsks(s) ? wordsOf(s) : ""; }
  get responseXML() { const s = of(this); if (s.kind !== "" && s.kind !== "document") oops("InvalidStateError", "The response is not a document."); return s.state === 4 ? pageOf(s) : null; }
  get response() {
    const s = of(this); if (s.kind === "" || s.kind === "text") return stillAsks(s) ? wordsOf(s) : ""; if (s.state !== 4 || !s.got) return null; if (s.kind === "document") return pageOf(s); if (s.value !== undefined) return s.value;
    if (s.kind === "json") { try { return s.value = parseJson($.charset("decode", "UTF-8", bytesHeld(s), false)[0].replace(/^\ufeff/, "")); } catch { return s.value = null; } }
    if (s.kind === "blob") { const b = new Blob([bytesHeld(s)]); of(b).type = s.mime !== undefined || headerOf(s.got.heads, "content-type") !== null ? finalMime(s).whole : "text/xml"; return s.value = b; }
    return s.value = bytesHeld(s);
  }
  open(method, url, wait = true, user = undefined, pass = undefined) {
    need(arguments, 2, "open"); method = byteText(method); url = str(url);
    if (viewOf(document) !== window) oops("InvalidStateError", "The page is gone.");
    if (!TOKEN.test(method)) oops("SyntaxError", `'${method}' is not a valid method.`); if (/^(connect|trace|track)$/i.test(method)) oops("SecurityError", `'${method}' is not allowed.`);
    const p = $.url(url.toWellFormed(), baseOf(docAtWork()), document.characterSet), s = of(this), sync = arguments.length > 2 && !wait; if (!p) oops("SyntaxError", `'${url}' is not a valid address.`);
    let at = p[0]; if (user !== undefined && user !== null || pass !== undefined && pass !== null) { const u = new URL(at); if (u.host) { if (user !== undefined && user !== null) u.username = str(user); if (pass !== undefined && pass !== null) u.password = str(pass); at = u.href; } }
    if (sync && !$.worker() && (s.ms || s.kind)) oops("InvalidAccessError", "A page can't wait for a request like this.");
    dropAsk(s.id); s.clock = undefined;
    Object.assign(s, { sync, method: /^(get|head|post|put|delete|options)$/i.test(method) ? upper(method) : method, url: at, headers: newHeaders("request"), sent: false, over: true, turn: null }); forgetAnswer(s);
    if (s.state !== 1) setStage(this, 1);
  }
  setRequestHeader(k, v) {
    need(arguments, 2, "setRequestHeader"); k = byteText(k); v = byteText(v).replace(/^[\t\n\r ]+|[\t\n\r ]+$/g, ""); const s = of(this); if (s.state !== 1 || s.sent) oops("InvalidStateError", "The request is not open.");
    if (!TOKEN.test(k) || /[\0\r\n]/.test(v)) oops("SyntaxError", "The header is not valid."); if (forbiddenHeader(k, v)) return;
    const l = of(s.headers).list, x = l.find((p) => p[0] === lower(k)); if (x) x[1] += ", " + v; else l.push([lower(k), v, k]);
  }
  overrideMimeType(v) { need(arguments, 1, "overrideMimeType"); const s = of(this); v = str(v); if (stillAsks(s)) oops("InvalidStateError", "The answer is already coming."); s.mime = mimeIn(v) ? v : "application/octet-stream"; }
  getResponseHeader(k) { need(arguments, 1, "getResponseHeader"); k = lower(byteText(k)); const h = of(this).got?.heads; return h ? headerOf(h, k) : null; }
  getAllResponseHeaders() { const h = of(this).got?.heads; if (!h) return ""; const names = [...new Set(of(h).list.map((p) => p[0]))].sort((a, b) => upper(a) < upper(b) ? -1 : 1); return names.map((k) => `${k}: ${headerOf(h, k)}\r\n`).join(""); }
  send(v = null) {
    const s = of(this), x = this; if (isObj(v) && !(v instanceof Document || v instanceof Blob || v instanceof URLSearchParams || v instanceof FormData || v instanceof ArrayBuffer || ArrayBuffer.isView(v))) v = str(v);
    if (s.state !== 1 || s.sent) oops("InvalidStateError", "The request is not open.");
    let b = null, type = null;
    if (!/^(GET|HEAD)$/.test(s.method) && v !== null && v !== undefined) {
      const doc = v instanceof Document, text = doc || !(v instanceof Blob || v instanceof URLSearchParams || v instanceof FormData || v instanceof ArrayBuffer || ArrayBuffer.isView(v));
      if (doc) { const html = v.contentType === "text/html"; b = $.bytes((html ? $.call($.nInner, v) : toXml(v)).toWellFormed()); type = `${html ? "text/html" : "application/xml"};charset=UTF-8`; } else [b, type] = bodyOf(v instanceof ReadableStream ? str(v) : v);
      const l = of(s.headers).list, given = l.find((p) => p[0] === "content-type");
      if (given) { if (text) { const m = mimeIn(given[1]); if (m && m.charset !== null && lower(m.charset) !== "utf-8") given[1] = serialMime(given[1], "UTF-8"); } } else if (type) l.push(["content-type", type, "Content-Type"]);
    }
    const up = s.up, heard = [...(of(up).listeners ?? new Map()).values()].some((l) => l.length) || Object.values(of(up).handlers ?? {}).some((h) => h.f), size = b?.byteLength ?? 0;
    const heads = sentHeaders(s.headers).concat(["float-mode", "cors", "float-credentials", s.creds ? "include" : "same-origin"], heard && b !== null ? ["float-heard", "1"] : []), turn = s.turn = {}, mine = () => s.turn === turn;
    s.over = false; s.uploaded = b === null; s.heard = heard; forgetAnswer(s);
    const doc = docAtWork(), may = mayLoad(doc, "connect-src", s.url); heads.push(...guardMark(doc, "connect-src", s.url));
    if (!may && s.sync) { s.sent = false; s.over = true; s.state = 4; oops("NetworkError", `'${s.url}' may not be loaded here.`); }
    if (s.sync) {
      let range = null; for (let i = 0; i < heads.length; i += 2) if (lower(heads[i]) === "range") range = heads[i + 1];
      const a = local(s.url, s.method, range) ?? askNow(s.method, s.url, heads, b ?? ""); s.sent = false; s.over = true;
      if (!a.ok) { forgetAnswer(s); s.state = 4; oops(a.why === "timeout" ? "TimeoutError" : "NetworkError", `'${s.url}' could not be loaded.`); }
      took(s, a); if (a.bytes.byteLength && s.method !== "HEAD") s.list.push(new Uint8Array(a.bytes)); s.state = 4; fire(x, "readystatechange"); const init = progress(s); fire(x, "load", init, ProgressEvent); fire(x, "loadend", init, ProgressEvent); return;
    }
    s.sent = true; s.begun = performance.now();
    fire(x, "loadstart", {}, ProgressEvent); if (!mine()) return;
    if (!s.uploaded && heard) { fire(up, "loadstart", { lengthComputable: size > 0, loaded: 0, total: size }, ProgressEvent); }
    if (!mine() || s.state !== 1 || !s.sent) return;
    s.watch = () => { clearTimeout(s.clock); if (s.ms > 0 && !s.over) s.clock = setTimeout(() => { if (!s.over && mine()) { dropAsk(s.id); failAsk(x, "timeout"); } }, Math.max(0, s.ms - (performance.now() - s.begun))); }; s.watch();
    const sentUp = () => { if (s.uploaded) return; s.uploaded = true; if (!heard) return; const i = { lengthComputable: size > 0, loaded: size, total: size }; for (const t of ["progress", "load", "loadend"]) if (mine()) fire(up, t, i, ProgressEvent); };
    if (!may) { queueTask(() => { if (mine() && !s.over) failAsk(x, "error"); }); return; }
    let last = 0;
    s.id = requestParts(s.method, s.url, heads, b ?? "", {
      head: (a) => { if (s.over || !mine()) return; if (!a.ok) { failAsk(x, "error"); return; } sentUp(); if (!mine()) return; took(s, a); setStage(x, 2); },
      piece: (p) => { if (s.over || !mine() || s.method === "HEAD") return; s.list.push(new Uint8Array(p)); s.words = s.value = undefined; const t = performance.now(); if (t - last < 50) return; last = t; setStage(x, 3); if (mine() && !s.over) fire(x, "progress", progress(s), ProgressEvent); },
      over: (why) => {
        if (s.over || !mine()) return; if (why || !s.got) { failAsk(x, "error"); return; }
        if (s.state < 3) { s.state = 3; if (s.list.length) fire(x, "readystatechange"); if (!mine() || s.over) return; }
        const init = progress(s); fire(x, "progress", init, ProgressEvent); if (!mine() || s.over) return;
        s.over = true; s.sent = false; clearTimeout(s.clock); setStage(x, 4); if (!mine()) return; fire(x, "load", init, ProgressEvent); if (mine()) fire(x, "loadend", init, ProgressEvent);
      },
    });
  }
  abort() { const s = of(this); dropAsk(s.id); if (s.state === 1 && s.sent || s.state === 2 || s.state === 3) failAsk(this, "abort"); if (s.state === 4) { s.state = 0; forgetAnswer(s); } }
}
const setStage = (x, n) => { of(x).state = n; fire(x, "readystatechange"); };
const forgetAnswer = (s) => { s.got = null; s.list = []; s.words = s.value = s.page = undefined; };
const took = (s, a) => { s.got = { ...a, heads: headersFrom(a.headers, "immutable") }; };
const progress = (s) => { const n = s.list.reduce((n, b) => n + b.length, 0), all = headerOf(s.got.heads, "content-encoding") === null ? +(headerOf(s.got.heads, "content-length") ?? 0) || 0 : 0; return { lengthComputable: all > 0, loaded: n, total: all }; };
/** Ends a request that came to nothing, which also ends what was being sent. */
const failAsk = (x, type) => {
  const s = of(x), turn = s.turn; s.state = 4; s.sent = false; s.over = true; clearTimeout(s.clock); forgetAnswer(s);
  fire(x, "readystatechange"); if (s.turn !== turn) return;
  if (!s.uploaded) { s.uploaded = true; if (s.heard) { fire(s.up, type, {}, ProgressEvent); if (s.turn === turn) fire(s.up, "loadend", {}, ProgressEvent); } } if (s.turn !== turn) return;
  fire(x, type, {}, ProgressEvent); if (s.turn === turn) fire(x, "loadend", {}, ProgressEvent);
};
const bytesHeld = (s) => { if (s.list.length > 1) s.list = [joinBytes(s.list)]; return s.list.length ? whole_(s.list[0]).slice(0) : new ArrayBuffer(0); };
const serialMime = (v, charset) => { let out = essence(v), any = false; const seen = new Set(); for (const x of v.matchAll(/;[\t\n\r ]*([^=;]+)=("(?:[^"\\]|\\.)*"?|[^;]*)/g)) { const k = lower(x[1]); if (seen.has(k)) continue; seen.add(k); out += `;${k}=${k === "charset" && !any ? (any = true, charset) : x[2].trimEnd()}`; } return out; };
/** What an answer is taken to be: what the page says it is, or else what the site says. */
const finalMime = (s) => { if (s.mime !== undefined) { const m = mimeIn(s.mime); return { ...m, whole: kindOf_(s.mime) }; } const m = mimeOf(s.got.heads); return m ? { ...m, whole: kindOf_(headerOf(s.got.heads, "content-type")) } : { e: "text/xml", charset: null, whole: "text/xml" }; };
const kindOf_ = (v) => { const h = newHeaders("", [["content-type", v, "content-type"]]), o = {}; of(o).headers = h; return kindOf(o); };
const finalCharset = (s) => { const over = s.mime !== undefined ? mimeIn(s.mime)?.charset : null, c = over ?? mimeOf(s.got.heads)?.charset ?? null; return c === null ? null : $.charset("named", c) || null; };
const wordsOf = (s) => { if (!s.got) return ""; if (s.words !== undefined) return s.words; let c = finalCharset(s); const b = bytesHeld(s), m = finalMime(s); if (c === null && s.kind === "" && xmlType(m.e)) c = xmlCharset(b); return s.words = decodeAs(b, c ?? "UTF-8"); };
/** Decodes, letting a mark at the start win. */
const decodeAs = (b, c) => $.charset("decode", $.charset("sniff", b, `x/x;charset=${c}`, c), b, false)[0].replace(/^\ufeff/, "");
const xmlCharset = (b) => { const m = /^<\?xml[^>]*?encoding\s*=\s*["']([A-Za-z\d._\-]+)["']/.exec(String.fromCharCode(...new Uint8Array(b, 0, Math.min(b.byteLength, 512)))); return m ? $.charset("named", m[1]) || null : null; };
const pageOf = (s) => {
  if (s.page !== undefined) return s.page; if (!s.got) return null; const m = finalMime(s), html = m.e === "text/html"; if (!html && !xmlType(m.e) || s.kind === "" && html || s.got.status === 0) return s.page = null;
  const b = bytesHeld(s); let c = finalCharset(s); if (!b.byteLength) return s.page = null; if (c === null) c = html ? $.charset("sniff", b, "text/html", "UTF-8") : xmlCharset(b) ?? "UTF-8";
  const d = $.parseDoc(decodeAs(b, c), html ? "text/html" : "application/xml"); if (!html) { const r = d.documentElement; if (!r || r.localName === "parsererror" && r.namespaceURI?.includes("mozilla.org")) return s.page = null; Object.setPrototypeOf(d, XMLDocument.prototype); of(d).kind = m.e; }
  of(d).url = s.got.url; of(d).charset = c; return s.page = d;
};
handlers(XMLHttpRequest.prototype, ["readystatechange"]);
for (const [i, k] of ["UNSENT", "OPENED", "HEADERS_RECEIVED", "LOADING", "DONE"].entries()) constants(XMLHttpRequest, { [k]: i });
expose(Headers, Request, Response, XMLHttpRequestEventTarget, XMLHttpRequestUpload, XMLHttpRequest);
