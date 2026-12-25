// Messages: values that leave for another place, ports, and workers

/** Errors that keep their class on the way. */
const ERRORS = { EvalError, RangeError, ReferenceError, SyntaxError, TypeError, URIError };
/** Things of the web that can be copied, by a letter of their own. */
const COPIED = {
  P: [(v) => v instanceof DOMPointReadOnly, (v) => [v instanceof DOMPoint, v.x, v.y, v.z, v.w], (l) => new (l[0] ? DOMPoint : DOMPointReadOnly)(...l.slice(1))],
  C: [(v) => v instanceof DOMRectReadOnly, (v) => [v instanceof DOMRect, v.x, v.y, v.width, v.height], (l) => new (l[0] ? DOMRect : DOMRectReadOnly)(...l.slice(1))],
  Q: [(v) => v instanceof DOMQuad, (v) => [v.p1, v.p2, v.p3, v.p4].map((p) => [p.x, p.y, p.z, p.w]), (l) => new DOMQuad(...l.map(([x, y, z, w]) => ({ x, y, z, w })))],
  M: [(v) => v instanceof DOMMatrixReadOnly, (v) => [v instanceof DOMMatrix, v.is2D, [...v.toFloat64Array()]], ([m, flat, n]) => new (m ? DOMMatrix : DOMMatrixReadOnly)(flat ? [n[0], n[1], n[4], n[5], n[12], n[13]] : n)],
};
const uncloned = (why) => oops("DataCloneError", why);
/**
 * Takes a value apart: `nodes` describes its objects, `parts` holds bytes and other things that go
 * along as they are, and `cores` the ports. What is in `moved` leaves this place for good.
 */
const packUp = (value, moved = [], kept = false) => {
  moved = [...moved ?? []];
  const nodes = [], parts = [], cores = [], seen = new Map(), gone = new Map();
  for (const x of moved) {
    if (gone.has(x)) uncloned("Something is to be moved twice.");
    if (x instanceof ArrayBuffer) { if (x.detached) uncloned("The buffer has been moved already."); } else if (x instanceof MessagePort) { if (!of(x).core) uncloned("The port has been moved already."); } else if (typeof ReadableStream === "function" && x instanceof ReadableStream) { if (x.locked) uncloned("The stream is locked."); } else if (window.OffscreenCanvas && x instanceof OffscreenCanvas) { if (of(x).paint) oops("InvalidStateError", "The canvas is in use."); if (of(x).left) uncloned("The canvas has been moved already."); } else if (!(window.ImageBitmap && x instanceof ImageBitmap)) uncloned("This object can't be moved."); else if (!of(x).board) uncloned("The picture is closed.");
    gone.set(x, -1);
  }
  const add = (v) => { const i = nodes.length; nodes.push(null); seen.set(v, i); return i; };
  const part = (x) => { parts.push(x); return parts.length - 1; };
  const all = (v, list = Object.keys(v)) => { const out = []; for (const k of list) if (Object.prototype.hasOwnProperty.call(v, k)) out.push(k, go(v[k])); return out; };
  // Whatever can stand for itself does; the rest are lists: [number] for an object seen, or a letter and what it takes.
  const go = (v) => {
    if (v === null || typeof v === "boolean" || typeof v === "string") return v;
    if (typeof v === "number") return Number.isFinite(v) && !Object.is(v, -0) ? v : ["n", String(Object.is(v, -0) ? "-0" : v)];
    if (v === undefined) return ["u"]; if (typeof v === "bigint") return ["i", String(v)];
    if (typeof v === "symbol") uncloned(`${String(v)} could not be cloned.`);
    if (seen.has(v)) return [seen.get(v)];
    if (gone.has(v)) {
      const i = add(v);
      if (v instanceof MessagePort) { cores.push(null); gone.set(v, cores.length - 1); nodes[i] = ["port", cores.length - 1]; }
      else if (v instanceof ArrayBuffer) { parts.push(null); gone.set(v, parts.length - 1); nodes[i] = ["b", parts.length - 1, v.resizable ? v.maxByteLength : -1]; }
      else if (window.OffscreenCanvas && v instanceof OffscreenCanvas) {
        const s = of(v); let at = -1; if (s.far) { cores.push(coreOf(s.far)); at = cores.length - 1; } else if (s.shownBy) { const c = new MessageChannel(); showFar(s.shownBy, c.port1); cores.push(coreOf(c.port2)); at = cores.length - 1; }
        nodes[i] = ["off", s.w, s.h, at]; s.left = true; s.w = s.h = 0;
      } else if (window.ImageBitmap && v instanceof ImageBitmap) { nodes[i] = pixelsOf(v, part); v.close(); }
      else { const c = new MessageChannel(); pourInto(v, c.port1); cores.push(coreOf(c.port2)); nodes[i] = ["stream", cores.length - 1]; }
      return [i];
    }
    if (typeof v === "function") uncloned(`${v.name || "A function"} could not be cloned.`);
    if ($.isNode(v) || v === window) uncloned("This object could not be cloned.");
    const i = add(v);
    const kind = $.kind(v);
    if (Array.isArray(v)) nodes[i] = ["a", v.length, ...all(v)];
    else if (v instanceof ArrayBuffer) { if (v.detached) uncloned("The buffer has been moved away."); nodes[i] = ["b", part(v.slice(0)), v.resizable ? v.maxByteLength : -1]; }
    else if (own.has(v) && of(v).wasm === "Module") if (kept) uncloned("A module can't be kept."); else nodes[i] = ["wasm", part($.wBytes(of(v).id)), of(v).options.sets, of(v).options.texts];
    else if (typeof SharedArrayBuffer === "function" && v instanceof SharedArrayBuffer) nodes[i] = ["shared", part(v)];
    else if (ArrayBuffer.isView(v)) {
      const buffer = v.buffer; if (buffer.detached) uncloned("The buffer has been moved away."); const follows = buffer.resizable && (v instanceof DataView ? viewFollows(v, "byteLength") : viewFollows(v, "length"));
      nodes[i] = ["v", v instanceof DataView ? "DataView" : v[Symbol.toStringTag], go(buffer), v.byteOffset, follows ? -1 : v instanceof DataView ? v.byteLength : v.length];
    } else if (kind === "Date") nodes[i] = ["d", go(+v)]; else if (kind === "RegExp") nodes[i] = ["r", v.source, v.flags];
    else if (kind === "Map") { const l = []; for (const [a, b] of [...Map.prototype.entries.call(v)]) l.push(a, b); nodes[i] = ["m", ...l.map(go)]; } else if (kind === "Set") nodes[i] = ["s", ...[...Set.prototype.values.call(v)].map(go)];
    else if (kind === "Boolean" || kind === "Number" || kind === "String" || kind === "BigInt") nodes[i] = ["o", go(v.valueOf())]; else if (kind === "Symbol") uncloned("A symbol could not be cloned.");
    else if (v instanceof DOMException) nodes[i] = ["x", v.name, v.message, String(v.stack ?? "")];
    else if (v instanceof Error || kind === "Error") { const d = Object.getOwnPropertyDescriptor(v, "message"), name = str(v.name ?? "Error"), c = Object.getOwnPropertyDescriptor(v, "cause"); nodes[i] = ["e", Object.hasOwn(ERRORS, name) ? name : "Error", d && "value" in d ? str(d.value) : ["u"], typeof v.stack === "string" ? v.stack : "", c && "value" in c ? [go(c.value)] : null]; }
    else if (v instanceof File) nodes[i] = ["f", part(v), v.name, v.lastModified, v.type]; else if (v instanceof Blob) nodes[i] = ["B", part(v), v.type];
    else if (v instanceof FileList) nodes[i] = ["F", ...Array.from(v, go)];
    else if (window.ImageBitmap && v instanceof ImageBitmap) nodes[i] = pixelsOf(v, part);
    else if (window.ImageData && v instanceof window.ImageData) nodes[i] = ["I", go(v.data), v.width, v.height];
    else {
      const k = Object.keys(COPIED).find((k) => COPIED[k][0](v));
      if (k) nodes[i] = [k, COPIED[k][1](v)];
      else { if (own.has(v) || kind !== "Object" && kind !== "Arguments" || v instanceof EventTarget) uncloned(`${v.constructor?.name ?? "This object"} could not be cloned.`); nodes[i] = ["", ...all(v)]; }
    }
    return [i];
  };
  const root = go(value);
  for (const [x, at] of gone) {
    if (x instanceof MessagePort) { const c = of(x).core; of(x).core = null; c.port = null; c.on = false; if (at >= 0) cores[at] = c; else cores.push(c); if (at < 0) gone.set(x, cores.length - 1); }
    else if (x instanceof ArrayBuffer) { const b = x.transfer(); if (at >= 0) parts[at] = b; }
  }
  // Which of the ports the receiver sees as `ports`, in the order they were given.
  return { root, nodes, parts, cores, ports: moved.filter((x) => x instanceof MessagePort).map((x) => gone.get(x)) };
};
const pixelsOf = (v, part) => { const b = of(v).board; if (!b) uncloned("The picture is closed."); if (b.tainted) uncloned("The picture is of another site."); return ["bmp", part($.board("get", b.key, 0, 0, b.w, b.h)), b.w, b.h]; };
const coreOf = (p) => { const c = of(p).core; of(p).core = null; c.port = null; c.on = false; return c; };
/** Reads a stream for someone at the other end of a port, piece by piece as they ask for more. */
const pourInto = (stream, port) => {
  const r = stream.getReader();
  port.onmessage = async ({ data }) => {
    if (data[0] === "stop") { r.cancel(data[1]).catch(() => { }); port.close(); return; }
    try { const { done, value } = await r.read(); if (done) { port.postMessage(["end"]); return; } try { port.postMessage(["piece", value]); } catch (e) { port.postMessage(["fail", e]); r.cancel(e).catch(() => { }); } }
    catch (e) { try { port.postMessage(["fail", e]); } catch { port.postMessage(["fail"]); } }
  };
};
const streamFrom = (port) => new ReadableStream({
  pull(c) { return new Promise((ok) => { port.onmessage = ({ data: [k, v] }) => { if (k === "piece") c.enqueue(v); else if (k === "end") c.close(); else c.error(v); ok(); }; port.postMessage(["more"]); }); },
  cancel(why) { try { port.postMessage(["stop", why]); } catch { port.postMessage(["stop"]); } },
}, { highWaterMark: 0 });
/** Whether a view grows with its buffer. */
const viewFollows = (v, k) => { try { const b = v.buffer, was = b.byteLength; if (was >= b.maxByteLength) return false; const n = v[k]; b.resize(b.maxByteLength); const more = v[k] !== n; b.resize(was); return more; } catch { return false; } };
/** Puts a value together again, answering it and the ports that came along. */
const unpack = (m) => {
  const made = [], ports = m.cores.map((c) => portOf(c));
  const value = (x) => { if (!Array.isArray(x)) return x; if (typeof x[0] === "number") return make(x[0]); return x[0] === "u" ? undefined : x[0] === "n" ? Number(x[1]) : BigInt(x[1]); };
  const fill = (o, l) => { for (let i = 0; i < l.length; i += 2) Object.defineProperty(o, l[i], { value: value(l[i + 1]), writable: true, enumerable: true, configurable: true }); return o; };
  const make = (i) => {
    if (i in made) return made[i];
    const [k, a, b, c, d] = m.nodes[i], put = (o) => made[i] = o, l = m.nodes[i];
    switch (k) {
      case "": return fill(put({}), l.slice(1)); case "a": return fill(put(new Array(a)), l.slice(2)); case "port": return put(ports[a]); case "stream": return put(streamFrom(ports[a])); case "shared": return put(m.parts[a]); case "wasm": return put(madeModule(m.parts[a], { sets: b, texts: c }));
      case "b": { const x = m.parts[a]; if (b < 0) return put(x); const r = new ArrayBuffer(x.byteLength, { maxByteLength: b }); new Uint8Array(r).set(new Uint8Array(x)); return put(r); }
      case "v": { const o = value(b), C = a === "DataView" ? DataView : globalThis[a]; return put(d < 0 ? new C(o, c) : new C(o, c, d)); }
      case "d": return put(new Date(value(a))); case "r": return put(new RegExp(a, b)); case "o": return put(Object(value(a)));
      case "m": { const o = put(new Map()); for (let j = 1; j < l.length; j += 2) o.set(value(l[j]), value(l[j + 1])); return o; } case "s": { const o = put(new Set()); for (const x of l.slice(1)) o.add(value(x)); return o; }
      case "x": { const o = put(new DOMException(b, a)); return o; }
      case "e": { const o = put(Object.create((ERRORS[a] ?? Error).prototype)); const e = new (ERRORS[a] ?? Error)(); made[i] = e; if (typeof b === "string") $.hide(e, "message", b, 5); $.hide(e, "stack", c, 5); if (d) $.hide(e, "cause", value(d[0]), 5); return o && e; }
      case "f": { const o = new File([], b, { type: d, lastModified: c }); of(o).bytes = bytesIn(m.parts[a]); of(o).type = d; return put(o); } case "B": { const o = new Blob([]); of(o).bytes = bytesIn(m.parts[a]); of(o).type = b; return put(o); }
      case "F": { const o = Object.create(FileList.prototype); l.slice(1).forEach((x, j) => { o[j] = value(x); }); $.hide(o, "length", l.length - 1, 1); return put(o); }
      case "off": { const o = new OffscreenCanvas(a, b); if (c >= 0) of(o).far = ports[c]; return put(o); }
      case "bmp": { const o = new Board(b, c); if (b && c) $.board("put", o.key, m.parts[a], b, 0, 0, [0, 0, b, c]); return put(newBitmap(o)); }
      case "I": return put(new window.ImageData(value(a), b, c));
      default: return put(COPIED[k][2](a));
    }
  };
  return { data: value(m.root), ports: Object.freeze(m.ports.map((i) => ports[i])) };
};
const bytesIn = (x) => x instanceof Blob ? of(x).bytes : x;
const structuredClone = function structuredClone(v, options = undefined) { need(arguments, 1, "structuredClone"); return unpack(packUp(v, movedIn(options))).data; };
const onlyObjects = (l) => { for (const x of l) if (!isObj(x)) throw new TypeError("Only objects can be moved"); return l; };
/** What the last argument of a `postMessage` says is to be moved. */
const movedIn = (o) => { if (o === undefined || o === null) return []; if (!isObj(o)) throw new TypeError("The options are not an object"); if (o[Symbol.iterator]) return onlyObjects([...o]); const l = o.transfer; if (l === undefined) return []; if (!isObj(l) || !l[Symbol.iterator]) throw new TypeError("transfer is not a list"); return onlyObjects([...l]); };
/** `postMessage` of a window: only for the origin it names, if it names one. */
const postTo = (w, v, to, moved, origin) => {
  let list = []; if (isObj(to)) { list = movedIn(to); to = to.targetOrigin; } else list = movedIn(moved);
  to = to === undefined ? "/" : str(to); let only = null;
  if (to !== "*") { only = to === "/" ? window.origin : $.url(to)?.[10]; if (!only) oops("SyntaxError", `'${to}' is not an origin.`); }
  const m = packUp(v, list), source = $.caller(); queueTask(() => { if (only !== null && origin() !== only) return; handOver(w, m, { origin: window.origin, source }); });
};
/** Hands a packed message to a target as an event. */
const handOver = (target, m, init = {}) => { let x; try { x = unpack(m); } catch { fire(target, "messageerror", { ...init, data: null }, MessageEvent); return; } const e = new MessageEvent("message", { ...init, ports: x.ports }); of(e).more.data = x.data; of(e).trusted = true; dispatch(target, e); };

// Ports. A port that stays put is a `port` of a `core`; the core moves, with what is still to be
// read and whom it talks to: another core here, or one elsewhere, which is a way out and a key.

const newCore = () => ({ port: null, queue: [], on: false, over: false, twin: null, away: null, key: "" });
const portOf = (core) => { const p = Object.create(MessagePort.prototype); of(p).core = core; core.port = p; return p; };
/** Ports that others reach from outside, by way and key. */
const doors = new Map();
let doorId = 0;
const deliver = (core, m) => {
  if (core.away !== null) { sendOut(core.away, core.key, m); return; }
  if (core.over) return;
  core.queue.push(m);
  if (core.on) queueTask(() => readPort(core));
};
const readPort = (core) => { if (!core.on || core.over || !core.port || !core.queue.length) return; handOver(core.port, core.queue.shift()); };
/** Sends a message to another process, leaving doors open for the ports in it. */
const sendOut = (way, key, m, to = "*") => {
  const cores = m.cores.map((c) => {
    const k = `${$.worker() ? "w" : "p"}${++doorId}`, far = { ...newCore(), away: way, key: k };
    if (c.away !== null) { doors.set(`${c.away}:${c.key}`, far); doors.set(`${way}:${k}`, c); }
    else if (c.twin) { if (c.twin.away === null) c.twin.twin = far; doors.set(`${way}:${k}`, c.twin); if (c.twin.away !== null) doors.set(`${c.twin.away}:${c.twin.key}`, far); }
    for (const x of c.queue) sendOut(way, k, x);
    return k;
  });
  const parts = [], notes = m.parts.map((x) => { if (!(x instanceof Blob) && !(x instanceof ArrayBuffer)) uncloned("This object can't go to another process."); parts.push(bytesIn(x)); return 0; });
  const out = [way, key, JSON.stringify([m.root, m.nodes, cores, m.ports, notes.length]), parts], early = way && workers.get(way)?.early;
  if (typeof way === "string") $.kin("post", [way, to, key, out[2]], [], parts); else if (early) early.push(out); else $.post(...out);
};
const comeIn = (way, text, parts) => { const [root, nodes, keys, ports] = JSON.parse(text); return { root, nodes, parts, ports, cores: keys.map((k) => { const c = newCore(); c.twin = { ...newCore(), away: way, key: k }; doors.set(`${way}:${k}`, c); return c; }) }; };

class MessagePort extends EventTarget {
  constructor() { throw new TypeError("Illegal constructor"); }
  postMessage(v, options = undefined) {
    need(arguments, 1, "postMessage"); const core = of(this).core, moved = movedIn(options);
    if (moved.includes(this)) uncloned("A port can't send itself.");
    const lost = core?.twin?.port && moved.includes(core.twin.port), m = packUp(v, moved);
    if (core && core.twin && !core.over && !lost) deliver(core.twin, m);
  }
  start() { const c = of(this).core; if (!c || c.on) return; c.on = true; for (const _ of c.queue) queueTask(() => readPort(c)); }
  close() { const c = of(this).core; if (!c || c.over) return; c.over = true; if (c.twin && c.twin.away === null && !c.twin.over) { const t = c.twin; queueTask(() => { t.over = true; if (t.port) fire(t.port, "close"); }); } }
}
handlers(MessagePort.prototype, ["message", "messageerror", "close"]);
{ const d = Object.getOwnPropertyDescriptor(MessagePort.prototype, "onmessage"), set = d.set; d.set = function onmessage(f) { set.call(this, f); this.start(); }; Object.defineProperty(MessagePort.prototype, "onmessage", d); }
class MessageChannel { constructor() { const a = newCore(), b = newCore(); a.twin = b; b.twin = a; of(this).a = portOf(a); of(this).b = portOf(b); } get port1() { return of(this).a; } get port2() { return of(this).b; } }
const channels = new Set();
class BroadcastChannel extends EventTarget {
  constructor(n) { super(); need(arguments, 1, "BroadcastChannel"); of(this).name = str(n); channels.add(this); }
  get name() { return of(this).name; }
  postMessage(v) { need(arguments, 1, "postMessage"); if (!channels.has(this)) oops("InvalidStateError", "The channel is closed."); const m = packUp(v); $.kin("channel", [this.name, JSON.stringify([m.root, m.nodes, [], m.ports])], [], m.parts.map((x) => bytesIn(x))); for (const c of channels) if (c !== this && c.name === this.name) queueTask(() => { if (channels.has(c)) handOver(c, { ...m, cores: [] }, { origin: here().origin }); }); }
  close() { channels.delete(this); }
}
handlers(BroadcastChannel.prototype, ["message", "messageerror"]);
expose(MessagePort, MessageChannel, BroadcastChannel);

// Workers, each in a process of its own

const workers = new Map();
let workerId = 0;
/** What a script says about other sites' files, as net/walls.blood reads it. */
const embedOf = (v) => /^[ \t]*(require-corp|credentialless)[ \t]*(;([^",]|"[^"]*")*)?$/.exec(v)?.[1] ?? "";
/** Gets a worker's script and starts it; `x` has `lost`, for when there is none, and `error`. */
const hire = (url, options, shared, x) => {
  const id = ++workerId, kind = str(options.type ?? "classic");
  if (kind !== "classic" && kind !== "module") throw new TypeError(`'${kind}' is not a type of worker`);
  workers.set(id, x); x.early = [];
  // What is said to it before it is there has to wait.
  const start = (at, name, mode, source, policy = undefined, heads = null, embed = "") => {
    const seeds = new Map(); for (const [u, b] of blobs) if (b instanceof Blob && b.size < 32 << 20) seeds.set(u, b);
    const m = packUp([source, seeds, policy ?? $.manners()[0], heads ?? $.guard("words", document), embed]), parts = m.parts.map(bytesIn); $.hire(id, at, name, mode, JSON.stringify([m.root, m.nodes, [], [], parts.length]), parts); const l = x.early; x.early = null; for (const m of l) $.post(...m); };
  if (!mayLoad(docAtWork(), "worker-src", url)) { queueTask(() => x.lost()); return id; }
  if (kind === "module") { start(url, str(options.name ?? ""), 2 + shared, ""); return id; }
  const from = $.url(url), here_ = here().origin;
  if (from[5] !== "data:" && !url.startsWith("data:") && !url.startsWith("blob:") && from[10] !== here_) { queueTask(() => x.lost()); return id; }
  askWhole("GET", url, ["float-kind", "script", ...guardMark(docAtWork(), "worker-src", url), "float-dest", shared ? "sharedworker" : "worker"], "", (a) => {
    if (!workers.has(id)) return;
    if (!a.ok || a.status >= 400 || !url.startsWith("blob:") && !url.startsWith("data:") && ($.url(a.url)[10] !== here_ || !/^(text|application)\/(x-)?(java|ecma)script/i.test(headerIn(a, "content-type").trim()))) { workers.delete(id); x.lost(); return; }
    const own_ = /^(blob|data):/.test(url), embed = own_ || !isSafePage() ? "" : embedOf(headerIn(a, "cross-origin-embedder-policy"));
    // In a page that is careful about what it takes in, a worker has to be so, too.
    if (!shared && !own_ && !embed && family.may.has("embed")) { workers.delete(id); x.lost(); return; }
    start(a.url, str(options.name ?? ""), shared, textIn(a.bytes, "text/javascript;charset=utf-8"), /^(blob|data):/.test(url) ? undefined : headerIn(a, "referrer-policy"), own_ ? null : wordsIn(a), embed);
  });
  return id;
};
const askWhole = (method, url, headers, body_, f) => { const l = local(url); if (l) { queueTask(() => f(l)); return; } ask(method, url, headers, body_, f, true, false); };
/** The policies an answer came with, in words for a worker. */
const wordsIn = (a) => { const out = []; for (let i = 0; i < a.headers.length; i += 2) { const k = lower(a.headers[i]); if (k === "content-security-policy" || k === "content-security-policy-report-only") for (const p of a.headers[i + 1].split(",")) if (p.trim()) out.push(`${k === "content-security-policy" ? "e" : "r"}${a.url}\n${p.trim()}`); } return out; };
const workerUrl = (u) => { const p = $.url(str(u), baseOf(docAtWork()), document.characterSet); if (!p) oops("SyntaxError", `'${u}' is not a valid address.`); return p[0]; };
class Worker extends EventTarget {
  constructor(url, options = {}) {
    super(); need(arguments, 1, "Worker"); const s = of(this); url = workerUrl(url); options ??= {};
    s.held = [];
    s.id = hire(url, options, 0, { lost: () => { fire(this, "error", { cancelable: true }); }, said: (m) => handOver(this, m), error: (e) => { if (e.lost) fire(this, "error", { cancelable: true }); else workerFailed(this, e); } });
  }
  postMessage(v, options = undefined) { need(arguments, 1, "postMessage"); const s = of(this), m = packUp(v, movedIn(options)); if (!s.over) sendOut(s.id, "", m); }
  terminate() { const s = of(this); if (s.over) return; s.over = true; const x = workers.get(s.id); workers.delete(s.id); if (x && !x.early) $.dismiss(s.id); }
}
const workerFailed = (w, e) => { if (fire(w, "error", { cancelable: true, message: e.message, filename: e.filename, lineno: e.lineno, colno: e.colno }, ErrorEvent)) { if ($.worker()) failUp(e); else { const ev = new ErrorEvent("error", { ...e, cancelable: true }); if (window.dispatchEvent(ev)) $.log(e.message); } } };
handlers(Worker.prototype, ["message", "messageerror", "error"]);
const sharedWorkers = new Map();
class SharedWorker extends EventTarget {
  constructor(url, options = {}) {
    super(); need(arguments, 1, "SharedWorker"); if (!isObj(options)) options = { name: options }; url = workerUrl(url);
    const key = `${url} ${str(options.name ?? "")}`, c = new MessageChannel(); of(this).port = c.port1;
    let x = sharedWorkers.get(key);
    if (!x) { x = { all: [] }; sharedWorkers.set(key, x); x.id = hire(url, options, 1, { lost: () => { sharedWorkers.delete(key); for (const w of x.all) fire(w, "error", { cancelable: true }); }, said() { }, error(e) { if (e.lost) this.lost(); } }); }
    x.all.push(this); sendOut(x.id, "connect", packUp(null, [c.port2]));
  }
  get port() { return of(this).port; }
}
handlers(SharedWorker.prototype, ["error"]);
expose(Worker); if (!$.worker()) expose(SharedWorker);

/** What has come from another process: from the parent on way 0, or from a worker. */
const heardFrom = (way, key, text, parts) => {
  if (closing) return;
  if (key === "!") { workers.get(way)?.error(JSON.parse(text)); return; }
  const m = comeIn(way, text, parts), door = doors.get(`${way}:${key}`);
  if (door) { deliver(door, m); return; }
  if (way !== 0) { workers.get(way)?.said(m); return; }
  if (key === "connect") { const { ports } = unpack(m); fire(window, "connect", { data: "", ports, source: ports[0] }, MessageEvent); return; }
  if (key === "") handOver(window, m);
};
const failUp = (e) => $.post(0, "!", JSON.stringify({ lost: e.lost, message: e.message, filename: e.filename, lineno: e.lineno, colno: e.colno }), []);

class WorkerGlobalScope extends EventTarget { constructor() { throw new TypeError("Illegal constructor"); } }
class DedicatedWorkerGlobalScope extends WorkerGlobalScope { }
class SharedWorkerGlobalScope extends WorkerGlobalScope { }
class WorkerNavigator { constructor() { throw new TypeError("Illegal constructor"); } }
class WorkerLocation { constructor() { throw new TypeError("Illegal constructor"); } toString() { return this.href; } }
class FileReaderSync {
  readAsText(b, name = undefined) { return textIn(fileBytes(b), b.type, name === undefined ? "UTF-8" : $.charset("named", str(name)) || "UTF-8"); } readAsArrayBuffer(b) { return fileBytes(b).slice(0); }
  readAsBinaryString(b) { let s = ""; for (const c of new Uint8Array(fileBytes(b))) s += String.fromCharCode(c); return s; } readAsDataURL(b) { return `data:${b.type || "application/octet-stream"};base64,${$.base64(fileBytes(b))}`; }
}
const fileBytes = (b) => { if (!(b instanceof Blob)) throw new TypeError("The argument is not a Blob"); return of(b).bytes; };
const IN_WORKERS = ("EventTarget Event CustomEvent MessageEvent ErrorEvent PromiseRejectionEvent CloseEvent ProgressEvent DOMException AbortController AbortSignal Blob File FileList FileReader FormData Headers Request Response XMLHttpRequest XMLHttpRequestEventTarget XMLHttpRequestUpload WebSocket EventSource MessageChannel MessagePort BroadcastChannel Worker URL URLSearchParams TextEncoder TextDecoder TextEncoderStream TextDecoderStream CompressionStream DecompressionStream " +
  "WebAssembly IDBFactory IDBDatabase IDBTransaction IDBObjectStore IDBIndex IDBCursor IDBCursorWithValue IDBKeyRange IDBRecord IDBRequest IDBOpenDBRequest IDBVersionChangeEvent DOMStringList indexedDB " +
  "ReadableStream ReadableStreamDefaultReader ReadableStreamBYOBReader ReadableStreamDefaultController ReadableByteStreamController ReadableStreamBYOBRequest WritableStream WritableStreamDefaultWriter WritableStreamDefaultController TransformStream TransformStreamDefaultController ByteLengthQueuingStrategy CountQueuingStrategy " +
  "Crypto CryptoKey SubtleCrypto Performance PerformanceEntry PerformanceMark PerformanceMeasure PerformanceObserver PerformanceObserverEntryList PerformanceResourceTiming DOMPoint DOMPointReadOnly DOMRect DOMRectReadOnly DOMQuad DOMMatrix DOMMatrixReadOnly ImageData ImageBitmap OffscreenCanvas OffscreenCanvasRenderingContext2D CanvasGradient CanvasPattern Path2D TextMetrics FontFace " +
  "console crypto performance atob btoa fetch setTimeout clearTimeout setInterval clearInterval queueMicrotask structuredClone reportError isSecureContext origin crossOriginIsolated createImageBitmap").split(" ");
let workText = "", closing = false;
/** Runs a worker's own script. What can't even be read is the business of whoever started it. */
const work = (url) => { let f; try { f = $.script(workText, url, window); } catch (e) { failUp({ lost: true }); return; } try { f(); } catch (e) { report(e); } };
const workModule = (url) => { $.module(url).then(() => { }, (e) => { if (e instanceof SyntaxError || e instanceof TypeError && /^Failed to fetch/.test(e.message)) { $.log(e.message); failUp({ lost: true }); } else report(e); }); };
/** Makes the global a worker's instead of a window's. */
const becomeWorker = (mode, name, text, parts) => {
  const [source, seeds, policy, words, embed] = unpack(comeIn(0, text, parts)).data; if (embed) $.kin("embed", [embed], [], []); workText = source; $.manners(policy); if (words.length) $.guard("take", document, words);
  for (const [u, b] of seeds) { blobs.set(u, b); $.keepBlob(u, of(b).bytes, b.type); }
  const keep = new Set([...beforeWeb, ...IN_WORKERS]), shared = $.worker() === 1;
  for (const k of Object.getOwnPropertyNames(window)) if (!keep.has(k)) delete window[k];
  const C = shared ? SharedWorkerGlobalScope : DedicatedWorkerGlobalScope;
  expose(WorkerGlobalScope, C, WorkerNavigator, WorkerLocation, FileReaderSync);
  Object.setPrototypeOf(window, C.prototype);
  const put = (k, value, o = WorkerGlobalScope.prototype) => Object.defineProperty(o, k, { get() { return value; }, set(v) { Object.defineProperty(window, k, { value: v, writable: true, enumerable: true, configurable: true }); }, enumerable: true, configurable: true });
  const loc = Object.create(WorkerLocation.prototype), nav = Object.create(WorkerNavigator.prototype), u = here();
  for (const k of ["href", "origin", "protocol", "host", "hostname", "port", "pathname", "search", "hash"]) { Object.defineProperty(WorkerLocation.prototype, k, { get() { return u[k]; }, enumerable: true, configurable: true }); }
  for (const k of ["appCodeName", "appName", "appVersion", "platform", "product", "userAgent", "language", "languages", "onLine", "hardwareConcurrency", "storage", "locks", "permissions"]) if (k in Navigator.prototype) Object.defineProperty(WorkerNavigator.prototype, k, Object.getOwnPropertyDescriptor(Navigator.prototype, k));
  for (const [k, v] of [["self", window], ["location", loc], ["navigator", nav]]) Object.defineProperty(WorkerGlobalScope.prototype, k, { get() { return v; }, set: undefined, enumerable: true, configurable: true });
  handlers(WorkerGlobalScope.prototype, ["error", "languagechange", "offline", "online", "rejectionhandled", "unhandledrejection"]);
  const fn = (o, list) => { for (const k in list) $.hide(o, k, list[k], 7); };
  fn(WorkerGlobalScope.prototype, { importScripts(...urls) {
    if (mode >= 2) throw new TypeError("Modules can't use importScripts");
    const list = urls.map((x) => { const p = $.url(str(x), $.pageUrl(), "UTF-8"); if (!p) oops("SyntaxError", `'${x}' is not a valid address.`); return p[0]; });
    for (const url of list) {
      if (!mayLoad(document, "script-src-elem", url)) oops("NetworkError", `The script at '${url}' may not be loaded here.`);
      const a = local(url) ?? askNow("GET", url, ["float-kind", "script", "float-plain", "1", ...guardMark(document, "script-src-elem", url)], "");
      if (!a || !a.ok || a.status >= 400 || !url.startsWith("blob:") && !/^(text|application)\/(x-)?(java|ecma)script/i.test(headerIn(a, "content-type").trim())) oops("NetworkError", `The script at '${url}' failed to load.`);
      $.script(textIn(a.bytes, "text/javascript;charset=utf-8"), a.url, window)();
    }
  } });
  put("name", name, C.prototype);
  if (shared) { handlers(C.prototype, ["connect"]); fn(C.prototype, { close() { closing = true; timers.clear(); $.quit(); } }); }
  else {
    handlers(C.prototype, ["message", "messageerror"]);
    fn(C.prototype, { postMessage(v, options = undefined) { need(arguments, 1, "postMessage"); sendOut(0, "", packUp(v, movedIn(options))); }, close() { closing = true; timers.clear(); $.quit(); }, requestAnimationFrame: functions.requestAnimationFrame, cancelAnimationFrame: functions.cancelAnimationFrame });
  }
  Object.defineProperty(window, Symbol.toStringTag, { value: C.name, configurable: true });
};
