// IndexedDB: databases that live in the page's process and are written down whole when they change

const badDb = (name, why) => new DOMException(why, name);

// Keys. Inside they are numbers, texts and such with their kind: ["n", 1], ["s", "a"], ["a", [..]].

const KIND_ORDER = { n: 0, d: 1, s: 2, b: 3, a: 4 };
const cmpKeys = (a, b) => {
  if (a[0] !== b[0]) return KIND_ORDER[a[0]] < KIND_ORDER[b[0]] ? -1 : 1;
  const x = a[1], y = b[1];
  if (a[0] === "a") { for (let i = 0; i < x.length && i < y.length; i++) { const c = cmpKeys(x[i], y[i]); if (c) return c; } return x.length < y.length ? -1 : x.length > y.length ? 1 : 0; }
  if (a[0] === "b") { for (let i = 0; i < x.length && i < y.length; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return x.length < y.length ? -1 : x.length > y.length ? 1 : 0; }
  return x < y ? -1 : x > y ? 1 : 0;
};
/** A value as a key, or nothing if it can't be one. */
const keyFrom = (v, seen = []) => {
  if (typeof v === "number") return v !== v ? null : ["n", v];
  if (typeof v === "string") return ["s", v];
  if (!isObj(v)) return null;
  if (v instanceof Date) { const t = Date.prototype.getTime.call(v); return t !== t ? null : ["d", t]; }
  if (v instanceof ArrayBuffer || ArrayBuffer.isView(v)) { if ((v instanceof ArrayBuffer ? v : v.buffer).detached) return null; return ["b", new Uint8Array(whole_(bytesOf(v))).slice()]; }
  if (!Array.isArray(v) || seen.includes(v)) return null;
  const out = [], within = [...seen, v];
  for (let i = 0, n = v.length; i < n; i++) { if (!Object.prototype.hasOwnProperty.call(v, i)) return null; const k = keyFrom(v[i], within); if (!k) return null; out.push(k); }
  return ["a", out];
};
const needKey = (v) => keyFrom(v) ?? oops("DataError", "This can't be a key.");
const fromKey = (k) => k[0] === "d" ? new Date(k[1]) : k[0] === "b" ? k[1].slice().buffer : k[0] === "a" ? k[1].map(fromKey) : k[1];
const keyText = (k) => k[0] === "n" ? ["n", Object.is(k[1], -0) ? "-0" : Number.isFinite(k[1]) ? k[1] : String(k[1])] : k[0] === "b" ? ["b", $.base64(k[1])] : k[0] === "a" ? ["a", k[1].map(keyText)] : k;
const textKey = (k) => k[0] === "n" ? ["n", Number(k[1])] : k[0] === "b" ? ["b", Uint8Array.from(atob(k[1]), (c) => c.charCodeAt(0))] : k[0] === "a" ? ["a", k[1].map(textKey)] : k;

class IDBKeyRange {
  constructor(key, l, u, lo, uo) { if (key !== own) throw new TypeError("Illegal constructor"); Object.assign(of(this), { l, u, lo, uo }); }
  get lower() { const s = of(this); return s.l ? s.lv ??= fromKey(s.l) : undefined; } get upper() { const s = of(this); return s.u ? s.uv ??= fromKey(s.u) : undefined; }
  get lowerOpen() { return of(this).lo; } get upperOpen() { return of(this).uo; }
  includes(k) { need(arguments, 1, "includes"); return inRange(of(this), needKey(k)); }
  static only(v) { need(arguments, 1, "only"); const k = needKey(v); return new IDBKeyRange(own, k, k, false, false); }
  static lowerBound(v, open = false) { need(arguments, 1, "lowerBound"); return new IDBKeyRange(own, needKey(v), null, !!open, true); }
  static upperBound(v, open = false) { need(arguments, 1, "upperBound"); return new IDBKeyRange(own, null, needKey(v), true, !!open); }
  static bound(a, b, ao = false, bo = false) {
    need(arguments, 2, "bound"); const l = needKey(a), u = needKey(b), c = cmpKeys(l, u);
    if (c > 0 || c === 0 && (ao || bo)) oops("DataError", "No key lies between these.");
    return new IDBKeyRange(own, l, u, !!ao, !!bo);
  }
}
const ALL_KEYS = { l: null, u: null, lo: false, uo: false };
const pastLower = (r, k) => { if (!r.l) return true; const c = cmpKeys(k, r.l); return c > 0 || c === 0 && !r.lo; };
const beforeUpper = (r, k) => { if (!r.u) return true; const c = cmpKeys(k, r.u); return c < 0 || c === 0 && !r.uo; };
const inRange = (r, k) => pastLower(r, k) && beforeUpper(r, k);
/** What a query means: a range, or one key. Leaving it out means everything, where that is allowed. */
const rangeOf = (q, must = false) => {
  if (q instanceof IDBKeyRange) return of(q);
  if (q === undefined || q === null) { if (must) oops("DataError", "There is no key to look for."); return ALL_KEYS; }
  const k = needKey(q); return { l: k, u: k, lo: false, uo: false };
};
const countOf = (n) => { if (n === undefined) return 0; n = Number(n); if (!(n >= 0 && n <= 0xffffffff)) throw new TypeError("This is not a number of records"); return Math.trunc(n); };

// Key paths

const PATH_PART = /^[\p{ID_Start}$_][\p{ID_Continue}$\u200c\u200d]*$/u;
const goodPath = (p) => typeof p === "string" && (p === "" || p.split(".").every((x) => PATH_PART.test(x)));
const pathFrom = (p) => { if (Array.isArray(p)) { const l = p.map(str); if (!l.length || !l.every(goodPath)) oops("SyntaxError", "The key path is not valid."); return l; } p = str(p); if (!goodPath(p)) oops("SyntaxError", "The key path is not valid."); return p; };
/** What a key path leads to in a value. */
const alongPath = (v, path) => {
  if (Array.isArray(path)) { const out = []; for (const p of path) { const x = alongPath(v, p); if (x === undefined) return undefined; out.push(x); } return out; }
  if (path === "") return v;
  for (const p of path.split(".")) {
    if (typeof v === "string" && p === "length") { v = v.length; continue; }
    if (!isObj(v)) return undefined;
    if (v instanceof Blob && (p === "size" || p === "type" || v instanceof File && (p === "name" || p === "lastModified"))) { v = v[p]; continue; }
    if (!Object.prototype.hasOwnProperty.call(v, p)) return undefined;
    v = v[p]; if (v === undefined) return undefined;
  }
  return v;
};
const canPlace = (v, path) => { const l = path.split("."), last = l.pop(); for (const p of l) { if (!isObj(v)) return false; if (!Object.prototype.hasOwnProperty.call(v, p)) return true; v = v[p]; } return isObj(v); };
const placeKey = (v, path, key) => { const l = path.split("."), last = l.pop(); for (const p of l) { if (!Object.prototype.hasOwnProperty.call(v, p)) Object.defineProperty(v, p, { value: {}, writable: true, enumerable: true, configurable: true }); v = v[p]; } Object.defineProperty(v, last, { value: key, writable: true, enumerable: true, configurable: true }); };

// Records, kept in order

/** The first place whose key is not before `k`, or with `after` the first that is behind it. */
const placeOf = (rows, k, after = false, to = null) => {
  let a = 0, b = rows.length;
  while (a < b) { const m = a + b >> 1; let c = cmpKeys(rows[m].key, k); if (c === 0 && to) c = cmpKeys(rows[m].to, to); if (c < 0 || after && c === 0) a = m + 1; else b = m; }
  return a;
};
const firstIn = (rows, r) => r.l ? placeOf(rows, r.l, r.lo) : 0;
const lastIn = (rows, r) => r.u ? placeOf(rows, r.u, !r.uo) : rows.length;
const indexKeys = (x, value) => {
  let v; try { v = alongPath(value, x.path); } catch { return []; }
  if (v === undefined) return [];
  if (x.multi && Array.isArray(v)) { const l = []; for (const i of v) { const k = keyFrom(i); if (k) l.push(k); } return l.sort(cmpKeys).filter((k, i) => i === 0 || cmpKeys(k, l[i - 1]) !== 0); }
  const k = keyFrom(v); return k ? [k] : [];
};
const dropRows = (t, st, a, b) => {
  const gone = st.rows.splice(a, b - a); if (!gone.length) return;
  t.undo.push(() => st.rows.splice(a, 0, ...gone));
  for (const x of st.live) {
    if (!x.rows.length) continue;
    const was = x.rows; if (gone.length === 1) { const k = gone[0].key; x.rows = was.filter((r) => cmpKeys(r.to, k) !== 0); } else x.rows = st.rows.length ? was.filter((r) => { const i = placeOf(gone, r.to); return i === gone.length || cmpKeys(gone[i].key, r.to) !== 0; }) : [];
    if (x.rows.length !== was.length) t.undo.push(() => { x.rows = was; });
  }
};
const addRow = (t, st, key, value, m, over) => {
  const at = placeOf(st.rows, key), there = at < st.rows.length && cmpKeys(st.rows[at].key, key) === 0;
  if (there && !over) throw badDb("ConstraintError", "There is a record with this key.");
  const list = []; for (const x of st.live) for (const k of indexKeys(x, value)) list.push([x, k]);
  for (const [x, k] of list) if (x.unique) { const i = placeOf(x.rows, k); if (i < x.rows.length && cmpKeys(x.rows[i].key, k) === 0 && cmpKeys(x.rows[i].to, key) !== 0) throw badDb("ConstraintError", `Another record has this key in the index '${x.name}'.`); }
  if (there) dropRows(t, st, at, at + 1);
  st.rows.splice(at, 0, { key, m }); t.undo.push(() => st.rows.splice(at, 1));
  for (const [x, k] of list) { const i = placeOf(x.rows, k, false, key), r = { key: k, to: key }; x.rows.splice(i, 0, r); t.undo.push(() => x.rows.splice(x.rows.indexOf(r), 1)); }
};
const packRow = (v) => { const m = packUp(v, [], true); if (m.cores.length) uncloned("A port can't be kept."); m.parts = m.parts.map((p) => { if (!(p instanceof Blob) && !(p instanceof ArrayBuffer)) uncloned("Shared memory can't be kept."); return p; }); return m; };
const rowValue = (st, r) => unpack(r.m).data;

// Databases, and where they are written down

const bases = new Map();
const KEPT = "kept:";
const shelfAt = (name) => KEPT + encodeURIComponent([...str(name)].map((c) => c.charCodeAt(0).toString(36)).join("."));
const shelf = (method, name, body, f) => ask(method, shelfAt(name), ["float-kept", "1"], body, (a) => f(a.ok && a.status === 200 ? a : null), true, false);
const baseOfName = (name) => { let b = bases.get(name); if (!b) bases.set(name, b = { name, version: 0, stores: new Map(), conns: new Set(), line: [], busy: false, txs: [], late: false, there: false }); return b; };
const writeBase = (b) => {
  const parts = [], stores = [...b.stores.values()].map((s) => ({ name: s.name, path: s.path, auto: s.auto, next: s.next, rows: s.rows.map((r) => { const n = r.m.parts.map((p) => { p = new Uint8Array(whole_(bytesOf(bytesIn(p)))); parts.push(p); return p.length; }); return [keyText(r.key), r.m.root, r.m.nodes, n]; }), indexes: [...s.indexes.values()].map((x) => ({ name: x.name, path: x.path, unique: x.unique, multi: x.multi, rows: x.rows.map((r) => [keyText(r.key), keyText(r.to)]) })) }));
  const head = new Uint8Array($.bytes(JSON.stringify({ name: b.name, version: b.version, stores }))), size = new Uint8Array(new Uint32Array([head.length]).buffer);
  return whole_(joinBytes([size, head, ...parts]));
};
const readBase = (b, buf) => {
  const all = new Uint8Array(buf), n = new Uint32Array(all.slice(0, 4).buffer)[0], j = JSON.parse(textIn(all.slice(4, 4 + n), "text/plain;charset=utf-8")); let at = 4 + n;
  b.version = j.version; b.stores = new Map();
  for (const s of j.stores) {
    const st = { name: s.name, path: s.path, auto: s.auto, next: s.next, indexes: new Map(), live: [], rows: s.rows.map(([k, root, nodes, sizes]) => ({ key: textKey(k), m: { root, nodes, cores: [], ports: [], parts: sizes.map((z) => { const p = all.slice(at, at + z).buffer; at += z; return p; }) } })) };
    for (const x of s.indexes) st.indexes.set(x.name, { name: x.name, path: x.path, unique: x.unique, multi: x.multi, rows: x.rows.map(([k, to]) => ({ key: textKey(k), to: textKey(to) })) });
    st.live = [...st.indexes.values()]; b.stores.set(s.name, st);
  }
};
/** The names and versions of all that is there, in a file of its own. */
const listBases = (f) => shelf("GET", "\0list", "", (a) => { let l = {}; try { if (a) l = JSON.parse(textIn(a.bytes, "text/plain;charset=utf-8")); } catch { } f(l); });
const noteBase = (b) => listBases((l) => { if (b.version) l[JSON.stringify(b.name)] = b.version; else delete l[JSON.stringify(b.name)]; shelf("PUT", "\0list", JSON.stringify(l), () => { }); });
const saveBase = (b, then = null) => {
  if (then) (b.waits ??= []).push(then);
  if (b.late) return; b.late = true;
  queueTask(() => { b.late = false; const l = b.waits ?? []; b.waits = null; if (!b.version) { for (const f of l) f(true); return; } shelf("PUT", b.name, writeBase(b), (a) => { for (const f of l) f(!!a); }); if (b.noted !== b.version) { b.noted = b.version; noteBase(b); } });
};
const saveBases = () => { for (const b of bases.values()) if (b.late && b.version) shelf("PUT", b.name, writeBase(b), () => { }); };
/** Brings a database in from where it was written down, unless it is in use here. */
const loadBase = (b, then) => {
  if (b.conns.size || b.late || b.txs.length) { then(); return; }
  shelf("GET", b.name, "", (a) => { if (a) try { readBase(b, a.bytes); b.noted = b.version; } catch (e) { $.log(`The database ${b.name} can't be read: ${e}`); } else { b.version = 0; b.stores = new Map(); } then(); });
};

// Requests

const IDBVersionChangeEvent = eventClass("IDBVersionChangeEvent", Event, { oldVersion: 0, newVersion: () => null });
class DOMStringList { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get length() { return of(this).l.length; } item(i) { need(arguments, 1, "item"); return of(this).l[i >>> 0] ?? null; } contains(s) { need(arguments, 1, "contains"); return of(this).l.includes(str(s)); } }
$.hide(DOMStringList.prototype, Symbol.iterator, Array.prototype.values, 5);
const nameList = (names) => { const l = [...names].sort(), o = Object.create(DOMStringList.prototype); of(o).l = l; l.forEach((x, i) => Object.defineProperty(o, i, { value: x, enumerable: true, configurable: true })); return o; };
class IDBRequest extends EventTarget {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super(); }
  get result() { const s = of(this); if (!s.done) oops("InvalidStateError", "The request has not finished."); return s.result; }
  get error() { const s = of(this); if (!s.done) oops("InvalidStateError", "The request has not finished."); return s.error ?? null; }
  get source() { return of(this).source ?? null; } get transaction() { return of(this).tx ?? null; } get readyState() { return of(this).done ? "done" : "pending"; }
}
handlers(IDBRequest.prototype, ["success", "error"]);
class IDBOpenDBRequest extends IDBRequest { }
handlers(IDBOpenDBRequest.prototype, ["blocked", "upgradeneeded"]);
/** Fires an event while a transaction may be used, and has it end badly when a listener does. */
const fireIn = (tx, target, type, init, Class = Event) => {
  const t = of(tx), e = new Class(type, init); of(e).trusted = true;
  t.active = true; brokeAt = null; const fine = dispatch(target, e); $.jobs(); if (t.active) t.active = false;
  const broke = brokeAt !== null; brokeAt = null;
  if (broke && !t.over && !t.ending) { abortTx(tx, badDb("AbortError", "An event listener failed.")); return true; }
  return fine;
};

// Transactions

class IDBTransaction extends EventTarget {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super(); }
  get mode() { return of(this).mode; } get durability() { return of(this).durability; } get db() { return of(this).db; } get error() { return of(this).error ?? null; }
  get objectStoreNames() { const t = of(this); return nameList(t.last ?? (t.mode === "versionchange" ? of(t.db).base.stores.keys() : t.names)); }
  objectStore(name) {
    need(arguments, 1, "objectStore"); const t = of(this); name = str(name);
    if (t.over) oops("InvalidStateError", "The transaction is over.");
    const st = t.names.has(name) || t.mode === "versionchange" ? of(t.db).base.stores.get(name) : null; if (!st) oops("NotFoundError", `There is no store '${name}' here.`);
    return storeIn(this, st);
  }
  abort() { const t = of(this); if (t.over || t.ending) oops("InvalidStateError", "The transaction is over."); abortTx(this, null); }
  commit() { const t = of(this); if (t.over || t.ending || !t.active) oops("InvalidStateError", "The transaction is not active."); t.active = false; t.ending = true; pushOn(this); }
}
handlers(IDBTransaction.prototype, ["abort", "complete", "error"]);
const storeIn = (tx, st) => { const t = of(tx); let o = t.stores.get(st); if (!o) { o = Object.create(IDBObjectStore.prototype); Object.assign(of(o), { tx, st, name: st.name, indexes: new Map() }); t.stores.set(st, o); } return o; };
const beginTx = (db, names, mode, durability = "default") => {
  const tx = Object.create(IDBTransaction.prototype), b = of(db).base;
  Object.assign(of(tx), { db, up: db, names: new Set(names), mode, durability, active: true, over: false, ending: false, started: false, running: false, list: [], undo: [], stores: new Map() });
  b.txs.push(tx); return tx;
};
/** Starts the transactions of a database that nothing before them stands in the way of. */
const startTxs = (b) => {
  const busy = new Set(), read = new Set();
  for (const tx of [...b.txs]) {
    const t = of(tx); let free = true;
    for (const n of t.names) if (busy.has(n) || t.mode !== "readonly" && read.has(n)) free = false;
    for (const n of t.names) (t.mode === "readonly" ? read : busy).add(n);
    if (free && !t.started) { t.started = true; pushOn(tx); }
  }
};
/** Does the next thing asked of a transaction, or ends it when there is nothing more. */
const pushOn = (tx) => {
  const t = of(tx); if (!t.started || t.running || t.over) return;
  t.running = true;
  queueTask(() => {
    t.running = false; if (t.over || t.active) { if (!t.over) pushOn(tx); return; }
    const r = t.list.shift(); if (!r) { if (!t.held) commitTx(tx); return; }
    const s = of(r); let out, bad = null; const mark = t.undo.length;
    try { out = s.op(); } catch (e) { bad = e instanceof DOMException ? e : badDb("UnknownError", str(e)); while (t.undo.length > mark) t.undo.pop()(); }
    s.done = true; s.result = bad ? undefined : out; s.error = bad;
    if (bad) { const go = fireIn(tx, r, "error", { bubbles: true, cancelable: true }); if (go && !t.over) abortTx(tx, bad); } else fireIn(tx, r, "success", {});
    pushOn(tx);
  });
};
const endTx = (tx) => { const t = of(tx), b = of(t.db).base; t.over = true; t.active = false; if (t.mode === "versionchange") t.last = [...b.stores.keys()]; b.txs.splice(b.txs.indexOf(tx), 1); };
const commitTx = (tx) => {
  const t = of(tx), b = of(t.db).base; t.ending = true;
  const finish = (kept = true) => { if (!kept && $.far()) { t.ending = false; abortTx(tx, new QuotaExceededError("There is no more room.")); return; } endTx(tx); of(t.db).upgrade = null; fire(tx, "complete"); $.jobs(); t.then?.(true); startTxs(b); tryLine(b); };
  if (t.undo.length || t.mode === "versionchange") { t.held = true; saveBase(b, finish); } else finish();
};
const abortTx = (tx, why) => {
  const t = of(tx), b = of(t.db).base; if (t.over) return;
  while (t.undo.length) t.undo.pop()();
  t.error = why; const list = t.list.splice(0); endTx(tx);
  queueTask(() => {
    for (const r of list) { const s = of(r); s.done = true; s.result = undefined; s.error = badDb("AbortError", "The transaction was called off."); fire(r, "error", { bubbles: true, cancelable: true }); }
    fire(tx, "abort", { bubbles: true }); $.jobs(); t.then?.(false); startTxs(b); tryLine(b);
  });
};
const askTx = (tx, source, op, r = null) => {
  const t = of(tx); if (!r) { r = new IDBRequest(own); }
  Object.assign(of(r), { tx, up: tx, source, op, done: false, result: undefined, error: null }); t.list.push(r); pushOn(tx); return r;
};

// Object stores

const liveStore = (o, write = false) => {
  const s = of(o), t = of(s.tx); if (s.gone) oops("InvalidStateError", "The store has been deleted.");
  if (!t.active || t.over || t.ending) oops("TransactionInactiveError", "The transaction is not active.");
  if (write && t.mode === "readonly") oops("ReadOnlyError", "The transaction can only read.");
  return s;
};
const upgrading = (o) => { const s = of(o); if (of(s.tx).mode !== "versionchange") oops("InvalidStateError", "This can only be done while the version changes."); if (s.gone) oops("InvalidStateError", "It has been deleted."); if (!of(s.tx).active) oops("TransactionInactiveError", "The transaction is not active."); return s; };
const putRow = (o, value, key, given, over) => {
  const s = liveStore(o, true), st = s.st, t = of(s.tx);
  if (st.path !== null && given) oops("DataError", "The key is in the value itself here."); if (st.path === null && !st.auto && !given) oops("DataError", "There is no key.");
  let k = given ? needKey(key) : null;
  t.active = false; let m; try { m = packRow(value); } finally { t.active = true; }
  let v = unpack(m).data;
  if (st.path !== null) { const x = alongPath(v, st.path); if (x !== undefined) k = needKey(x); else if (!st.auto) oops("DataError", "The value has no key where it should be."); else if (!canPlace(v, st.path)) oops("DataError", "There is no place for a key in the value."); }
  return askTx(s.tx, o, () => {
    let key_ = k;
    if (!key_) {
      if (st.next > 2 ** 53) throw badDb("ConstraintError", "There are no more keys."); const was = st.next; key_ = ["n", st.next++]; t.undo.push(() => { st.next = was; });
      if (st.path !== null) { placeKey(v, st.path, key_[1]); m = packRow(v); }
    } else if (st.auto && key_[0] === "n" && key_[1] >= st.next) { const was = st.next; st.next = Math.min(Math.floor(key_[1]), 2 ** 53) + 1; if (key_[1] >= 2 ** 53) st.next = 2 ** 53 + 2; t.undo.push(() => { st.next = was; }); }
    addRow(t, st, key_, v, m, over); v = null; return fromKey(key_);
  });
};
/** The arguments of `getAll` and its like, which may be one with everything in it. */
const listAsk = (q, n) => {
  if (isObj(q) && !(q instanceof IDBKeyRange) && !(q instanceof Date) && !Array.isArray(q) && !(q instanceof ArrayBuffer) && !ArrayBuffer.isView(q)) { const d = q.direction === undefined ? "next" : str(q.direction); if (!WAYS.includes(d)) throw new TypeError(`'${d}' is not a direction`); return { r: rangeOf(q.query), n: countOf(q.count), way: d }; }
  return { r: rangeOf(q), n: countOf(n), way: "next" };
};
const WAYS = ["next", "nextunique", "prev", "prevunique"];
const listRows = (rows, { r, n, way }) => {
  let l = rows.slice(firstIn(rows, r), lastIn(rows, r));
  if (way.endsWith("unique")) l = l.filter((x, i) => i === 0 || cmpKeys(x.key, l[i - 1].key) !== 0);
  if (way.startsWith("prev")) l.reverse(); return n ? l.slice(0, n) : l;
};
const rowOf = (st, key) => { const i = placeOf(st.rows, key); return i < st.rows.length && cmpKeys(st.rows[i].key, key) === 0 ? st.rows[i] : null; };
class IDBRecord { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get key() { return of(this).key; } get primaryKey() { return of(this).primaryKey; } get value() { return of(this).value; } }
/** What stores and indexes have in common; `find` leads from a row to its record. */
const reading = (find) => ({
  get(q) { need(arguments, 1, "get"); const s = liveStore(this), r = rangeOf(q, true); return askTx(s.tx, this, () => { const l = rowsOf(s), i = firstIn(l, r); return i < l.length && beforeUpper(r, l[i].key) ? rowValue(s.st, find(s, l[i])) : undefined; }); },
  getKey(q) { need(arguments, 1, "getKey"); const s = liveStore(this), r = rangeOf(q, true); return askTx(s.tx, this, () => { const l = rowsOf(s), i = firstIn(l, r); return i < l.length && beforeUpper(r, l[i].key) ? fromKey(l[i].to ?? l[i].key) : undefined; }); },
  getAll(q = undefined, n = undefined) { const s = liveStore(this), a = listAsk(q, n); return askTx(s.tx, this, () => listRows(rowsOf(s), a).map((x) => rowValue(s.st, find(s, x)))); },
  getAllKeys(q = undefined, n = undefined) { const s = liveStore(this), a = listAsk(q, n); return askTx(s.tx, this, () => listRows(rowsOf(s), a).map((x) => fromKey(x.to ?? x.key))); },
  getAllRecords(options = undefined) { const s = liveStore(this), a = listAsk(isObj(options) ? options : {}); return askTx(s.tx, this, () => listRows(rowsOf(s), a).map((x) => { const r = new IDBRecord(own); Object.assign(of(r), { key: fromKey(x.key), primaryKey: fromKey(x.to ?? x.key), value: rowValue(s.st, find(s, x)) }); return r; })); },
  count(q = undefined) { const s = liveStore(this), r = rangeOf(q); return askTx(s.tx, this, () => { const l = rowsOf(s); return Math.max(0, lastIn(l, r) - firstIn(l, r)); }); },
  openCursor(q = undefined, way = "next") { return cursorOn(this, q, way, true); },
  openKeyCursor(q = undefined, way = "next") { return cursorOn(this, q, way, false); },
});
const rowsOf = (s) => (s.x ?? s.st).rows;
const rename = (o, name, all, x) => { const s = upgrading(o); name = str(name); if (name === x.name) return; if (all.has(name)) oops("ConstraintError", `There is a '${name}' already.`); const was = x.name, set = (a, b) => { all.delete(a); x.name = b; all.set(b, x); }; set(was, name); s.name = name; of(s.tx).undo.push(() => { set(name, was); if (!s.fresh) s.name = was; }); };
class IDBObjectStore {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get name() { return of(this).name; } set name(v) { const s = of(this); rename(this, v, of(of(s.tx).db).base.stores, s.st); }
  get keyPath() { const s = of(this); return s.path ??= Array.isArray(s.st.path) ? [...s.st.path] : s.st.path; }
  get indexNames() { const s = of(this); return nameList(s.gone ? [] : s.st.indexes.keys()); } get transaction() { return of(this).tx; } get autoIncrement() { return of(this).st.auto; }
  put(v, key = undefined) { need(arguments, 1, "put"); return putRow(this, v, key, key !== undefined, true); }
  add(v, key = undefined) { need(arguments, 1, "add"); return putRow(this, v, key, key !== undefined, false); }
  delete(q) { need(arguments, 1, "delete"); const s = liveStore(this, true), r = rangeOf(q, true); return askTx(s.tx, this, () => { dropRows(of(s.tx), s.st, firstIn(s.st.rows, r), Math.max(firstIn(s.st.rows, r), lastIn(s.st.rows, r))); return undefined; }); }
  clear() { const s = liveStore(this, true); return askTx(s.tx, this, () => { dropRows(of(s.tx), s.st, 0, s.st.rows.length); return undefined; }); }
  index(name) {
    need(arguments, 1, "index"); const s = of(this); name = str(name); if (s.gone || of(s.tx).over) oops("InvalidStateError", "The store can't be used any more.");
    const x = s.st.indexes.get(name); if (!x) oops("NotFoundError", `There is no index '${name}'.`); return indexIn(this, x);
  }
  createIndex(name, path, options = undefined) {
    need(arguments, 2, "createIndex"); const s = upgrading(this), t = of(s.tx); name = str(name); path = Array.isArray(path) ? path.map(str) : str(path); const unique = !!options?.unique, multi = !!options?.multiEntry;
    if (s.st.indexes.has(name)) oops("ConstraintError", `There is an index '${name}' already.`); path = pathFrom(path); if (multi && Array.isArray(path)) oops("InvalidAccessError", "An index with many entries can't go by more than one path.");
    const x = { name, path, unique, multi, rows: [] }; s.st.indexes.set(name, x); t.undo.push(() => s.st.indexes.delete(x.name));
    const o = indexIn(this, x); of(o).fresh = true;
    askTx(s.tx, null, () => {
      if (s.st.indexes.get(x.name) !== x) return; s.st.live.push(x); t.undo.push(() => { s.st.live = s.st.live.filter((y) => y !== x); }); const l = [];
      for (const r of s.st.rows) for (const k of indexKeys(x, rowValue(s.st, r))) l.push({ key: k, to: r.key });
      l.sort((a, b) => cmpKeys(a.key, b.key) || cmpKeys(a.to, b.to));
      if (unique) for (let i = 1; i < l.length; i++) if (cmpKeys(l[i - 1].key, l[i].key) === 0) { queueMicrotask(() => abortTx(s.tx, badDb("ConstraintError", `Two records have the same key in the index '${name}'.`))); return; }
      x.rows = l;
    });
    return o;
  }
  deleteIndex(name) { need(arguments, 1, "deleteIndex"); const s = upgrading(this); name = str(name); const x = s.st.indexes.get(name); if (!x) oops("NotFoundError", `There is no index '${name}'.`); s.st.indexes.delete(name); const o = s.indexes.get(x); if (o) of(o).gone = true; of(s.tx).undo.push(() => { s.st.indexes.set(name, x); if (o) of(o).gone = false; }); askTx(s.tx, null, () => { const was = s.st.live; s.st.live = was.filter((y) => y !== x); of(s.tx).undo.push(() => { s.st.live = was; }); }); }
}
mix(IDBObjectStore, reading((s, r) => r));
const indexIn = (o, x) => { const s = of(o); let i = s.indexes.get(x); if (!i) { i = Object.create(IDBIndex.prototype); const xs = of(i); Object.assign(xs, { store: o, st: s.st, x, name: x.name, tx: s.tx }); let gone = false; Object.defineProperty(xs, "gone", { get: () => gone || s.gone, set: (v) => { gone = v; } }); s.indexes.set(x, i); } return i; };
class IDBIndex {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get name() { return of(this).name; } set name(v) { const s = of(this); rename(this, v, s.st.indexes, s.x); }
  get objectStore() { return of(this).store; } get keyPath() { const s = of(this); return s.path ??= Array.isArray(s.x.path) ? [...s.x.path] : s.x.path; } get multiEntry() { return of(this).x.multi; } get unique() { return of(this).x.unique; }
}
mix(IDBIndex, reading((s, r) => rowOf(s.st, r.to)));

// Cursors

const cursorOn = (o, q, way, full) => {
  const s = liveStore(o); way = str(way); if (!WAYS.includes(way)) throw new TypeError(`'${way}' is not a direction`); const r = rangeOf(q);
  const c = Object.create((full ? IDBCursorWithValue : IDBCursor).prototype), cs = Object.assign(of(c), { source: o, s, r, way, full, at: null, to: null, got: false });
  return cs.request = askTx(s.tx, o, () => step(c, null, null, 1));
};
/** Moves a cursor on, to a key at least if one is named, `n` times over. */
const step = (c, key, to, n) => {
  const s = of(c), l = rowsOf(s.s), back = s.way.startsWith("prev"), once = s.way.endsWith("unique"), by = back ? -1 : 1; let row = null;
  for (; n > 0; n--) {
    let i;
    if (!back) {
      if (s.at) i = s.to && !once ? placeOf(l, s.at, true, s.to) : placeOf(l, s.at, true); else i = firstIn(l, s.r);
      if (key) i = Math.max(i, to ? placeOf(l, key, false, to) : placeOf(l, key));
      row = i < l.length && beforeUpper(s.r, l[i].key) ? l[i] : null;
    } else {
      if (s.at) i = (s.to && !once ? placeOf(l, s.at, false, s.to) : placeOf(l, s.at)) - 1; else i = lastIn(l, s.r) - 1;
      if (key) i = Math.min(i, (to ? placeOf(l, key, true, to) : placeOf(l, key, true)) - 1);
      if (i >= 0 && once) i = placeOf(l, l[i].key);
      row = i >= 0 && pastLower(s.r, l[i].key) ? l[i] : null;
    }
    if (!row) break;
    s.at = row.key; s.to = row.to ?? null;
  }
  if (!row) { s.at = s.to = null; s.key = s.primary = s.value = undefined; return null; }
  s.key = fromKey(row.key); s.primary = row.to ? fromKey(row.to) : fromKey(row.key); s.pk = row.to ?? row.key; if (s.full) s.value = rowValue(s.s.st, row.to ? rowOf(s.s.st, row.to) : row); s.got = true; return c;
};
const liveCursor = (c, write = false) => {
  const s = of(c), t = of(s.s.tx);
  if (!t.active || t.over || t.ending) oops("TransactionInactiveError", "The transaction is not active."); if (write && t.mode === "readonly") oops("ReadOnlyError", "The transaction can only read.");
  if (s.s.gone || s.s.store && of(s.s.store).gone) oops("InvalidStateError", "What the cursor goes over has been deleted.");
  if (!s.got) oops("InvalidStateError", "The cursor is on its way, or at its end."); return s;
};
const goOn = (c, s, key, to, n) => { s.got = false; const r = s.request; askTx(s.s.tx, s.source, () => step(c, key, to, n), r); };
class IDBCursor {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get source() { return of(this).source; } get direction() { return of(this).way; } get key() { return of(this).key; } get primaryKey() { return of(this).primary; } get request() { return of(this).request; }
  advance(n) { need(arguments, 1, "advance"); n = Number(n); if (!(n >= 1 && n <= 0xffffffff)) throw new TypeError("A cursor goes on by one or more"); const s = liveCursor(this); goOn(this, s, null, null, Math.trunc(n)); }
  continue(key = undefined) {
    const s = liveCursor(this); let k = null;
    if (key !== undefined) { k = needKey(key); const c = cmpKeys(k, s.at); if (s.way.startsWith("prev") ? c >= 0 : c <= 0) oops("DataError", "The cursor is past this key."); }
    goOn(this, s, k, null, 1);
  }
  continuePrimaryKey(key, primary) {
    need(arguments, 2, "continuePrimaryKey"); const s = of(this), t = of(s.s.tx); if (!t.active || t.over || t.ending) oops("TransactionInactiveError", "The transaction is not active."); if (s.s.gone) oops("InvalidStateError", "What the cursor goes over has been deleted.");
    if (!s.s.x || s.way.endsWith("unique")) oops("InvalidAccessError", "Only a cursor over all of an index can do this."); liveCursor(this);
    const k = needKey(key), p = needKey(primary), c = cmpKeys(k, s.at) || cmpKeys(p, s.to); if (s.way === "prev" ? c >= 0 : c <= 0) oops("DataError", "The cursor is past this record."); goOn(this, s, k, p, 1);
  }
  update(v) {
    need(arguments, 1, "update"); const s = liveCursor(this, true); if (!s.full) oops("InvalidStateError", "The cursor has only keys."); const st = s.s.st, t = of(s.s.tx), pk = s.pk;
    t.active = false; let m; try { m = packRow(v); } finally { t.active = true; } const value = unpack(m).data;
    if (st.path !== null) { const k = keyFrom(alongPath(value, st.path)); if (!k || cmpKeys(k, pk) !== 0) oops("DataError", "The key of a record can't change."); }
    return askTx(s.s.tx, this, () => { addRow(t, st, pk, value, m, true); return fromKey(pk); });
  }
  delete() { const s = liveCursor(this, true); if (!s.full) oops("InvalidStateError", "The cursor has only keys."); const st = s.s.st, pk = s.pk; return askTx(s.s.tx, this, () => { const i = placeOf(st.rows, pk); if (i < st.rows.length && cmpKeys(st.rows[i].key, pk) === 0) dropRows(of(s.s.tx), st, i, i + 1); return undefined; }); }
}
class IDBCursorWithValue extends IDBCursor { get value() { return of(this).value; } }

// Connections

class IDBDatabase extends EventTarget {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super(); }
  get name() { return of(this).base.name; } get version() { return of(this).version; } get objectStoreNames() { const s = of(this); return nameList(s.shut ? s.names : s.base.stores.keys()); }
  transaction(names, mode = "readonly", options = undefined) {
    need(arguments, 1, "transaction"); const s = of(this), b = s.base; names = isObj(names) && names[Symbol.iterator] ? [...names].map(str) : [str(names)]; mode = str(mode); const how = options?.durability === undefined ? "default" : str(options.durability);
    if (!["readonly", "readwrite", "versionchange"].includes(mode)) throw new TypeError(`'${mode}' is not a mode`); if (!["default", "strict", "relaxed"].includes(how)) throw new TypeError(`'${how}' is not a durability`);
    if (s.upgrade) oops("InvalidStateError", "The version is changing."); if (s.shut) oops("InvalidStateError", "The connection is closed.");
    for (const n of names) if (!b.stores.has(n)) oops("NotFoundError", `There is no store '${n}'.`); if (!names.length) oops("InvalidAccessError", "A transaction needs a store."); if (mode === "versionchange") throw new TypeError("Only a new version brings such a transaction");
    const tx = beginTx(this, names, mode, how); queueTask(() => { const t = of(tx); t.active = false; startTxs(b); if (t.started) pushOn(tx); }); return tx;
  }
  createObjectStore(name, options = undefined) {
    need(arguments, 1, "createObjectStore"); const [tx, t, b] = changing(this); name = str(name); options ??= {}; let path = options.keyPath === undefined || options.keyPath === null ? null : options.keyPath; const auto = !!options.autoIncrement;
    if (path !== null) path = pathFrom(path); if (b.stores.has(name)) oops("ConstraintError", `There is a store '${name}' already.`); if (auto && (path === "" || Array.isArray(path))) oops("InvalidAccessError", "Keys can't be made for this path.");
    const st = { name, path, auto, next: 1, rows: [], indexes: new Map(), live: [] }; b.stores.set(name, st); t.names.add(name); const o = storeIn(tx, st); of(o).fresh = true; t.undo.push(() => { b.stores.delete(st.name); of(o).gone = true; }); return o;
  }
  deleteObjectStore(name) { need(arguments, 1, "deleteObjectStore"); const [tx, t, b] = changing(this); name = str(name); const st = b.stores.get(name); if (!st) oops("NotFoundError", `There is no store '${name}'.`); b.stores.delete(name); const o = t.stores.get(st); if (o) of(o).gone = true; t.undo.push(() => { b.stores.set(name, st); if (o) of(o).gone = false; }); }
  close() { shutBase(this); }
}
handlers(IDBDatabase.prototype, ["abort", "close", "error", "versionchange"]);
const changing = (db) => { const b = of(db).base, tx = of(db).upgrade; if (!tx) oops("InvalidStateError", "This can only be done while the version changes."); if (!of(tx).active) oops("TransactionInactiveError", "The transaction is not active."); return [tx, of(tx), b]; };
const shutBase = (db) => { const s = of(db); if (s.shut) return; s.names = [...s.base.stores.keys()]; s.shut = true; tryLine(s.base); };
/** A closed connection is gone once its transactions are over. */
const sweepConns = (b) => { for (const c of b.conns) if (of(c).shut && !b.txs.some((x) => of(x).db === c)) b.conns.delete(c); };
/** Goes on with who waits to open or delete a database, one after the other. */
const tryLine = (b) => { sweepConns(b); b.poke?.(); if (b.busy || !b.line.length) return; b.busy = true; const f = b.line.shift(); queueTask(() => f(() => { b.busy = false; tryLine(b); })); };
const answerOpen = (r, result, error) => { const s = of(r); s.done = true; s.result = result; s.error = error; };
/** Has the other connections make way, and says so when they don't. */
const makeWay = (b, r, was, next, then) => {
  const others = [...b.conns]; for (const c of others) if (!of(c).shut) queueTask(() => { if (!of(c).shut) fire(c, "versionchange", { oldVersion: was, newVersion: next }, IDBVersionChangeEvent); });
  queueTask(() => { sweepConns(b); if (b.conns.size) fire(r, "blocked", { oldVersion: was, newVersion: next }, IDBVersionChangeEvent); b.poke = () => { if (b.conns.size) return; b.poke = null; queueTask(then); }; b.poke(); });
};
const openBase = (r, b, version, next) => loadBase(b, () => {
  const want = version ?? (b.version || 1); if (want < b.version) { answerOpen(r, undefined, badDb("VersionError", `The database has version ${b.version} already.`)); fire(r, "error", { bubbles: true, cancelable: true }); next(); return; }
  const db = Object.create(IDBDatabase.prototype); Object.assign(of(db), { base: b, version: want, shut: false });
  const ready = () => { answerOpen(r, db, null); fire(r, "success"); };
  if (want === b.version) { b.conns.add(db); ready(); next(); return; }
  makeWay(b, r, b.version, want, () => {
    const was = b.version; b.conns.add(db); b.version = want; const tx = beginTx(db, [...b.stores.keys()], "versionchange"), t = of(tx), s = of(r); t.active = false; t.started = true; t.held = true;
    t.undo.push(() => { b.version = was; of(db).version = was; });
    of(db).upgrade = tx;
    t.then = (fine) => {
      of(db).upgrade = null;
      s.tx = null; s.up = null; sweepConns(b);
      if (fine && !of(db).shut) { queueTask(() => { ready(); next(); }); return; }
      if (!fine) { b.conns.delete(db); of(db).names ??= [...b.stores.keys()]; of(db).shut = true; }
      queueTask(() => { answerOpen(r, undefined, badDb("AbortError", "The database was not opened.")); fire(r, "error", { bubbles: true, cancelable: true }); next(); });
    };
    s.tx = tx; answerOpen(r, db, null); fireIn(tx, r, "upgradeneeded", { oldVersion: was, newVersion: want }, IDBVersionChangeEvent); t.held = false; pushOn(tx);
  });
});
const dropBase = (r, b, next) => loadBase(b, () => {
  const was = b.version, done = () => { b.version = 0; b.stores = new Map(); const end = () => { answerOpen(r, undefined, null); fire(r, "success", { oldVersion: was, newVersion: null }, IDBVersionChangeEvent); next(); }; if (was) { b.noted = 0; shelf("DELETE", b.name, "", end); noteBase(b); } else end(); };
  if (!was) done(); else makeWay(b, r, was, null, done);
});
class IDBFactory {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  open(name, version = undefined) {
    need(arguments, 1, "open"); name = str(name); if (version !== undefined) { version = Math.trunc(Number(version)); if (!(version >= 1 && version <= Number.MAX_SAFE_INTEGER)) throw new TypeError("This is not a version"); }
    mayKeep(); const r = new IDBOpenDBRequest(own), b = baseOfName(name); b.line.push((next) => openBase(r, b, version, next)); tryLine(b); return r;
  }
  deleteDatabase(name) { need(arguments, 1, "deleteDatabase"); name = str(name); mayKeep(); const r = new IDBOpenDBRequest(own), b = baseOfName(name); b.line.push((next) => dropBase(r, b, next)); tryLine(b); return r; }
  databases() { try { mayKeep(); } catch (e) { return Promise.reject(e); } return new Promise((ok) => queueTask(() => listBases((l) => { const all = new Map(Object.entries(l).map(([k, v]) => [JSON.parse(k), v])); for (const b of bases.values()) { const v = b.txs.length && of(b.txs[0]).mode === "versionchange" ? all.get(b.name) ?? 0 : b.version; if (v) all.set(b.name, v); else if (b.noted !== undefined) all.delete(b.name); } ok([...all].map(([name, version]) => ({ name, version }))); }))); }
  cmp(a, b) { need(arguments, 2, "cmp"); return cmpKeys(needKey(a), needKey(b)); }
}
const mayKeep = () => { if (window.origin === "null") oops("SecurityError", "A page without an origin has nowhere to keep a database."); };
const indexedDB = Object.create(IDBFactory.prototype);
expose(IDBFactory, IDBDatabase, IDBTransaction, IDBObjectStore, IDBIndex, IDBCursor, IDBCursorWithValue, IDBKeyRange, IDBRecord, IDBRequest, IDBOpenDBRequest, IDBVersionChangeEvent, DOMStringList);
for (const k of ["continue", "delete"]) if (!IDBCursor.prototype[k].name) Object.defineProperty(IDBCursor.prototype[k], "name", { value: k });
