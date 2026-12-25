// Streams, step by step as https://streams.spec.whatwg.org has them

const thenOf = Promise.prototype.then, apply_ = Reflect.apply, moveBytes = ArrayBuffer.prototype.transfer;
/** Acts on a promise, whatever the page did to promises. */
const when = (p, ok, no) => apply_(thenOf, p, [ok, no]);
const quiet = (p) => { when(p, undefined, () => { }); return p; };
const fine = (v) => new Promise((ok) => ok(v));
const bad = (e) => new Promise((_, no) => no(e));
/** A promise to settle later. */
const later = () => { const d = { open: true }; d.p = new Promise((ok, no) => { d.ok = (v) => { d.open = false; ok(v); }; d.no = (e) => { d.open = false; no(e); }; }); return d; };
const later_ = (ok, v) => { const d = later(); if (ok) d.ok(v); else { d.no(v); quiet(d.p); } return d; };
/** What the browser remembers about a stream object, provided it is one. */
const as = (o, kind) => { const s = isObj(o) ? own.get(o) : undefined; if (!s || s.kind !== kind) throw new TypeError("Illegal invocation"); return s; };
const promised = (f) => { try { return f(); } catch (e) { return bad(e); } };
const dict = (v) => { if (v === undefined || v === null) return {}; if (!isObj(v)) throw new TypeError("The options must be an object"); return v; };
const method_ = (d, name) => { const f = d[name]; if (f !== undefined && typeof f !== "function") throw new TypeError(`'${name}' must be a function`); return f; };
const strategyOf = (v) => { const d = dict(v), h = d.highWaterMark, high = h === undefined ? undefined : +h; return { high, size: method_(d, "size") }; };
const highOf = (s, usual) => { if (s.high === undefined) return usual; if (!(s.high >= 0)) throw new RangeError("The high water mark must not be negative"); return s.high; };
/** Calls a method of the page's own, for a promise. */
const calls = (f, self, ...args) => f ? () => promised(() => fine(apply_(f, self, args))) : () => fine();
const calls1 = (f, self, ...args) => f ? (v) => promised(() => fine(apply_(f, self, [v, ...args]))) : () => fine();

// Queues of chunks with sizes

const putSized = (q, value, size) => { size = +size; if (!(size >= 0) || size === Infinity) throw new RangeError("The size of a chunk must be a finite number"); q.items.push({ value, size }); q.total += size; };
const takeSized = (q) => { const x = q.items.shift(); q.total -= x.size; if (q.total < 0) q.total = 0; return x.value; };
const dropAll = (q) => { q.items = []; q.total = 0; };

// Readable streams

const newReadable = (self) => { const s = { kind: "readable", self, state: "readable", reader: null, error: undefined, disturbed: false, control: null }; own.set(self, s); return s; };
const rsClose = (rs) => { rs.state = "closed"; const r = rs.reader; if (!r) return; r.closed.ok(); if (!r.byob) for (const q of r.requests.splice(0)) q.close(); };
const failAll = (r, e) => { for (const q of (r.byob ? r.into : r.requests).splice(0)) q.error(e); };
const rsError = (rs, e) => { rs.state = "errored"; rs.error = e; const r = rs.reader; if (!r) return; r.closed.no(e); quiet(r.closed.p); failAll(r, e); };
const rsCancel = (rs, why) => {
  rs.disturbed = true;
  if (rs.state === "closed") return fine();
  if (rs.state === "errored") return bad(rs.error);
  rsClose(rs);
  if (rs.reader?.byob) for (const q of rs.reader.into.splice(0)) q.close(undefined);
  return when(rs.control.drop(why), () => undefined);
};
const waits = (rs) => rs.reader && !rs.reader.byob ? rs.reader.requests.length : 0;
const waitsInto = (rs) => rs.reader?.byob ? rs.reader.into.length : 0;
const answer = (list, v, done) => { const q = list.shift(); if (done) q.close(v); else q.chunk(v); };
const newReader = (rs, self, byob) => {
  if (rs.reader) throw new TypeError("The stream is locked");
  const r = { kind: byob ? "byob" : "reader", self, byob, stream: rs, requests: [], into: [], closed: rs.state === "readable" ? later() : later_(rs.state === "closed", rs.error) };
  rs.reader = r; own.set(self, r);
  return r;
};
const readerOf = (rs) => newReader(rs, Object.create(ReadableStreamDefaultReader.prototype), false);
const byobReaderOf = (rs) => { if (!rs.control.bytes) throw new TypeError("This stream has no use for buffers"); return newReader(rs, Object.create(ReadableStreamBYOBReader.prototype), true); };
const releaseReader = (r) => {
  const rs = r.stream, e = new TypeError("The reader was released");
  if (rs.state === "readable") r.closed.no(e); else r.closed = later_(false, e);
  quiet(r.closed.p);
  rs.control.release(); rs.reader = null; r.stream = null;
  failAll(r, e);
};
const readOne = (r, q) => { const rs = r.stream; rs.disturbed = true; if (rs.state === "closed") q.close(); else if (rs.state === "errored") q.error(rs.error); else rs.control.pull_(q); };
const readInto = (r, view, min, q) => { const rs = r.stream; rs.disturbed = true; if (rs.state === "errored") q.error(rs.error); else bcPullInto(rs.control, view, min, q); };
const asResult = (d) => ({ chunk: (value) => d.ok({ value, done: false }), close: (value) => d.ok({ value, done: true }), error: (e) => d.no(e) });

/** Asks the page for more where there is room, one call at a time. */
const pullMore = (c, should, fail) => {
  if (!should(c)) return;
  if (c.pulling) { c.again = true; return; }
  c.pulling = true;
  when(c.pull(), () => { c.pulling = false; if (c.again) { c.again = false; pullMore(c, should, fail); } }, (e) => fail(c, e));
};
const begin = (c, start, ok, no) => { const v = start(); when(fine(v), () => { c.started = true; ok(); }, no); };

const dcCan = (c) => !c.ending && c.stream.state === "readable";
const roomOf = (c) => c.stream.state === "errored" ? null : c.stream.state === "closed" ? 0 : c.high - c.total;
const dcShould = (c) => dcCan(c) && !!c.started && (waits(c.stream) > 0 || roomOf(c) > 0);
const forget = (c) => { c.pull = c.cancel = c.size = undefined; };
const dcPull = (c) => pullMore(c, dcShould, dcError);
const dcError = (c, e) => { if (c.stream.state !== "readable") return; dropAll(c); forget(c); rsError(c.stream, e); };
const dcClose = (c) => { if (!dcCan(c)) return; c.ending = true; if (!c.items.length) { forget(c); rsClose(c.stream); } };
const dcEnqueue = (c, v) => {
  if (!dcCan(c)) return;
  if (waits(c.stream)) answer(c.stream.reader.requests, v, false);
  else try { const f = c.size; putSized(c, v, f ? f(v) : 1); } catch (e) { dcError(c, e); throw e; }
  dcPull(c);
};
const setReadable = (rs, self, start, pull, cancel, high, size) => {
  const c = { kind: "control", self, stream: rs, items: [], total: 0, pull, cancel, high, size };
  c.drop = (why) => { dropAll(c); const p = c.cancel(why); forget(c); return p; };
  c.pull_ = (q) => { if (c.items.length) { const v = takeSized(c); if (c.ending && !c.items.length) { forget(c); rsClose(rs); } else dcPull(c); q.chunk(v); } else { rs.reader.requests.push(q); dcPull(c); } };
  c.release = () => { };
  own.set(self, c); rs.control = c;
  begin(c, () => start(self), () => dcPull(c), (e) => dcError(c, e));
  return c;
};
/** A stream of the browser's own. */
const makeReadable = (start, pull, cancel, high = 1, size = undefined) => { const rs = newReadable(Object.create(ReadableStream.prototype)); setReadable(rs, Object.create(ReadableStreamDefaultController.prototype), start, pull, cancel, high, size); return rs; };
const makeByteReadable = (start, pull, cancel, high = 0) => { const rs = newReadable(Object.create(ReadableStream.prototype)); setBytes(rs, Object.create(ReadableByteStreamController.prototype), start, pull, cancel, high); return rs; };

// Readable streams of bytes

const bcShould = (c) => dcCan(c) && !!c.started && (waits(c.stream) > 0 || waitsInto(c.stream) > 0 || roomOf(c) > 0);
const bcPull = (c) => pullMore(c, bcShould, bcError);
const bcVoid = (c) => { const q = c.request; if (q) { q.control = undefined; q.view = null; c.request = null; } };
const bcError = (c, e) => { if (c.stream.state !== "readable") return; bcVoid(c); c.pending = []; dropAll(c); forget(c); rsError(c.stream, e); };
const bcClose = (c) => {
  if (!dcCan(c)) return;
  if (c.total > 0) { c.ending = true; return; }
  if (c.pending.length && c.pending[0].filled % c.pending[0].unit) { const e = new TypeError("The last piece is not whole"); bcError(c, e); throw e; }
  forget(c); rsClose(c.stream);
};
const bcView = (d) => new d.make(apply_(moveBytes, d.buffer, []), d.from, d.filled / d.unit);
const bcCommit = (c, d) => { const rs = c.stream; answer(d.by === "default" ? rs.reader.requests : rs.reader.into, bcView(d), rs.state === "closed"); };
const bcPut = (c, buffer, from, size) => { c.items.push({ buffer, from, size }); c.total += size; };
const bcPutCopy = (c, buffer, from, size) => { let b; try { b = buffer.slice(from, from + size); } catch (e) { bcError(c, e); throw e; } bcPut(c, b, 0, size); };
const bcPutLoose = (c, d) => { if (d.filled) bcPutCopy(c, d.buffer, d.from, d.filled); c.pending.shift(); };
/** Fills a page's buffer from the queue; answers whether it holds enough. */
const bcFill = (c, d) => {
  let left = Math.min(c.total, d.size - d.filled), ready = false;
  const most = d.filled + left, even = most - most % d.unit;
  if (most >= d.min && even >= d.min) { left = even - d.filled; ready = true; }
  while (left > 0) {
    const x = c.items[0], n = Math.min(left, x.size);
    new Uint8Array(d.buffer, d.from + d.filled, n).set(new Uint8Array(x.buffer, x.from, n));
    if (n === x.size) c.items.shift(); else { x.from += n; x.size -= n; }
    c.total -= n; d.filled += n; left -= n;
  }
  return ready;
};
const bcDrained = (c) => { if (c.total === 0 && c.ending) { forget(c); rsClose(c.stream); } else bcPull(c); };
const bcFillAll = (c) => { const out = []; while (c.pending.length && c.total > 0) if (bcFill(c, c.pending[0])) out.push(c.pending.shift()); return out; };
const bcGive = (c, q) => { const x = c.items.shift(); c.total -= x.size; bcDrained(c); q.chunk(new Uint8Array(x.buffer, x.from, x.size)); };
const bcEnqueue = (c, v) => {
  if (!dcCan(c)) return;
  const rs = c.stream, from = v.byteOffset, size = v.byteLength;
  if (v.buffer.detached) throw new TypeError("The buffer is gone");
  const b = apply_(moveBytes, v.buffer, []);
  if (c.pending.length) {
    const d = c.pending[0];
    if (d.buffer.detached) throw new TypeError("The buffer is gone");
    bcVoid(c); d.buffer = apply_(moveBytes, d.buffer, []);
    if (d.by === "none") bcPutLoose(c, d);
  }
  if (rs.reader && !rs.reader.byob) {
    while (waits(rs) && c.total > 0) bcGive(c, rs.reader.requests.shift());
    if (!waits(rs)) bcPut(c, b, from, size); else { if (c.pending.length) c.pending.shift(); answer(rs.reader.requests, new Uint8Array(b, from, size), false); }
  } else {
    bcPut(c, b, from, size);
    if (rs.reader) for (const d of bcFillAll(c)) bcCommit(c, d);
  }
  bcPull(c);
};
const bcPullInto = (c, view, min, q) => {
  const rs = c.stream, unit = view.BYTES_PER_ELEMENT ?? 1, make = unit && view instanceof DataView ? DataView : Object.getPrototypeOf(view.constructor) === TypedArray_ ? view.constructor : kinds_[TypedArrayName(view)];
  const from = view.byteOffset, size = view.byteLength;
  let buffer; try { buffer = apply_(moveBytes, view.buffer, []); } catch (e) { q.error(e); return; }
  const d = { buffer, whole: buffer.byteLength, from, size, filled: 0, min: min * unit, unit, make, by: "byob" };
  if (c.pending.length) { c.pending.push(d); rs.reader.into.push(q); return; }
  if (rs.state === "closed") { q.close(new make(d.buffer, d.from, 0)); return; }
  if (c.total > 0) {
    if (bcFill(c, d)) { const v = bcView(d); bcDrained(c); q.chunk(v); return; }
    if (c.ending) { const e = new TypeError("The last piece is not whole"); bcError(c, e); q.error(e); return; }
  }
  c.pending.push(d); rs.reader.into.push(q); bcPull(c);
};
const bcRespond_ = (c, n) => {
  const d = c.pending[0], rs = c.stream;
  bcVoid(c);
  if (rs.state === "closed") {
    if (d.by === "none") c.pending.shift();
    const out = []; for (let i = waitsInto(rs); i > 0; i--) out.push(c.pending.shift());
    for (const x of out) bcCommit(c, x);
  } else {
    d.filled += n;
    if (d.by === "none") { bcPutLoose(c, d); for (const x of bcFillAll(c)) bcCommit(c, x); } else if (d.filled >= d.min) {
      c.pending.shift();
      const rest = d.filled % d.unit;
      if (rest) bcPutCopy(c, d.buffer, d.from + d.filled - rest, rest);
      d.filled -= rest;
      const out = bcFillAll(c);
      bcCommit(c, d); for (const x of out) bcCommit(c, x);
    }
  }
  bcPull(c);
};
const checkSize = (c, n) => { if (c.stream.state === "closed") { if (n !== 0) throw new TypeError("The stream is closed"); } else if (n === 0) throw new TypeError("There is nothing to respond with"); };
const bcRespond = (c, n) => { const d = c.pending[0]; checkSize(c, n); if (d.filled + n > d.size) throw new RangeError("More than there is room for"); d.buffer = apply_(moveBytes, d.buffer, []); bcRespond_(c, n); };
const bcRespondView = (c, v) => {
  const d = c.pending[0], n = v.byteLength;
  checkSize(c, n);
  if (d.from + d.filled !== v.byteOffset || d.whole !== v.buffer.byteLength || d.filled + n > d.size) throw new RangeError("This is not the buffer to fill");
  d.buffer = apply_(moveBytes, v.buffer, []);
  bcRespond_(c, n);
};
const bcRequest = (c) => {
  if (!c.request && c.pending.length) {
    const d = c.pending[0], self = Object.create(ReadableStreamBYOBRequest.prototype);
    c.request = { kind: "request", self, control: c, view: new Uint8Array(d.buffer, d.from + d.filled, d.size - d.filled) };
    own.set(self, c.request);
  }
  return c.request;
};
const setBytes = (rs, self, start, pull, cancel, high, auto = undefined) => {
  const c = { kind: "bytes", bytes: true, self, stream: rs, items: [], total: 0, pending: [], request: null, pull, cancel, high };
  c.drop = (why) => { bcVoid(c); c.pending = []; dropAll(c); const p = c.cancel(why); forget(c); return p; };
  c.pull_ = (q) => {
    if (c.total > 0) { bcGive(c, q); return; }
    if (auto !== undefined) {
      let buffer; try { buffer = new ArrayBuffer(auto); } catch (e) { q.error(e); return; }
      c.pending.push({ buffer, whole: auto, from: 0, size: auto, filled: 0, min: 1, unit: 1, make: Uint8Array, by: "default" });
    }
    rs.reader.requests.push(q); bcPull(c);
  };
  c.release = () => { if (c.pending.length) { c.pending[0].by = "none"; c.pending = [c.pending[0]]; } };
  own.set(self, c); rs.control = c;
  begin(c, () => start(self), () => bcPull(c), (e) => bcError(c, e));
  return c;
};
const TypedArray_ = Object.getPrototypeOf(Uint8Array), nameOf_ = Object.getOwnPropertyDescriptor(TypedArray_.prototype, Symbol.toStringTag).get;
const TypedArrayName = (v) => apply_(nameOf_, v, []);
const kinds_ = Object.assign(Object.create(null), { Int8Array, Uint8Array, Uint8ClampedArray, Int16Array, Uint16Array, Int32Array, Uint32Array, Float32Array, Float64Array, BigInt64Array, BigUint64Array });
const bufferView = (v) => { if (!ArrayBuffer.isView(v)) throw new TypeError("This is not a view on a buffer"); return v; };

/** Reads one stream twice. */
const teeOf = (rs, copy = undefined) => {
  if (rs.control.bytes) return teeBytes(rs);
  const reader = readerOf(rs), done = later(), off = [false, false], why = [], made = [];
  let reading = false, again = false;
  const both = (f) => { for (const i of [0, 1]) if (!off[i]) f(made[i].control, i); };
  const pull = () => {
    if (reading) { again = true; return fine(); }
    reading = true;
    readOne(reader, {
      chunk: (v) => queueMicrotask(() => { again = false; let w = v; if (copy && !off[1]) { try { w = copy(v); } catch (e) { both((c) => dcError(c, e)); done.ok(rsCancel(rs, e)); return; } } both((c, i) => dcEnqueue(c, i ? w : v)); reading = false; if (again) pull(); }),
      close: () => { reading = false; both((c) => dcClose(c)); if (!off[0] || !off[1]) done.ok(); },
      error: () => { reading = false; },
    });
    return fine();
  };
  for (const i of [0, 1]) made.push(makeReadable(() => { }, pull, (r) => { off[i] = true; why[i] = r; if (off[1 - i]) done.ok(rsCancel(rs, [why[0], why[1]])); return done.p; }));
  when(reader.closed.p, undefined, (e) => { for (const m of made) dcError(m.control, e); if (!off[0] || !off[1]) done.ok(); });
  return made;
};
const teeBytes = (rs) => {
  let reader = readerOf(rs), reading = false; const done = later(), off = [false, false], again = [false, false], why = [], made = [];
  const watch = (r) => when(r.closed.p, undefined, (e) => { if (r !== reader) return; for (const m of made) bcError(m.control, e); if (!off[0] || !off[1]) done.ok(); });
  const next = () => { reading = false; if (again[0]) pull(0); else if (again[1]) pull(1); };
  const copy = (v) => { try { return new Uint8Array(v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength)); } catch (e) { for (const m of made) bcError(m.control, e); done.ok(rsCancel(rs, e)); return null; } };
  const plain = () => {
    if (reader.byob) { releaseReader(reader); reader = readerOf(rs); watch(reader); }
    readOne(reader, {
      chunk: (v) => queueMicrotask(() => { again[0] = again[1] = false; let w = v; if (!off[0] && !off[1] && !(w = copy(v))) return; if (!off[0]) bcEnqueue(made[0].control, v); if (!off[1]) bcEnqueue(made[1].control, w); next(); }),
      close: () => { reading = false; for (const i of [0, 1]) if (!off[i]) bcClose(made[i].control); for (const m of made) if (m.control.pending.length) bcRespond(m.control, 0); if (!off[0] || !off[1]) done.ok(); },
      error: () => { reading = false; },
    });
  };
  const into = (view, i) => {
    if (!reader.byob) { releaseReader(reader); reader = byobReaderOf(rs); watch(reader); }
    const mine = made[i].control, other = made[1 - i].control;
    readInto(reader, view, 1, {
      chunk: (v) => queueMicrotask(() => { again[0] = again[1] = false; if (!off[1 - i]) { const w = copy(v); if (!w) return; if (!off[i]) bcRespondView(mine, v); bcEnqueue(other, w); } else if (!off[i]) bcRespondView(mine, v); next(); }),
      close: (v) => { reading = false; if (!off[i]) bcClose(mine); if (!off[1 - i]) bcClose(other); if (v !== undefined) { if (!off[i]) bcRespondView(mine, v); if (!off[1 - i] && other.pending.length) bcRespond(other, 0); } if (!off[0] || !off[1]) done.ok(); },
      error: () => { reading = false; },
    });
  };
  const pull = (i) => { if (reading) { again[i] = true; return fine(); } reading = true; const q = bcRequest(made[i].control); if (q) into(q.view, i); else plain(); return fine(); };
  for (const i of [0, 1]) made.push(makeByteReadable(() => { }, () => pull(i), (r) => { off[i] = true; why[i] = r; if (off[1 - i]) done.ok(rsCancel(rs, [why[0], why[1]])); return done.p; }));
  watch(reader);
  return made;
};

const pipe = (rs, ws, { keepOpen, keepAlive, keepSource, signal }) => {
  const reader = readerOf(rs), writer = writerOf(ws), out = later();
  let ending = false, last = fine(), stop;
  rs.disturbed = true;
  const settled = () => { const p = last; return when(p, () => p !== last ? settled() : undefined); };
  const finish = (failed, e) => { releaseWriter(writer); releaseReader(reader); if (signal) signal.removeEventListener("abort", stop); if (failed) out.no(e); else out.ok(); };
  const shut = (act, failed, e) => {
    if (ending) return;
    ending = true;
    const go = () => { if (act) when(act(), () => finish(failed, e), (x) => finish(true, x)); else finish(failed, e); };
    if (ws.state === "writable" && !closingOf(ws)) when(settled(), go); else go();
  };
  if (signal) {
    stop = () => {
      const e = signal.reason, acts = [];
      if (!keepAlive) acts.push(() => ws.state === "writable" ? wsAbort(ws, e) : fine());
      if (!keepSource) acts.push(() => rs.state === "readable" ? rsCancel(rs, e) : fine());
      shut(() => { const d = later(); let n = acts.length; if (!n) d.ok(); for (const a of acts) when(a(), () => { if (!--n) d.ok(); }, d.no); return d.p; }, true, e);
    };
    if (signal.aborted) { stop(); return out.p; }
    signal.addEventListener("abort", stop);
  }
  const onError = (s, p, f) => { if (s.state === "errored") f(s.error); else when(p, undefined, f); };
  onError(rs, reader.closed.p, (e) => shut(keepAlive ? null : () => wsAbort(ws, e), true, e));
  onError(ws, writer.closed.p, (e) => shut(keepSource ? null : () => rsCancel(rs, e), true, e));
  const ended = () => shut(keepOpen ? null : () => closingOf(ws) || ws.state === "closed" ? fine() : ws.state === "errored" ? bad(ws.error) : wsClose(ws));
  if (rs.state === "closed") ended(); else when(reader.closed.p, ended, () => { });
  if (closingOf(ws) || ws.state === "closed") { const e = new TypeError("The destination is closed"); shut(keepSource ? null : () => rsCancel(rs, e), true, e); }
  const step = () => {
    if (ending) return;
    when(writer.ready.p, () => { if (!ending) readOne(reader, { chunk: (v) => { last = when(writeOne(writer, v), undefined, () => { }); queueMicrotask(step); }, close() { }, error() { } }); }, () => { });
  };
  step();
  return out.p;
};
const pipeOptions = (o) => { const d = dict(o), keepAlive = !!d.preventAbort, keepSource = !!d.preventCancel, keepOpen = !!d.preventClose, signal = d.signal; if (signal !== undefined && !(signal instanceof AbortSignal)) throw new TypeError("The signal must be an AbortSignal"); return { keepAlive, keepSource, keepOpen, signal }; };

const fromList = (list) => {
  if (!isObj(list)) throw new TypeError("This can't be walked through");
  let f = list[Symbol.asyncIterator], plain = false;
  if (f === undefined || f === null) { f = list[Symbol.iterator]; plain = true; }
  if (typeof f !== "function") throw new TypeError("This can't be walked through");
  const it = apply_(f, list, []);
  if (!isObj(it)) throw new TypeError("The iterator is not an object");
  const next = it.next;
  const rs = makeReadable(() => { }, () => {
    let r; try { r = apply_(next, it, []); } catch (e) { return bad(e); }
    return when(plain ? fine(plainStep(r)) : fine(r), (x) => { if (!isObj(x)) throw new TypeError("The iterator's answer is not an object"); if (x.done) dcClose(rs.control); else dcEnqueue(rs.control, x.value); });
  }, (why) => {
    let r; try { const g = it.return; if (g === undefined || g === null) return fine(); r = apply_(g, it, [why]); } catch (e) { return bad(e); }
    return when(fine(r), (x) => { if (!isObj(x)) throw new TypeError("The iterator's answer is not an object"); });
  }, 0);
  return rs;
};
const plainStep = (r) => { if (!isObj(r)) throw new TypeError("The iterator's answer is not an object"); const done = !!r.done, v = r.value; return when(fine(v), (value) => ({ value, done })); };

class ReadableStream {
  constructor(source = undefined, strategy = undefined) {
    if (source !== undefined && !isObj(source)) throw new TypeError("The source must be an object");
    const how = strategyOf(strategy), d = source ?? {};
    let auto = d.autoAllocateChunkSize; if (auto !== undefined) { auto = Math.trunc(+auto); if (!(auto >= 0 && auto <= Number.MAX_SAFE_INTEGER)) throw new TypeError("The chunk size is out of range"); }
    const cancel = method_(d, "cancel"), pull = method_(d, "pull"), start = method_(d, "start"); let type = d.type;
    if (type !== undefined && (type = str(type)) !== "bytes") throw new TypeError(`'${type}' is not a type of stream`);
    const rs = newReadable(this), run = (c) => start ? apply_(start, source, [c]) : undefined;
    if (type) {
      if (how.size !== undefined) throw new RangeError("A stream of bytes measures by itself");
      const high = highOf(how, 0); if (auto === 0) throw new TypeError("The chunk size must not be 0");
      const c = Object.create(ReadableByteStreamController.prototype);
      setBytes(rs, c, run, calls(pull, source, c), calls1(cancel, source), high, auto);
    } else {
      const c = Object.create(ReadableStreamDefaultController.prototype);
      setReadable(rs, c, run, calls(pull, source, c), calls1(cancel, source), highOf(how, 1), how.size);
    }
  }
  get locked() { return !!as(this, "readable").reader; }
  cancel(reason = undefined) { return promised(() => { const s = as(this, "readable"); return s.reader ? bad(new TypeError("The stream is locked")) : rsCancel(s, reason); }); }
  getReader(options = undefined) { const s = as(this, "readable"), m = dict(options).mode; if (m === undefined) return readerOf(s).self; if (str(m) !== "byob") throw new TypeError(`'${m}' is not a way to read`); return byobReaderOf(s).self; }
  pipeThrough(transform, options = undefined) {
    const s = as(this, "readable"); need(arguments, 1, "pipeThrough");
    const d = dict(transform), r = d.readable; if (!(isObj(r) && own.get(r)?.kind === "readable")) throw new TypeError("'readable' must be a ReadableStream");
    const w = d.writable; if (!(isObj(w) && own.get(w)?.kind === "writable")) throw new TypeError("'writable' must be a WritableStream");
    const o = pipeOptions(options);
    if (s.reader || own.get(w).writer) throw new TypeError("The stream is locked");
    quiet(pipe(s, own.get(w), o));
    return r;
  }
  pipeTo(destination, options = undefined) { return promised(() => { const s = as(this, "readable"); need(arguments, 1, "pipeTo"); const w = as(destination, "writable"), o = pipeOptions(options); if (s.reader || w.writer) throw new TypeError("The stream is locked"); return pipe(s, w, o); }); }
  tee() { return teeOf(as(this, "readable")).map((s) => s.self); }
  values(options = undefined) { const s = as(this, "readable"), keep = !!dict(options).preventCancel, it = Object.create(streamWalk); own.set(it, { kind: "walk", reader: readerOf(s), keep, ongoing: null, over: false }); return it; }
  static from(asyncIterable) { need(arguments, 1, "from"); return fromList(asyncIterable).self; }
}
$.hide(ReadableStream.prototype, Symbol.asyncIterator, ReadableStream.prototype.values, 5);
const streamWalk = Object.create(Object.getPrototypeOf(Object.getPrototypeOf(async function* () { }.prototype)));
{
  const chain = (s, f) => s.ongoing = s.ongoing ? when(s.ongoing, f, f) : f();
  const steps = {
    next() {
      return promised(() => { const s = as(this, "walk"); return chain(s, () => {
        if (s.over) return fine({ value: undefined, done: true });
        const d = later();
        readOne(s.reader, { chunk: (value) => { s.ongoing = null; d.ok({ value, done: false }); }, close: () => { s.ongoing = null; s.over = true; releaseReader(s.reader); d.ok({ value: undefined, done: true }); }, error: (e) => { s.ongoing = null; s.over = true; releaseReader(s.reader); d.no(e); } });
        return d.p;
      }); });
    },
    return(value) {
      return promised(() => { const s = as(this, "walk"); return when(chain(s, () => {
        if (s.over) return fine(); s.over = true;
        if (!s.keep) { const p = rsCancel(s.reader.stream, value); releaseReader(s.reader); return p; }
        releaseReader(s.reader); return fine();
      }), () => ({ value, done: true })); });
    },
  };
  for (const k in steps) Object.defineProperty(streamWalk, k, { value: steps[k], enumerable: true, configurable: true, writable: true });
  Object.defineProperty(streamWalk, Symbol.toStringTag, { value: "ReadableStream AsyncIterator", configurable: true });
}
const noMaking = () => { throw new TypeError("Illegal constructor"); };
const gone = () => new TypeError("The reader was released");
class ReadableStreamDefaultReader {
  constructor(stream) { newReader(as(stream, "readable"), this, false); }
  get closed() { return promised(() => as(this, "reader").closed.p); }
  cancel(reason = undefined) { return promised(() => { const r = as(this, "reader"); return r.stream ? rsCancel(r.stream, reason) : bad(gone()); }); }
  read() { return promised(() => { const r = as(this, "reader"); if (!r.stream) return bad(gone()); const d = later(); readOne(r, asResult(d)); return d.p; }); }
  releaseLock() { const r = as(this, "reader"); if (r.stream) releaseReader(r); }
}
class ReadableStreamBYOBReader {
  constructor(stream) { const s = as(stream, "readable"); if (s.reader) throw new TypeError("The stream is locked"); if (!s.control.bytes) throw new TypeError("This stream has no use for buffers"); newReader(s, this, true); }
  get closed() { return promised(() => as(this, "byob").closed.p); }
  cancel(reason = undefined) { return promised(() => { const r = as(this, "byob"); return r.stream ? rsCancel(r.stream, reason) : bad(gone()); }); }
  read(view, options = undefined) {
    return promised(() => {
      const r = as(this, "byob"); need(arguments, 1, "read"); bufferView(view); let min = dict(options).min ?? 1; min = Math.trunc(+min); if (!(min >= 0 && min <= Number.MAX_SAFE_INTEGER)) throw new TypeError("'min' is out of range");
      if (!view.byteLength || !view.buffer.byteLength || view.buffer.detached) throw new TypeError("There is no room in the buffer");
      if (min === 0) throw new TypeError("'min' must not be 0");
      if (min > (view instanceof DataView ? view.byteLength : view.length)) throw new RangeError("'min' is more than there is room for");
      if (!r.stream) return bad(gone());
      const d = later(); readInto(r, view, min, asResult(d)); return d.p;
    });
  }
  releaseLock() { const r = as(this, "byob"); if (r.stream) releaseReader(r); }
}
class ReadableStreamDefaultController {
  constructor() { noMaking(); }
  get desiredSize() { return roomOf(as(this, "control")); }
  close() { const c = as(this, "control"); if (!dcCan(c)) throw new TypeError("The stream is closed"); dcClose(c); }
  enqueue(chunk = undefined) { const c = as(this, "control"); if (!dcCan(c)) throw new TypeError("The stream is closed"); dcEnqueue(c, chunk); }
  error(e = undefined) { dcError(as(this, "control"), e); }
}
class ReadableByteStreamController {
  constructor() { noMaking(); }
  get byobRequest() { return bcRequest(as(this, "bytes"))?.self ?? null; }
  get desiredSize() { return roomOf(as(this, "bytes")); }
  close() { const c = as(this, "bytes"); if (!dcCan(c)) throw new TypeError("The stream is closed"); bcClose(c); }
  enqueue(chunk) { const c = as(this, "bytes"); need(arguments, 1, "enqueue"); bufferView(chunk); if (!chunk.byteLength || !chunk.buffer.byteLength) throw new TypeError("The chunk is empty"); if (!dcCan(c)) throw new TypeError("The stream is closed"); bcEnqueue(c, chunk); }
  error(e = undefined) { bcError(as(this, "bytes"), e); }
}
class ReadableStreamBYOBRequest {
  constructor() { noMaking(); }
  get view() { return as(this, "request").view; }
  respond(bytesWritten) { const q = as(this, "request"); need(arguments, 1, "respond"); const n = Math.trunc(+bytesWritten); if (!(n >= 0 && n <= Number.MAX_SAFE_INTEGER)) throw new TypeError("The number of bytes is out of range"); if (!q.control) throw new TypeError("This was answered already"); if (q.view.buffer.detached) throw new TypeError("The buffer is gone"); bcRespond(q.control, n); }
  respondWithNewView(view) { const q = as(this, "request"); need(arguments, 1, "respondWithNewView"); bufferView(view); if (!q.control) throw new TypeError("This was answered already"); if (view.buffer.detached) throw new TypeError("The buffer is gone"); bcRespondView(q.control, view); }
}

// Writable streams

const END = {};
const newWritable = (self) => { const s = { kind: "writable", self, state: "writable", error: undefined, writer: null, control: null, writing: null, closing: null, closing_: null, aborting: null, requests: [], full: false }; own.set(self, s); return s; };
const closingOf = (s) => !!(s.closing || s.closing_);
const notReady = (w, e) => { if (w.ready.open) w.ready.no(e); else w.ready = later_(false, e); quiet(w.ready.p); };
const notClosed = (w, e) => { if (w.closed.open) w.closed.no(e); else w.closed = later_(false, e); quiet(w.closed.p); };
const writerOf = (s, self = Object.create(WritableStreamDefaultWriter.prototype)) => {
  if (s.writer) throw new TypeError("The stream is locked");
  const w = { kind: "writer", self, stream: s };
  w.ready = s.state === "writable" ? !closingOf(s) && s.full ? later() : later_(true) : s.state === "closed" ? later_(true) : later_(false, s.error);
  w.closed = s.state === "closed" ? later_(true) : s.state === "errored" ? later_(false, s.error) : later();
  s.writer = w; own.set(self, w);
  return w;
};
const releaseWriter = (w) => { const s = w.stream, e = new TypeError("The writer was released"); notReady(w, e); notClosed(w, e); s.writer = null; w.stream = null; };
const wsAbort = (s, why) => {
  if (s.state === "closed" || s.state === "errored") return fine();
  s.control.stop.abort(why);
  if (s.state === "closed" || s.state === "errored") return fine();
  if (s.aborting) return s.aborting.d.p;
  const was = s.state === "erroring"; if (was) why = undefined;
  const d = later(); s.aborting = { d, why, was };
  if (!was) startErroring(s, why);
  return d.p;
};
const wsClose = (s) => {
  if (s.state === "closed" || s.state === "errored") return bad(new TypeError("The stream is closed"));
  const d = s.closing = later();
  if (s.writer && s.full && s.state === "writable") s.writer.ready.ok();
  putSized(s.control, END, 0); wcNext(s.control);
  return d.p;
};
const startErroring = (s, e) => { s.state = "erroring"; s.error = e; if (s.writer) notReady(s.writer, e); if (!s.writing && !s.closing_ && s.control.started) finishErroring(s); };
const refuse = (s) => { if (s.closing) { s.closing.no(s.error); s.closing = null; } if (s.writer) notClosed(s.writer, s.error); };
const finishErroring = (s) => {
  s.state = "errored"; dropAll(s.control);
  for (const d of s.requests.splice(0)) d.no(s.error);
  const a = s.aborting; if (!a) { refuse(s); return; }
  s.aborting = null;
  if (a.was) { a.d.no(s.error); refuse(s); return; }
  const c = s.control, p = c.abort(a.why); wcForget(c);
  when(p, () => { a.d.ok(); refuse(s); }, (e) => { a.d.no(e); refuse(s); });
};
const failed = (s, e) => { if (s.state === "writable") startErroring(s, e); else finishErroring(s); };
const setFull = (s, full) => { if (s.writer && full !== s.full) { if (full) s.writer.ready = later(); else s.writer.ready.ok(); } s.full = full; };
const writeOne = (w, v) => {
  const s = w.stream, c = s.control; let size = 1;
  if (c.size) { const f = c.size; try { size = f(v); } catch (e) { wcFail(c, e); size = 1; } }
  if (s !== w.stream) return bad(new TypeError("The writer was released"));
  if (s.state === "errored") return bad(s.error);
  if (closingOf(s) || s.state === "closed") return bad(new TypeError("The stream is closed"));
  if (s.state === "erroring") return bad(s.error);
  const d = later(); s.requests.push(d);
  try { putSized(c, v, size); } catch (e) { wcFail(c, e); return d.p; }
  if (!closingOf(s) && s.state === "writable") setFull(s, c.high - c.total <= 0);
  wcNext(c);
  return d.p;
};
const wcForget = (c) => { c.write = c.close = c.abort = c.size = undefined; };
const wcError = (c, e) => { wcForget(c); startErroring(c.stream, e); };
const wcFail = (c, e) => { if (c.stream.state === "writable") wcError(c, e); };
const wcNext = (c) => {
  const s = c.stream;
  if (!c.started || s.writing) return;
  if (s.state === "erroring") { finishErroring(s); return; }
  if (!c.items.length) return;
  const v = c.items[0].value;
  if (v === END) {
    const d = s.closing_ = s.closing; s.closing = null; takeSized(c);
    const p = c.close(); wcForget(c);
    when(p, () => {
      d.ok(); s.closing_ = null;
      if (s.state === "erroring") { s.error = undefined; if (s.aborting) { s.aborting.d.ok(); s.aborting = null; } }
      s.state = "closed"; if (s.writer) s.writer.closed.ok();
    }, (e) => { d.no(e); s.closing_ = null; if (s.aborting) { s.aborting.d.no(e); s.aborting = null; } failed(s, e); });
    return;
  }
  const d = s.writing = s.requests.shift();
  when(c.write(v), () => { d.ok(); s.writing = null; takeSized(c); if (!closingOf(s) && s.state === "writable") setFull(s, c.high - c.total <= 0); wcNext(c); }, (e) => { if (s.state === "writable") wcForget(c); d.no(e); s.writing = null; failed(s, e); });
};
const setWritable = (s, self, start, write, close, abort, high, size) => {
  const c = { kind: "sink", self, stream: s, items: [], total: 0, high, size, write, close, abort, stop: new AbortController() };
  own.set(self, c); s.control = c;
  setFull(s, high <= 0);
  begin(c, () => start(self), () => wcNext(c), (e) => { c.started = true; failed(s, e); });
  return c;
};
class WritableStream {
  constructor(sink = undefined, strategy = undefined) {
    if (sink !== undefined && !isObj(sink)) throw new TypeError("The sink must be an object");
    const how = strategyOf(strategy), d = sink ?? {}, abort = method_(d, "abort"), close = method_(d, "close"), start = method_(d, "start"), type = d.type, write = method_(d, "write");
    if (type !== undefined) throw new RangeError("There are no types of writable streams");
    const s = newWritable(this), c = Object.create(WritableStreamDefaultController.prototype);
    setWritable(s, c, (c) => start ? apply_(start, sink, [c]) : undefined, calls1(write, sink, c), calls(close, sink), calls1(abort, sink), highOf(how, 1), how.size);
  }
  get locked() { return !!as(this, "writable").writer; }
  abort(reason = undefined) { return promised(() => { const s = as(this, "writable"); return s.writer ? bad(new TypeError("The stream is locked")) : wsAbort(s, reason); }); }
  close() { return promised(() => { const s = as(this, "writable"); return s.writer ? bad(new TypeError("The stream is locked")) : closingOf(s) ? bad(new TypeError("The stream is closing")) : wsClose(s); }); }
  getWriter() { return writerOf(as(this, "writable")).self; }
}
class WritableStreamDefaultWriter {
  constructor(stream) { writerOf(as(stream, "writable"), this); }
  get closed() { return promised(() => as(this, "writer").closed.p); }
  get desiredSize() { const s = as(this, "writer").stream; if (!s) throw new TypeError("The writer was released"); return s.state === "errored" || s.state === "erroring" ? null : s.state === "closed" ? 0 : s.control.high - s.control.total; }
  get ready() { return promised(() => as(this, "writer").ready.p); }
  abort(reason = undefined) { return promised(() => { const s = as(this, "writer").stream; return s ? wsAbort(s, reason) : bad(new TypeError("The writer was released")); }); }
  close() { return promised(() => { const s = as(this, "writer").stream; return !s ? bad(new TypeError("The writer was released")) : closingOf(s) ? bad(new TypeError("The stream is closing")) : wsClose(s); }); }
  releaseLock() { const w = as(this, "writer"); if (w.stream) releaseWriter(w); }
  write(chunk = undefined) { return promised(() => { const w = as(this, "writer"); return w.stream ? writeOne(w, chunk) : bad(new TypeError("The writer was released")); }); }
}
class WritableStreamDefaultController {
  constructor() { noMaking(); }
  get signal() { return as(this, "sink").stop.signal; }
  error(e = undefined) { const c = as(this, "sink"); if (c.stream.state === "writable") wcError(c, e); }
}

// Transform streams

const setTight = (t, on) => { t.change?.ok(); t.change = later(); t.tight = on; };
const tsForget = (c) => { c.transform = c.flush = c.cancel = undefined; };
const tsFailWritable = (t, e) => { tsForget(t.control); wcFail(t.writable.control, e); if (t.tight) setTight(t, false); };
const tsFail = (t, e) => { dcError(t.readable.control, e); tsFailWritable(t, e); };
const tsEnqueue = (c, v) => {
  const t = c.stream, r = t.readable.control;
  if (!dcCan(r)) throw new TypeError("The stream is closed");
  try { dcEnqueue(r, v); } catch (e) { tsFailWritable(t, e); throw t.readable.error; }
  if (!dcShould(r) !== t.tight) setTight(t, true);
};
/** Ends one side once the page's function is done, and settles what waited for it. */
const tsEnd = (t, p, ok, no) => { const c = t.control, d = c.ending; tsForget(c); when(p, () => ok(d), (e) => { no(e); d.no(e); }); return d.p; };
const makeTransform = (self, control, start, transform, flush, cancel, wide = 1, wsize = undefined, rwide = 0, rsize = undefined) => {
  const t = { kind: "transform", self, tight: undefined, change: null }, c = { kind: "transformer", self: control, stream: t, transform, flush, cancel, ending: null };
  if (self) own.set(self, t); own.set(control, c); t.control = c;
  const go = later(), run = (v) => when(c.transform(v), undefined, (e) => { tsFail(t, e); throw e; });
  t.writable = newWritable(Object.create(WritableStream.prototype));
  setWritable(t.writable, Object.create(WritableStreamDefaultController.prototype), () => go.p, (v) => t.tight ? when(t.change.p, () => { if (t.writable.state === "erroring") throw t.writable.error; return run(v); }) : run(v), () => {
    if (c.ending) return c.ending.p; c.ending = later();
    return tsEnd(t, c.flush(), (d) => { if (t.readable.state === "errored") d.no(t.readable.error); else { dcClose(t.readable.control); d.ok(); } }, (e) => dcError(t.readable.control, e));
  }, (why) => {
    if (c.ending) return c.ending.p; c.ending = later();
    return tsEnd(t, c.cancel(why), (d) => { if (t.readable.state === "errored") d.no(t.readable.error); else { dcError(t.readable.control, why); d.ok(); } }, (e) => dcError(t.readable.control, e));
  }, wide, wsize);
  const unstick = (e) => { wcFail(t.writable.control, e); if (t.tight) setTight(t, false); };
  t.readable = makeReadable(() => go.p, () => { setTight(t, false); return t.change.p; }, (why) => {
    if (c.ending) return c.ending.p; c.ending = later();
    return tsEnd(t, c.cancel(why), (d) => { if (t.writable.state === "errored") d.no(t.writable.error); else { unstick(why); d.ok(); } }, unstick);
  }, rwide, rsize);
  setTight(t, true);
  go.ok(start ? start(control) : undefined);
  return t;
};
class TransformStream {
  constructor(transformer = undefined, writableStrategy = undefined, readableStrategy = undefined) {
    if (transformer !== undefined && !isObj(transformer)) throw new TypeError("The transformer must be an object");
    const w = strategyOf(writableStrategy), r = strategyOf(readableStrategy), d = transformer ?? {};
    const cancel = method_(d, "cancel"), flush = method_(d, "flush"), rt = d.readableType, start = method_(d, "start"), transform = method_(d, "transform"), wt = d.writableType;
    if (rt !== undefined || wt !== undefined) throw new RangeError("There are no types of transform streams");
    const rwide = highOf(r, 0), wide = highOf(w, 1), c = Object.create(TransformStreamDefaultController.prototype);
    makeTransform(this, c, start && ((c) => apply_(start, transformer, [c])), transform ? calls1(transform, transformer, c) : (v) => promised(() => { tsEnqueue(own.get(c), v); return fine(); }), calls(flush, transformer, c), calls1(cancel, transformer), wide, w.size, rwide, r.size);
  }
  get readable() { return as(this, "transform").readable.self; }
  get writable() { return as(this, "transform").writable.self; }
}
class TransformStreamDefaultController {
  constructor() { noMaking(); }
  get desiredSize() { return roomOf(as(this, "transformer").stream.readable.control); }
  enqueue(chunk = undefined) { tsEnqueue(as(this, "transformer"), chunk); }
  error(reason = undefined) { tsFail(as(this, "transformer").stream, reason); }
  terminate() { const t = as(this, "transformer").stream; dcClose(t.readable.control); tsFailWritable(t, new TypeError("The stream was terminated")); }
}

const countOne = { size() { return 1; } }.size, countBytes = { size(chunk) { return chunk.byteLength; } }.size;
const highIn = (init) => { if (!isObj(init) || init.highWaterMark === undefined) throw new TypeError("'highWaterMark' is required"); return +init.highWaterMark; };
class ByteLengthQueuingStrategy { constructor(init) { need(arguments, 1, "ByteLengthQueuingStrategy"); own.set(this, { kind: "bySize", high: highIn(init) }); } get highWaterMark() { return as(this, "bySize").high; } get size() { as(this, "bySize"); return countBytes; } }
class CountQueuingStrategy { constructor(init) { need(arguments, 1, "CountQueuingStrategy"); own.set(this, { kind: "byCount", high: highIn(init) }); } get highWaterMark() { return as(this, "byCount").high; } get size() { as(this, "byCount"); return countOne; } }

// Streams that turn one thing into another

const through = (o, step, end) => { const c = Object.create(TransformStreamDefaultController.prototype), put = (v) => { if (v.length) tsEnqueue(own.get(c), v); }, t = makeTransform(null, c, null, (v) => promised(() => { step(v, put); return fine(); }), () => promised(() => { end(put); return fine(); }), () => fine()); return t; };
const sides = (c, kind) => { Object.defineProperties(c.prototype, { readable: { get() { return as(this, kind).t.readable.self; }, enumerable: true, configurable: true }, writable: { get() { return as(this, kind).t.writable.self; }, enumerable: true, configurable: true } }); };
class TextDecoderStream {
  constructor(label = "utf-8", options = undefined) { const d = new TextDecoder(label, options ?? {}); own.set(this, { kind: "decoding", d, t: through(this, (v, put) => { if (!(v instanceof ArrayBuffer) && !ArrayBuffer.isView(v)) throw new TypeError("The chunk holds no bytes"); put(d.decode(v, { stream: true })); }, (put) => put(d.decode())) }); }
  get encoding() { return as(this, "decoding").d.encoding; } get fatal() { return as(this, "decoding").d.fatal; } get ignoreBOM() { return as(this, "decoding").d.ignoreBOM; }
}
class TextEncoderStream {
  constructor() { const e = new TextEncoder(); let half = ""; own.set(this, { kind: "encoding", t: through(this, (v, put) => { v = half + str(v); half = ""; const x = v.charCodeAt(v.length - 1); if (x >= 0xd800 && x < 0xdc00) { half = v[v.length - 1]; v = v.slice(0, -1); } put(e.encode(v)); }, (put) => { if (half) put(new Uint8Array([0xef, 0xbf, 0xbd])); }) }); }
  get encoding() { as(this, "encoding"); return "utf-8"; }
}
const FORMATS = ["deflate", "deflate-raw", "gzip"];
const packing = (o, kind, format) => { format = str(format); if (!FORMATS.includes(format)) throw new TypeError(`'${format}' is not a known format`); const all = []; own.set(o, { kind, t: through(o, (v) => { if (!(v instanceof ArrayBuffer) && !ArrayBuffer.isView(v)) throw new TypeError("The chunk holds no bytes"); const b = v.buffer ?? v; if (b.detached) return; all.push(new Uint8Array(bytesOf(v))); }, (put) => { const out = $.pack(kind === "packing" ? 1 : 0, FORMATS.indexOf(format), whole_(joinBytes(all))); if (!out) throw new TypeError("The data is damaged"); put(new Uint8Array(out)); }) }); };
class CompressionStream { constructor(format) { need(arguments, 1, "CompressionStream"); packing(this, "packing", format); } }
class DecompressionStream { constructor(format) { need(arguments, 1, "DecompressionStream"); packing(this, "unpacking", format); } }
/** The bytes of a body, as a stream. */
const streamOf = (make) => { let b; const rs = makeByteReadable(() => { }, () => { b = make(); const c = rs.control; if (b.byteLength) bcEnqueue(c, b); bcClose(c); if (c.pending.length) bcRespond(c, 0); return fine(); }, () => fine()); return rs.self; };
expose(ReadableStream, ReadableStreamDefaultReader, ReadableStreamBYOBReader, ReadableStreamDefaultController, ReadableByteStreamController, ReadableStreamBYOBRequest, WritableStream, WritableStreamDefaultWriter, WritableStreamDefaultController, TransformStream, TransformStreamDefaultController, ByteLengthQueuingStrategy, CountQueuingStrategy, TextDecoderStream, TextEncoderStream, CompressionStream, DecompressionStream);
sides(TextDecoderStream, "decoding"); sides(TextEncoderStream, "encoding"); sides(CompressionStream, "packing"); sides(DecompressionStream, "unpacking");
