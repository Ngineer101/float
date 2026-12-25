// WebAssembly. What a module does is up to the machine; here is only what scripts see of it.

const KINDS = ["function", "table", "memory", "global", "tag"];
const wasmError = (name) => {
  const C = { [name]: function (message, options) { const e = Reflect.construct(Error, message === undefined ? [] : [message, options], new.target ?? C); return e; } }[name];
  Object.setPrototypeOf(C, Error); hidden(C, { length: 1 });
  C.prototype = Object.create(Error.prototype, { constructor: { value: C, writable: true, configurable: true }, name: { value: name, writable: true, configurable: true }, message: { value: "", writable: true, configurable: true } });
  Object.defineProperty(C, "prototype", { writable: false, enumerable: false, configurable: false });
  return C;
};
const hidden = (o, l) => { for (const k in l) Object.defineProperty(o, k, { value: l[k], configurable: true }); };
const CompileError = wasmError("CompileError"), LinkError = wasmError("LinkError"), RuntimeError = wasmError("RuntimeError"), SuspendError = wasmError("SuspendError");

const hold = (o, state) => { own.set(o, state); return o; };
/** The bytes a script gives as a module. */
const moduleBytes = (v) => {
  if (!(v instanceof ArrayBuffer) && !ArrayBuffer.isView(v) && $.kind(v) !== "ArrayBuffer") throw new TypeError("The first argument has to be an ArrayBuffer or a view of one");
  return whole_(bytesOf(v));
};
const readModule = (bytes, m, options) => {
  if (rules()) { const ok = $.guard("wasm", docAtWork()); breached(); if (!ok) throw new CompileError("WebAssembly.Module(): The page's policy doesn't allow it"); }
  const id = $.wRead(bytes); if (typeof id === "string") throw new CompileError("WebAssembly.Module(): " + id);
  const why = badOptions(id, options); if (why) throw new CompileError("WebAssembly.Module(): " + why);
  of(m).id = id; of(m).options = options; return m;
};
/** What the options for compiling say: which sets of functions the browser brings, and where texts come from. */
const compileOptions = (o) => {
  if (o === undefined || o === null) return { sets: [], texts: null }; if (!isObj(o)) throw new TypeError("The options have to be an object");
  const sets = o.builtins, texts = o.importedStringConstants;
  return { sets: sets === undefined ? [] : [...sets].map(str), texts: texts === undefined || texts === null ? null : wellFormed(str(texts)) };
};
const badOptions = (id, { sets, texts }) => {
  if (new Set(sets).size !== sets.length) return "a set of functions is named twice";
  for (const [module, name, kind, type] of $.wImports(id)) {
    if (module === texts && !(kind === 3 && !type[1] && /^(externref|\(ref extern\))$/.test(type[0]))) return `"${name}" isn't a text`;
    if (sets.includes("js-string") && module === "wasm:js-string" && TEXT_TYPES[name] !== undefined && !(kind === 0 && type[0].join() + ":" + type[1].join() === TEXT_TYPES[name])) return `"${name}" of wasm:js-string has another type`;
  }
};
const isBrought = ({ sets, texts }, module, name) => module === texts || module === "wasm:js-string" && sets.includes("js-string") && Object.hasOwn(TEXT_WORK, name);
// What `wasm:js-string` brings.
const badText = () => { throw new RuntimeError("illegal cast"); }, isText = (s) => typeof s === "string" ? s : badText();
const TEXT_WORK = {
  test: (s) => typeof s === "string" ? 1 : 0, cast: isText,
  fromCharCodeArray: (a, from, to) => $.wChars(a, from >>> 0, (to >>> 0) - (from >>> 0)) ?? badText(),
  intoCharCodeArray: (s, a, at) => $.wPutChars(a, at >>> 0, isText(s)) ?? badText(),
  fromCharCode: (c) => String.fromCharCode(c), fromCodePoint: (c) => (c >>>= 0) > 0x10ffff ? badText() : String.fromCodePoint(c),
  charCodeAt: (s, i) => (i >>>= 0) < isText(s).length ? s.charCodeAt(i) : badText(), codePointAt: (s, i) => (i >>>= 0) < isText(s).length ? s.codePointAt(i) : badText(),
  length: (s) => isText(s).length, concat: (a, b) => isText(a) + isText(b),
  substring: (s, a, b) => (a >>>= 0) > isText(s).length || (b >>>= 0) < a ? "" : s.substring(a, b),
  equals: (a, b) => (a === null || isText(a), b === null || isText(b), a === b ? 1 : 0), compare: (a, b) => isText(a) < isText(b) ? -1 : a === b ? 0 : 1,
};
const TEXT_TYPES = ((X, XX, I) => ({ __proto__: null, test: `${X}:${I}`, cast: `${X}:${XX}`, fromCharCodeArray: `(ref null chars),${I},${I}:${XX}`, intoCharCodeArray: `${X},(ref null chars),${I}:${I}`, fromCharCode: `${I}:${XX}`, fromCodePoint: `${I}:${XX}`, charCodeAt: `${X},${I}:${I}`, codePointAt: `${X},${I}:${I}`, length: `${X}:${I}`, concat: `${X},${X}:${XX}`, substring: `${X},${I},${I}:${XX}`, equals: `${X},${X}:${I}`, compare: `${X},${X}:${I}` }))("externref", "(ref extern)", "i32");
/** A module that is made without its constructor. */
const madeModule = (bytes, options = compileOptions()) => readModule(bytes, hold(Object.create(Module.prototype), { wasm: "Module" }), options);
const wasmMade = (C, state) => hold(Object.create(C.prototype), state);
const wasmOf = (o, C, name) => { if (!(isObj(o)) || !of(o) || !(o instanceof C) && of(o).wasm !== name || of(o).wasm !== name) throw new TypeError(`This isn't a WebAssembly.${name}`); return of(o); };
const typeWords = (kind, t) => kind === 0 ? { parameters: t[0], results: t[1] } : kind === 4 ? { parameters: t[0] } : kind === 3 ? { mutable: t[1], value: t[0] } : { minimum: t[0], ...(t[1] === undefined ? {} : { maximum: t[1] }), ...(kind === 1 ? { element: t[3] } : {}), ...(t[2] ? { address: "i64" } : {}) };

class Module {
  constructor(bytes, options = undefined) { need(arguments, 1, "Module"); hold(this, { wasm: "Module" }); const b = moduleBytes(bytes); readModule(b, this, compileOptions(options)); }
  static exports(module) { need(arguments, 1, "exports"); return $.wExports(moduleOf(module)).map(([name, kind]) => ({ name, kind: KINDS[kind] })); }
  static imports(module) { need(arguments, 1, "imports"); const l = $.wImports(moduleOf(module)), { options } = of(module); return l.filter(([module, name]) => !isBrought(options, module, name)).map(([module, name, kind]) => ({ module, name, kind: KINDS[kind] })); }
  static customSections(module, name) { need(arguments, 2, "customSections"); const id = moduleOf(module); if (name === undefined) throw new TypeError("The name of the sections is missing"); const n = str(name); return n.isWellFormed() ? $.wCustoms(id, n) : []; }
}
const moduleOf = (m) => wasmOf(m, Module, "Module").id;
const wellFormed = (s) => s.toWellFormed();

// What an address stands for is always the same object.
const wasmThings = [null, new Map(), new Map(), new Map(), new Map()];
const thingAt = (kind, at) => {
  if (kind === 0) return $.wFunc(at);
  const known = wasmThings[kind];
  if (!known.has(at)) known.set(at, wasmMade([0, Table, Memory, Global, Tag][kind], { wasm: ["", "Table", "Memory", "Global", "Tag"][kind], at }));
  return known.get(at);
};
const putThing = (o, kind, at) => { of(o).at = at; wasmThings[kind].set(at, o); return o; };

/** Finds what a module imports, in the order it asks for it. */
const readImports = (id, from, options) => {
  const list = $.wImports(id), out = [];
  if (from === undefined && list.every(([module, name]) => isBrought(options, module, name))) from = {};
  if (list.length && !isObj(from)) throw new TypeError("WebAssembly.Instance(): Imports argument must be present and must be an object");
  const given = list.map(([module, name, kind, type]) => { if (isBrought(options, module, name)) return module === options.texts ? name : TEXT_WORK[name]; const o = from[module]; if (!isObj(o)) throw new TypeError(`Import "${module}": module is not an object or function`); return o[name]; });
  list.forEach(([module, name, kind, type], i) => {
    const v = given[i], bad = (why) => { throw new LinkError(`WebAssembly.Instance(): Import #${i} "${module}" "${name}": ${why}`); };
    let at;
    if (kind === 0) {
      if (isObj(v) && of(v)?.wasm === "Suspending") { out.push(0, $.wHost(id, i, of(v).f, true)); return; }
      if (typeof v !== "function") bad("function import requires a callable");
      at = $.wIsFunc(v);
      if (at < 0) { out.push(0, $.wHost(id, i, v)); return; }
    } else if (kind === 3) {
      if (isObj(v) && of(v)?.wasm === "Global") at = of(v).at;
      else {
        const [t, changes] = type;
        if (changes) bad("imported mutable global must be a WebAssembly.Global object");
        if (t === "i64" && typeof v !== "bigint") bad("global import must be a BigInt");
        if (/^[if]32$|^f64$/.test(t) && typeof v !== "number") bad("global import must be a number, valid Wasm reference, or WebAssembly.Global object");
        if (t === "v128") bad("a v128 global can't be made from a script's value");
        at = $.wGlobalFor(id, i, v);
        if (at < 0) bad("the value doesn't fit the global");
      }
    } else {
      const name = ["", "Table", "Memory", "", "Tag"][kind];
      if (!isObj(v) || of(v)?.wasm !== name) bad(`${KINDS[kind]} import must be a WebAssembly.${name} object`);
      at = of(v).at;
    }
    if (!$.wSuits(id, i, kind, at)) bad(kind === 0 ? "imported function does not match the expected type" : `the ${KINDS[kind]} is of another type, or of the wrong size`);
    out.push(kind, at);
  });
  return out;
};
const makeInstance = (instance, module, imports) => {
  const id = moduleOf(module);
  if (imports !== undefined && !isObj(imports)) throw new TypeError("WebAssembly.Instance(): Argument 1 must be an object");
  const n = $.wLink(id, readImports(id, imports, of(module).options));
  const at = $.wGiven(n), exports = Object.create(null);
  $.wExports(id).forEach(([name, kind], i) => { exports[name] = thingAt(kind, at[i]); });
  hold(instance, { wasm: "Instance", exports: Object.freeze(exports) });
  return instance;
};

class Instance {
  constructor(module, imports = undefined) { need(arguments, 1, "Instance"); makeInstance(this, module, imports); }
  get exports() { return wasmOf(this, Instance, "Instance").exports; }
}

/** A size, as the Web counts it: a number that has to be whole and in range, or a `BigInt`. */
const amountOf = (v, what, wide, most = wide ? 0xffffffffffffffffn : 0xffffffff) => {
  if (wide) { const n = BigInt.asIntN(4096, v); if (n < 0n || n > most) throw new TypeError(`${what} is out of range`); return Number(n); }
  const n = Number(v); if (!Number.isFinite(n)) throw new TypeError(`${what} must be convertible to a valid number`);
  const w = Math.trunc(n); if (w < 0) throw new TypeError(`${what} must be non-negative`); if (w > most) throw new TypeError(`${what} must be in the unsigned long range`); return w + 0;
};
const readLimits = (o, most, name) => {
  if (o !== undefined && !isObj(o)) throw new TypeError(`WebAssembly.${name}(): Argument 0 must be a descriptor`);
  const address = o.address === undefined ? "i32" : str(o.address); if (address !== "i32" && address !== "i64") throw new TypeError("The address type has to be i32 or i64"); const wide = address === "i64";
  let initial = o.initial; if (initial !== undefined) initial = amountOf(initial, "Property 'initial'", wide); let maximum = o.maximum;
  if (maximum !== undefined) maximum = amountOf(maximum, "Property 'maximum'", wide);
  const minimum = o.minimum;
  if (minimum !== undefined) { if (initial !== undefined) throw new TypeError("Only one of 'initial' and 'minimum' can be given"); initial = amountOf(minimum, "Property 'minimum'", wide); }
  if (initial === undefined) throw new TypeError("Property 'initial' is required");
  if (maximum !== undefined && maximum < initial) throw new RangeError(`Property 'maximum': value ${maximum} is below the lower bound ${initial}`);
  if (most && (initial > most || maximum > most) && !wide) throw new RangeError("There can't be that many pages");
  return { initial, maximum, wide };
};
const sameKind = (v, wide) => wide ? BigInt(v) : v;

class Memory {
  constructor(descriptor) {
    need(arguments, 1, "Memory"); const l = readLimits(descriptor, 65536, "Memory"); if (descriptor.shared) throw new TypeError("Shared memory needs a page that is isolated from others");
    hold(this, { wasm: "Memory", wide: l.wide }); putThing(this, 2, $.wMemNew(l.initial, l.maximum ?? -1, l.wide));
  }
  get buffer() { return $.wMemBuffer(wasmOf(this, Memory, "Memory").at); }
  grow(delta) { const m = wasmOf(this, Memory, "Memory"); need(arguments, 1, "grow"); const wide = wideOf(m, 2); return sameKind($.wMemGrow(m.at, amountOf(delta, "The number of pages", wide)), wide); }
  toResizableBuffer() { return showAs(this, true); }
  toFixedLengthBuffer() { return showAs(this, false); }
  type() { return typeWords(2, $.wType(wasmOf(this, Memory, "Memory").at, 2)); }
}
/** The buffer of a memory, as one that grows along with it or as one that doesn't. */
const showAs = (memory, elastic) => {
  const { at } = wasmOf(memory, Memory, "Memory"), b = $.wMemBuffer(at); if (b.resizable === elastic) return b;
  const most = $.wType(at, 2)[1] ?? 65536;
  const n = elastic ? new ArrayBuffer(0, { maxByteLength: Number(most) * 65536 }) : new ArrayBuffer(0); $.wTake(at, n, elastic); return n;
};
const wideOf = (m, kind) => m.wide ??= $.wType(m.at, kind)[2];

const TABLE_TYPES = ["anyfunc", "externref", "funcref", "anyref", "eqref", "i31ref", "structref", "arrayref", "nullref", "nullfuncref", "nullexternref", "exnref", "nullexnref"];
class Table {
  constructor(descriptor, value = undefined) {
    need(arguments, 1, "Table"); if (!isObj(descriptor)) throw new TypeError("WebAssembly.Table(): Argument 0 must be a table descriptor");
    const type = str(descriptor.element); if (!TABLE_TYPES.includes(type)) throw new TypeError("Descriptor property 'element' must be a WebAssembly reference type");
    const l = readLimits(descriptor, 0, "Table");
    hold(this, { wasm: "Table", wide: l.wide }); putThing(this, 1, value === undefined ? $.wTabNew(type, l.initial, l.maximum ?? -1, l.wide) : $.wTabNew(type, l.initial, l.maximum ?? -1, l.wide, value));
  }
  get length() { const t = wasmOf(this, Table, "Table"); return sameKind($.wTabLen(t.at), wideOf(t, 1)); }
  get(index) { const t = wasmOf(this, Table, "Table"); need(arguments, 1, "get"); return $.wTabGet(t.at, amountOf(index, "The place", wideOf(t, 1))); }
  set(index, value = undefined) { const t = wasmOf(this, Table, "Table"); need(arguments, 1, "set"); const i = amountOf(index, "The place", wideOf(t, 1)); if (arguments.length < 2) $.wTabSet(t.at, i); else $.wTabSet(t.at, i, value); }
  grow(delta, value = undefined) { const t = wasmOf(this, Table, "Table"); need(arguments, 1, "grow"); const wide = wideOf(t, 1), n = amountOf(delta, "The number of elements", wide); return sameKind(arguments.length < 2 ? $.wTabGrow(t.at, n) : $.wTabGrow(t.at, n, value), wide); }
  type() { const t = typeWords(1, $.wType(wasmOf(this, Table, "Table").at, 1)); if (t.element === "anyfunc") t.element = "funcref"; return t; }
}

const VALUE_TYPES = ["i32", "i64", "f32", "f64", "v128", ...TABLE_TYPES];
class Global {
  constructor(descriptor, value = undefined) {
    need(arguments, 1, "Global"); if (!isObj(descriptor)) throw new TypeError("WebAssembly.Global(): Argument 0 must be a global descriptor");
    const changes = !!descriptor.mutable, type = str(descriptor.value); if (!VALUE_TYPES.includes(type)) throw new TypeError("Descriptor property 'value' must be a WebAssembly type");
    if (type === "v128" || type === "exnref" || type === "nullexnref") throw new TypeError(`A global of type ${type} can't be made by a script`);
    hold(this, { wasm: "Global" }); putThing(this, 3, value === undefined ? $.wGlobalNew(type, changes) : $.wGlobalNew(type, changes, value));
  }
  get value() { return $.wGlobalGet(wasmOf(this, Global, "Global").at); }
  set value(v) { $.wGlobalSet(wasmOf(this, Global, "Global").at, v); }
  valueOf() { return $.wGlobalGet(wasmOf(this, Global, "Global").at); }
  type() { return typeWords(3, $.wType(wasmOf(this, Global, "Global").at, 3)); }
}
Object.defineProperty(Object.getOwnPropertyDescriptor(Global.prototype, "value").set, "length", { value: 1, configurable: true });

class Tag {
  constructor(type) {
    need(arguments, 1, "Tag"); if (!isObj(type)) throw new TypeError("WebAssembly.Tag(): Argument 0 must be a tag type");
    if (type.parameters === undefined) throw new TypeError("A tag needs 'parameters'"); const l = [...type.parameters].map(str); for (const t of l) if (!VALUE_TYPES.includes(t)) throw new TypeError(`There is no type ${t}`);
    hold(this, { wasm: "Tag" }); putThing(this, 4, $.wTagNew(l));
  }
  type() { return typeWords(4, $.wType(wasmOf(this, Tag, "Tag").at, 4)); }
}
const tagOf = (t) => wasmOf(t, Tag, "Tag").at;
class WasmException {
  constructor(tag, payload, options = {}) {
    need(arguments, 2, "Exception"); const at = tagOf(tag); if (at === of(jsTag()).at) throw new TypeError("An exception can't have the tag of what scripts throw");
    if (!isObj(payload)) throw new TypeError("The payload has to be a list"); const l = [...payload];
    if ($.wType(at, 4)[0].length !== l.length) throw new TypeError("The number of values doesn't match the tag");
    $.wRaise(at, l, this); if (options?.traceStack) hidden(this, { stack: new Error().stack });
  }
  is(tag) { const e = thrownOf(this); need(arguments, 1, "is"); return e[0] === tagOf(tag); }
  getArg(tag, index) {
    const e = thrownOf(this); need(arguments, 2, "getArg"); const at = tagOf(tag), i = amountOf(index, "The place", false); if (e[0] !== at) throw new TypeError("The exception has another tag");
    if (i >= e.length - 1) throw new RangeError("There is no such value"); if (/^(v128|exnref|nullexnref)$/.test($.wType(at, 4)[0][i])) throw new TypeError("This value can't be shown to scripts"); return e[i + 1];
  }
}
Object.defineProperty(WasmException, "name", { value: "Exception" }); Object.defineProperty(WasmException, "length", { value: 2 });
Object.defineProperty(WasmException.prototype, "stack", { get() { return undefined; }, enumerable: false, configurable: true });
const thrownOf = (e) => (isObj(e) && $.wThrown(e)) || (() => { throw new TypeError("This isn't a WebAssembly.Exception"); })();
let theJsTag;
const jsTag = () => theJsTag ??= thingAt(4, $.wTagNew());

const compileNow = async (v, options) => { const b = moduleBytes(v).slice(0); await undefined; return madeModule(b, options); };

// Runs that wait for promises: `promising` makes a function that gives a promise of what an exported
// one gives, and what is imported as `Suspending` makes such a run wait.
const waitOn = async (told) => {
  while (told[0]) { let v, bad = false; try { v = await told[1]; } catch (e) { bad = true; v = e; } told = $.wOn(told[2], bad, v); }
  return told[1];
};
const promising = (f) => {
  const at = typeof f === "function" ? $.wIsFunc(f) : -1; if (at < 0) throw new TypeError("WebAssembly.promising(): Argument 0 must be a WebAssembly exported function");
  const g = { [f.name]: async (...l) => waitOn($.wGo(at, ...l)) }[f.name]; hidden(g, { length: f.length }); return g;
};
class Suspending {
  constructor(f) { need(arguments, 1, "Suspending"); if (typeof f !== "function") throw new TypeError("WebAssembly.Suspending(): Argument 0 must be a function"); hold(this, { wasm: "Suspending", f }); }
}
const instantiateNow = (m, imports) => makeInstance(Object.create(Instance.prototype), m, imports);
/** The bytes of a response, once it is known to be one of WebAssembly. */
const streamed = async (source, options) => {
  const r = await source; if (!isObj(r) || !(r instanceof Response)) throw new TypeError("An argument must be provided, which must be a Response or Promise<Response> object");
  const type = r.headers.get("content-type"); if (type === null || type.trim().toLowerCase() !== "application/wasm") throw new TypeError("Incorrect response MIME type. Expected 'application/wasm'.");
  if (!r.ok) throw new TypeError("HTTP status code is not ok"); return compileNow(await r.arrayBuffer(), options);
};
const checkImports = (o) => { if (o !== undefined && !isObj(o)) throw new TypeError("The imports have to be an object"); };

const WebAssembly = Object.create(Object.prototype);
hidden(WebAssembly, { [Symbol.toStringTag]: "WebAssembly" }); Object.defineProperty(WebAssembly, Symbol.toStringTag, { value: "WebAssembly", configurable: true });
for (const [k, f] of Object.entries({
  validate(bytes, options = undefined) { need(arguments, 1, "validate"); const b = moduleBytes(bytes), o = compileOptions(options), id = $.wRead(b); return typeof id === "number" && !badOptions(id, o); },
  async compile(bytes, options = undefined) { need(arguments, 1, "compile"); return compileNow(bytes, compileOptions(options)); },
  async instantiate(source, imports, options = undefined) {
    need(arguments, 1, "instantiate");
    if (isObj(source) && of(source)?.wasm === "Module") { checkImports(imports); await undefined; return instantiateNow(source, imports); }
    checkImports(imports); const module = await compileNow(source, compileOptions(options)); return { module, instance: instantiateNow(module, imports) };
  },
  async compileStreaming(source, options = undefined) { need(arguments, 1, "compileStreaming"); return streamed(source, compileOptions(options)); },
  async instantiateStreaming(source, imports, options = undefined) { need(arguments, 1, "instantiateStreaming"); checkImports(imports); const module = await streamed(source, compileOptions(options)); return { module, instance: instantiateNow(module, imports) }; },
  promising: { promising(f) { need(arguments, 1, "promising"); return promising(f); } }.promising,
})) $.hide(WebAssembly, k, f, 7);
for (const k of ["compile", "instantiate", "compileStreaming", "instantiateStreaming", "validate"]) Object.defineProperty(WebAssembly[k], "length", { value: 1, configurable: true });
for (const [name, C] of Object.entries({ Module, Instance, Memory, Table, Global, Tag, Exception: WasmException, Suspending, CompileError, LinkError, RuntimeError, SuspendError })) {
  Object.defineProperty(WebAssembly, name, { value: C, writable: true, configurable: true });
  if (/Error$/.test(name)) continue;
  Object.defineProperty(C.prototype, Symbol.toStringTag, { value: "WebAssembly." + name, configurable: true });
  for (const o of name === "Module" ? [C] : [C.prototype]) for (const k of Object.getOwnPropertyNames(o)) { const d = Object.getOwnPropertyDescriptor(o, k); if (k !== "constructor" && k !== "stack" && d.configurable && (d.get || typeof d.value === "function" && k !== "prototype")) Object.defineProperty(o, k, { enumerable: true }); }
}
Object.defineProperty(WebAssembly, "JSTag", { get() { return jsTag(); }, configurable: true, enumerable: true });
$.wProtos(RuntimeError.prototype, WasmException.prototype, $.wCall, SuspendError.prototype);
