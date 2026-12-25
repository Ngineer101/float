"use strict";
const define = (o, k, v, flags) => $.hide(o, k, v, flags);
const fail = (why) => { throw $.type(why); };
const isObj = (v) => typeof v === "object" ? v !== null : typeof v === "function";
const needObj = (v) => isObj(v) ? v : fail($.kind(v) === "" ? "Value is not an object" : "Not an object");
const needFn = (f) => $.isFn(f) ? f : fail((typeof f === "string" ? '"' + f + '"' : typeof f === "symbol" ? "a symbol" : isObj(f) ? "#<Object>" : "" + f) + " is not a function");
const global = globalThis;
const Name = (proto, name) => define(proto, toStringTag, name, 4);
const iterator = $.wellKnown(0), asyncIterator = $.wellKnown(1), hasInstance = $.wellKnown(2), toPrimitive = $.wellKnown(3), toStringTag = $.wellKnown(4), species = $.wellKnown(5), spreadable = $.wellKnown(6), unscopables = $.wellKnown(7), matchSym = $.wellKnown(8), matchAllSym = $.wellKnown(9), replaceSym = $.wellKnown(10), searchSym = $.wellKnown(11), splitSym = $.wellKnown(12);
const method = (o, k) => { const f = o[k]; if (f === undefined || f === null) return undefined; if (!$.isFn(f)) fail($.toStr(typeof k === "symbol" ? "Symbol()" : k) + " is not a function"); return f; };
const speciesOf = (o, other) => {
  const c = o.constructor;
  if (c === undefined) return other;
  if (!isObj(c)) fail("The .constructor property is not an object");
  const s = c[species];
  if (s === undefined || s === null) return other;
  if ($.isCtor(s)) return s;
  fail("object.constructor[Symbol.species] is not a constructor");
};
const ctor = (f, proto, statics) => { $.fixed(f, proto); if (statics) $.methods(f, statics); define(global, f.name, f); return f; };

// Errors

{
  const setup = (o, message, options) => {
    if (message !== undefined) define(o, "message", $.toStr(message));
    if (isObj(options) && "cause" in options) define(o, "cause", options.cause);
    $.stack(o);
    return o;
  };
  const made = (target, self, proto) => {
    const p = (target === undefined ? self : target).prototype;
    return $.become($.create(isObj(p) ? p : proto), "Error");
  };
  const ErrorProto = {};
  function Error(message, options = undefined) { return setup(made(new.target, Error, ErrorProto), message, options); }
  ctor(Error, ErrorProto, { captureStackTrace(o) { $.stack(needObj(o)); }, isError(v) { return $.kind(v) === "Error"; } });
  define(Error, "stackTraceLimit", 10, 7);
  define(ErrorProto, "name", "Error"); define(ErrorProto, "message", "");
  $.methods(ErrorProto, {
    toString() {
      const o = needObj(this);
      let name = o.name, msg = o.message;
      name = name === undefined ? "Error" : $.toStr(name);
      msg = msg === undefined ? "" : $.toStr(msg);
      return name === "" ? msg : msg === "" ? name : name + ": " + msg;
    },
  });
  $.intrinsic("error", ErrorProto);
  const more = (f, name) => {
    const proto = $.create(ErrorProto);
    $.setProto(f, Error);
    ctor(f, proto);
    define(proto, "name", name); define(proto, "message", "");
    $.intrinsic("error", proto);
    return proto;
  };
  const t = more(function TypeError(message, options = undefined) { return setup(made(new.target, TypeError, t), message, options); }, "TypeError"), TypeError = global.TypeError;
  const r = more(function RangeError(message, options = undefined) { return setup(made(new.target, RangeError, r), message, options); }, "RangeError"), RangeError = global.RangeError;
  const e = more(function ReferenceError(message, options = undefined) { return setup(made(new.target, ReferenceError, e), message, options); }, "ReferenceError"), ReferenceError = global.ReferenceError;
  const s = more(function SyntaxError(message, options = undefined) { return setup(made(new.target, SyntaxError, s), message, options); }, "SyntaxError"), SyntaxError = global.SyntaxError;
  const u = more(function URIError(message, options = undefined) { return setup(made(new.target, URIError, u), message, options); }, "URIError"), URIError = global.URIError;
  const v = more(function EvalError(message, options = undefined) { return setup(made(new.target, EvalError, v), message, options); }, "EvalError"), EvalError = global.EvalError;
  const a = more(function AggregateError(errors, message, options = undefined) {
    const o = setup(made(new.target, AggregateError, a), message, options);
    define(o, "errors", [...errors]);
    return o;
  }, "AggregateError"), AggregateError = global.AggregateError;
}

// Objects

const toDesc = (v, flags) => ({ value: v, writable: true, enumerable: true, configurable: true });
const defineAll = (o, props) => {
  const from = $.toObject(props), keys = $.keys(from, 0), list = [];
  for (let i = 0; i < keys.length; i++) if ($.shown(from, keys[i])) { const d = from[keys[i]]; needObj(d); $.dense(list); list[i] = [keys[i], normal(d)]; }
  for (let i = 0; i < keys.length; i++) if (i in list && !$.define(o, list[i][0], list[i][1])) fail("Cannot redefine property: " + $.toStr(typeof list[i][0] === "symbol" ? "Symbol()" : list[i][0]));
  return o;
};
// Reads a description once, so that defining it later runs no code.
const normal = (d) => {
  const n = $.create(null);
  if ("enumerable" in d) n.enumerable = !!d.enumerable;
  if ("configurable" in d) n.configurable = !!d.configurable;
  if ("value" in d) n.value = d.value;
  if ("writable" in d) n.writable = !!d.writable;
  if ("get" in d) { n.get = d.get; if (n.get !== undefined) needFn(n.get); }
  if ("set" in d) { n.set = d.set; if (n.set !== undefined) needFn(n.set); }
  if (("get" in n || "set" in n) && ("value" in n || "writable" in n)) fail("Invalid property descriptor. Cannot both specify accessors and a value or writable attribute");
  return n;
};
const showKey = (k) => typeof k === "symbol" ? "Symbol(" + ($.symDesc(k) ?? "") + ")" : k;
const mustDefine = (o, k, d) => { if (!$.define(o, k, d)) fail("Cannot redefine property: " + showKey(k)); };
const isLocked = (o, frozen) => {
  if (!isObj(o)) return true;
  if ($.extensible(o)) return false;
  for (const k of ArrayPrototype_values($.keys(o, 0))) {
    const d = $.getOwn(o, k);
    if (d !== undefined && (d.configurable || (frozen && d.writable))) return false;
  }
  return true;
};
const lock = (o, frozen) => {
  if (!isObj(o)) return o;
  if (!$.fix(o)) fail("Cannot prevent extensions");
  const keys = $.keys(o, 0);
  for (let i = 0; i < keys.length; i++) {
    let d = { configurable: false };
    if (frozen) {
      const now = $.getOwn(o, keys[i]);
      if (now === undefined) continue;
      if ("writable" in now) d = { configurable: false, writable: false };
    }
    mustDefine(o, keys[i], d);
  }
  return o;
};
// Walks a list without looking up anything a program may have changed.
const ArrayPrototype_values = (list) => ({ __proto__: null, [iterator]() { let i = 0; return { __proto__: null, next: () => i < list.length ? { value: list[i++], done: false } : { value: undefined, done: true } }; } });
const eachEntry = (from, f) => {
  if (from === undefined || from === null) fail("undefined is not iterable");
  for (const e of from) { if (!isObj(e)) fail("Iterator value " + (typeof e === "symbol" ? "Symbol()" : e) + " is not an entry object"); f(e[0], e[1]); }
};
const groups = (items, f, key) => {
  if (items === undefined || items === null) fail("undefined is not iterable");
  needFn(f);
  const list = [];
  let i = 0;
  for (const v of items) {
    const k = key(f(v, i++));
    let found = false;
    for (let j = 0; j < list.length; j++) if ($.sameZero(list[j][0], k)) { $.put(list[j][1], list[j][1].length, v); found = true; break; }
    if (!found) $.put(list, list.length, [k, [v]]);
  }
  return list;
};

function Object(value) {
  if (new.target !== undefined && new.target !== Object) return $.become($.create(protoFrom(new.target, ObjectPrototype)), "Object");
  return value === undefined || value === null ? {} : $.toObject(value);
}
const protoFrom = (target, other) => { const p = target.prototype; return isObj(p) ? p : other; };
ctor(Object, ObjectPrototype, {
  assign(target, source) {
    const to = $.toObject(target);
    for (let i = 1; i < arguments.length; i++) {
      const s = arguments[i];
      if (s === undefined || s === null) continue;
      const from = $.toObject(s), keys = $.keys(from, 0);
      for (let j = 0; j < keys.length; j++) if ($.shown(from, keys[j])) to[keys[j]] = from[keys[j]];
    }
    return to;
  },
  getOwnPropertyDescriptor(o, k) { return $.getOwn($.toObject(o), k); },
  getOwnPropertyDescriptors(v) {
    const o = $.toObject(v), out = {}, keys = $.keys(o, 0);
    for (let i = 0; i < keys.length; i++) { const d = $.getOwn(o, keys[i]); if (d !== undefined) $.put(out, keys[i], d); }
    return out;
  },
  getOwnPropertyNames(o) { return $.keys($.toObject(o), 1); },
  getOwnPropertySymbols(o) { return $.keys($.toObject(o), 2); },
  hasOwn(v, k) { const o = $.toObject(v); return $.hasOwn(o, $.toKey(k)); },
  is: $["Object.is"],
  preventExtensions(o) { if (isObj(o) && !$.fix(o)) fail("Cannot prevent extensions"); return o; },
  seal(o) { return lock(o, false); },
  create(proto, props) {
    if (!isObj(proto) && proto !== null) fail("Object prototype may only be an Object or null: " + (typeof proto === "symbol" ? "Symbol()" : proto));
    const o = $.create(proto);
    return props === undefined ? o : defineAll(o, props);
  },
  defineProperties(o, props) { return defineAll(needObj(o), props); },
  defineProperty(o, k, d) { if (!isObj(o)) fail("Object.defineProperty called on non-object"); const key = $.toKey(k); mustDefine(o, key, needObj(d)); return o; },
  freeze(o) { return lock(o, true); },
  getPrototypeOf(o) { return $.getProto($.toObject(o)); },
  setPrototypeOf(o, proto) {
    if (o === undefined || o === null) fail("Object.setPrototypeOf called on null or undefined");
    if (!isObj(proto) && proto !== null) fail("Object prototype may only be an Object or null: " + (typeof proto === "symbol" ? "Symbol()" : proto));
    if (isObj(o) && !$.setProto(o, proto)) fail("Cannot set prototype of this object");
    return o;
  },
  isExtensible(o) { return isObj(o) && $.extensible(o); },
  isFrozen(o) { return isLocked(o, true); },
  isSealed(o) { return isLocked(o, false); },
  keys(o) { return $.keys($.toObject(o), 3); },
  entries(v) {
    const o = $.toObject(v), keys = $.keys(o, 1), out = [];
    for (let i = 0; i < keys.length; i++) if ($.shown(o, keys[i])) $.put(out, out.length, [keys[i], o[keys[i]]]);
    return out;
  },
  fromEntries(from) { const o = {}; eachEntry(from, (k, v) => { $.put(o, $.toKey(k), v); }); return o; },
  values(v) {
    const o = $.toObject(v), keys = $.keys(o, 1), out = [];
    for (let i = 0; i < keys.length; i++) if ($.shown(o, keys[i])) $.put(out, out.length, o[keys[i]]);
    return out;
  },
  groupBy(items, f) {
    const out = $.create(null), list = groups(items, f, $.toKey);
    for (let i = 0; i < list.length; i++) $.put(out, list[i][0], list[i][1]);
    return out;
  },
});
const legacy = (o, k, d) => { needFn(d.get ?? d.set); mustDefine($.toObject(o), $.toKey(k), { __proto__: null, enumerable: true, configurable: true, ...d }); };
const lookup = (v, k, which) => {
  let o = $.toObject(v); k = $.toKey(k);
  while (o !== null) { const d = $.getOwn(o, k); if (d !== undefined) return d[which]; o = $.getProto(o); }
};
const builtinTag = (v) => {
  if (v === undefined) return "[object Undefined]";
  if (v === null) return "[object Null]";
  const o = $.toObject(v), kind = $.kind(o);
  const base = isArray(o) ? "Array" : typeof o === "function" ? "Function" : kind === "Arguments" || kind === "Error" || kind === "Boolean" || kind === "Number" || kind === "String" || kind === "Date" || kind === "RegExp" ? kind : "Object";
  const tag = o[toStringTag];
  return "[object " + (typeof tag === "string" ? tag : base) + "]";
};
$.methods(ObjectPrototype, {
  __defineGetter__(k, get) { legacy(this, k, { get }); },
  __defineSetter__(k, set) { legacy(this, k, { set }); },
  hasOwnProperty(k) { const key = $.toKey(k); return $.hasOwn($.toObject(this), key); },
  __lookupGetter__(k) { return lookup(this, k, "get"); },
  __lookupSetter__(k) { return lookup(this, k, "set"); },
  isPrototypeOf(v) {
    if (!isObj(v)) return false;
    const o = $.toObject(this);
    while ((v = $.getProto(v)) !== null) if (v === o) return true;
    return false;
  },
  propertyIsEnumerable(k) { const key = $.toKey(k); return $.shown($.toObject(this), key); },
  toString() { return builtinTag(this); },
  valueOf() { return $.toObject(this); },
  toLocaleString() { return this.toString(); },
  get __proto__() { return $.getProto($.toObject(this)); },
  set __proto__(p) {
    if (this === undefined || this === null) fail("Object.prototype.__proto__ called on null or undefined");
    if ((isObj(p) || p === null) && isObj(this) && !$.setProto(this, p)) fail("Cannot set prototype of this object");
  },
});
const isArray = (o) => {
  while ($.kind(o) === "Proxy") { o = $.inner(o); if (o === null) fail("Cannot perform 'IsArray' on a proxy that has been revoked"); }
  return $.kind(o) === "Array";
};

// Functions

$.become(FunctionPrototype, "Object");
const FunctionProto = FunctionPrototype;
function Function(...args) { return withProto($.makeFunction(0, args), new.target, Function); }
const withProto = (f, target, self) => { if (target !== undefined && target !== self) { const p = target.prototype; if (isObj(p)) $.setProto(f, p); } return f; };
ctor(Function, FunctionPrototype);
const listOf = (v) => {
  if (v === undefined || v === null) return [];
  if (!isObj(v)) fail("CreateListFromArrayLike called on non-object");
  if ($.dense(v)) return $.fastSlice(v, 0, v.length);
  const n = $.len(v), out = [];
  for (let i = 0; i < n; i++) $.put(out, i, v[i]);
  return out;
};
$.methods(FunctionPrototype, {
  apply(self, args) { if (!$.isFn(this)) fail("Function.prototype.apply was called on something that is not a function"); return $.call(this, self, ...listOf(args)); },
  bind(self) {
    if (!$.isFn(this)) fail("Bind must be called on a function");
    const f = $.bind(this, self, arguments.length > 1 ? sliceArgs(arguments, 1) : undefined);
    let n = 0;
    if ($.hasOwn(this, "length")) { const l = this.length; if (typeof l === "number") { n = l === Infinity ? l : l === -Infinity ? 0 : $.toInt(l) - (arguments.length > 1 ? arguments.length - 1 : 0); if (n < 0) n = 0; } }
    define(f, "length", n, 4);
    const name = this.name;
    define(f, "name", "bound " + (typeof name === "string" ? name : ""), 4);
    return f;
  },
  call(self) { if (!$.isFn(this)) fail("Function.prototype.call was called on something that is not a function"); const f = this; return arguments.length < 2 ? $.call(f, self) : $.call(f, self, ...sliceArgs(arguments, 1)); },
  toString() { return $.fnText(this); },
});
define(FunctionPrototype, hasInstance, { [hasInstance](v) { return $.isFn(this) ? ordinaryInstance(v, this) : false; } }[hasInstance], 0);
const ordinaryInstance = (v, c) => {
  const kind = $.boundTo(c);
  if (kind !== undefined) return v instanceof kind;
  if (!isObj(v)) return false;
  const p = c.prototype;
  if (!isObj(p)) fail("Function has non-object prototype in instanceof check");
  while ((v = $.getProto(v)) !== null) if (v === p) return true;
  return false;
};
const sliceArgs = (a, from) => { const out = []; for (let i = from; i < a.length; i++) $.put(out, i - from, a[i]); return out; };
{
  const thrower = function () { fail("'caller', 'callee', and 'arguments' properties may not be accessed on strict mode functions or the arguments objects for calls to them"); };
  define(thrower, "name", "", 0); define(thrower, "length", 0, 0); $.delete(thrower, "prototype"); $.fix(thrower);
  $.intrinsic("thrower", thrower);
  mustDefine(FunctionPrototype, "caller", { get: thrower, set: thrower, configurable: true, enumerable: false });
  mustDefine(FunctionPrototype, "arguments", { get: thrower, set: thrower, configurable: true, enumerable: false });
}

// Symbols

function Symbol(description = undefined) { if (new.target !== undefined) fail("Symbol is not a constructor"); return $.symbol(description); }
ctor(Symbol, {});
{
  const names = ["iterator", "asyncIterator", "hasInstance", "toPrimitive", "toStringTag", "species", "isConcatSpreadable", "unscopables", "match", "matchAll", "replace", "search", "split"];
  for (let i = 0; i < names.length; i++) define(Symbol, names[i], $.wellKnown(i), 0);
}
$.natives(Symbol, "Symbol.");
$.methods(Symbol.prototype, {
  toString() { return showKey($.primitive(this, "Symbol")); },
  valueOf() { return $.primitive(this, "Symbol"); },
  get description() { return $.symDesc($.primitive(this, "Symbol")); },
});
$.methods(Symbol.prototype, { [toPrimitive](hint) { return $.primitive(this, "Symbol"); } }, 4);
Name(Symbol.prototype, "Symbol");
$.intrinsic("symbol", Symbol.prototype);

// Iterators

const IteratorPrototype = {};
$.methods(IteratorPrototype, { [iterator]() { return this; } });
$.intrinsic("iterator", IteratorPrototype);
const AsyncIteratorPrototype = {};
$.methods(AsyncIteratorPrototype, { [asyncIterator]() { return this; } });
$.intrinsic("asyncIterator", AsyncIteratorPrototype);
const iterProto = (name, tag) => { const p = $.create(IteratorPrototype); $.natives(p, name + "."); Name(p, tag); return p; };
const ArrayIteratorPrototype = iterProto("ArrayIterator", "Array Iterator");
$.intrinsic("arrayIterator", ArrayIteratorPrototype);
$.intrinsic("arrayNext", ArrayIteratorPrototype.next);
$.intrinsic("textIterator", iterProto("StringIterator", "String Iterator"));

function Iterator() { if (new.target === undefined || new.target === Iterator) fail("Abstract class Iterator not directly constructable"); return $.create(protoFrom(new.target, IteratorPrototype)); }
const direct = (o) => ({ __proto__: null, it: needObj(o), next: o.next });
const step = (d) => { const r = $.call(d.next, d.it); if (!isObj(r)) fail("Iterator result " + (typeof r === "symbol" ? "Symbol()" : r) + " is not an object"); return r; };
const closeIt = (it) => { const f = method(it, "return"); if (f !== undefined && !isObj($.call(f, it))) fail("Iterator result is not an object"); };
const abandon = (it, e) => { try { const f = method(it, "return"); if (f !== undefined) $.call(f, it); } catch { } throw e; };
const helperState = new_weak();
function new_weak() { return $.become({}, "WeakMap"); }
const HelperPrototype = $.create(IteratorPrototype), WrapPrototype = $.create(IteratorPrototype);
const running = (o) => { const s = $.tableHas(helperState, "WeakMap", o, 1); if (s === undefined || !isObj(o)) fail("Iterator helper method called on incompatible receiver"); return s; };
$.methods(HelperPrototype, {
  next() { const s = running(this); return $.call($["Generator.next"], s.gen); },
  return() {
    const s = running(this);
    if (!s.started && !s.done) { s.done = true; $.call($["Generator.return"], s.gen); closeIt(s.under.it); return { value: undefined, done: true }; }
    return $.call($["Generator.return"], s.gen);
  },
});
Name(HelperPrototype, "Iterator Helper");
const helper = (under, body) => {
  const o = $.create(HelperPrototype), s = { __proto__: null, gen: undefined, under, started: false, done: false };
  s.gen = (function* () { s.started = true; let ok = false; try { yield* bodyOf(body); ok = true; } finally { s.done = true; if (!ok && !under.over) closeQuietly(under); } })();
  $.tableAdd(helperState, "WeakMap", o, s);
  return o;
};
const bodyOf = (body) => body();
const closeQuietly = (under) => { under.over = true; closeIt(under.it); };
const failing = (under, f) => { try { return f(); } catch (e) { under.over = true; abandon(under.it, e); } };
const pull = (under) => { let r; try { r = step(under); if (r.done) { under.over = true; return undefined; } } catch (e) { under.over = true; throw e; } return r; };
const valueIn = (under, r) => { try { return r.value; } catch (e) { under.over = true; throw e; } };
const countOf = (under, n) => {
  let v; try { v = $.toNum(n); } catch (e) { abandon(under, e); }
  if (v !== v) abandon(under, $.range(n + " must be positive"));
  v = $.toInt(v); if (v < 0) abandon(under, $.range(n + " must be positive")); return v;
};
const fnOr = (it, f) => { if (!$.isFn(f)) abandon(it, $.type("The callback is not a function")); return f; };
const flattenable = (v, strings) => {
  if (!isObj(v) && !(strings && typeof v === "string")) fail("Value is not an object");
  const f = method(v, iterator);
  const it = f === undefined ? v : $.call(f, v);
  return direct(needObj(it));
};
$.methods(IteratorPrototype, {
  reduce(f) {
    needObj(this); fnOr(this, f);
    const u = direct(this); let acc, i = 0;
    if (arguments.length > 1) acc = arguments[1]; else { const r = step(u); if (r.done) fail("Reduce of a done iterator with no initial value"); acc = r.value; i = 1; }
    for (let r; !(r = step(u)).done;) { const v = r.value; try { acc = $.call(f, undefined, acc, v, i++); } catch (e) { abandon(u.it, e); } }
    return acc;
  },
  toArray() { const u = direct(this), out = []; for (let r; !(r = step(u)).done;) $.put(out, out.length, r.value); return out; },
  forEach(f) { needObj(this); fnOr(this, f); const u = direct(this); let i = 0; for (let r; !(r = step(u)).done;) { const v = r.value; try { $.call(f, undefined, v, i++); } catch (e) { abandon(u.it, e); } } },
  some(f) { needObj(this); fnOr(this, f); const u = direct(this); let i = 0; for (let r; !(r = step(u)).done;) { const v = r.value; let y; try { y = $.call(f, undefined, v, i++); } catch (e) { abandon(u.it, e); } if (y) { closeIt(u.it); return true; } } return false; },
  every(f) { needObj(this); fnOr(this, f); const u = direct(this); let i = 0; for (let r; !(r = step(u)).done;) { const v = r.value; let y; try { y = $.call(f, undefined, v, i++); } catch (e) { abandon(u.it, e); } if (!y) { closeIt(u.it); return false; } } return true; },
  find(f) { needObj(this); fnOr(this, f); const u = direct(this); let i = 0; for (let r; !(r = step(u)).done;) { const v = r.value; let y; try { y = $.call(f, undefined, v, i++); } catch (e) { abandon(u.it, e); } if (y) { closeIt(u.it); return v; } } },
  map(f) { needObj(this); fnOr(this, f); const u = direct(this); return helper(u, function* () { let i = 0; for (let r; (r = pull(u));) { const v = valueIn(u, r); yield failing(u, () => $.call(f, undefined, v, i++)); } }); },
  filter(f) { needObj(this); fnOr(this, f); const u = direct(this); return helper(u, function* () { let i = 0; for (let r; (r = pull(u));) { const v = valueIn(u, r); if (failing(u, () => $.call(f, undefined, v, i++))) yield v; } }); },
  take(n) { needObj(this); let left = countOf(this, n); const u = direct(this); return helper(u, function* () { for (; ;) { if (left === 0) { u.over = true; closeIt(u.it); return; } left--; const r = pull(u); if (!r) return; yield valueIn(u, r); } }); },
  drop(n) { needObj(this); let left = countOf(this, n); const u = direct(this); return helper(u, function* () { for (; left > 0; left--) if (!pull(u)) return; for (let r; (r = pull(u));) yield valueIn(u, r); }); },
  flatMap(f) {
    needObj(this); fnOr(this, f); const u = direct(this);
    return helper(u, function* () {
      let i = 0;
      for (let r; (r = pull(u));) {
        const v = valueIn(u, r), inner = failing(u, () => flattenable($.call(f, undefined, v, i++), false));
        let ended = false;
        try {
          for (; ;) { let q; try { q = step(inner); if (q.done) { ended = true; break; } q = q.value; } catch (e) { ended = true; u.over = true; abandon(u.it, e); } yield q; }
        } finally { if (!ended) { try { closeIt(inner.it); } catch (e) { u.over = true; abandon(u.it, e); } } }
      }
    });
  },
});
const oddSetter = (home, key) => function (v) { needObj(this); if (this === home) fail("Cannot assign to this property"); if ($.hasOwn(this, key)) this[key] = v; else $.put(this, key, v); };
{
  const accessor = (k, v) => { const get = function () { return v; }, set = oddSetter(IteratorPrototype, k); const n = typeof k === "symbol" ? "[Symbol.toStringTag]" : k; define(get, "name", "get " + n, 4); define(set, "name", "set " + n, 4); $.delete(get, "prototype"); $.delete(set, "prototype"); mustDefine(IteratorPrototype, k, { get, set, enumerable: false, configurable: true }); };
  ctor(Iterator, IteratorPrototype, {
    from(v) {
      const u = flattenable(v, true);
      if (ordinaryInstance(u.it, Iterator)) return u.it;
      const w = $.create(WrapPrototype); $.tableAdd(helperState, "WeakMap", w, u); return w;
    },
  });
  accessor(toStringTag, "Iterator"); accessor("constructor", Iterator);
}
$.methods(WrapPrototype, {
  next() { const u = running(this); return $.call(u.next, u.it); },
  return() { const u = running(this), f = u.it.return; return f === undefined ? { value: undefined, done: true } : $.call(f, u.it); },
});

// Generators and async functions

{
  const GeneratorFunctionPrototype = $.create(FunctionPrototype), GeneratorPrototype = $.create(IteratorPrototype);
  const AsyncGeneratorFunctionPrototype = $.create(FunctionPrototype), AsyncGeneratorPrototype = $.create(AsyncIteratorPrototype), AsyncFunctionPrototype = $.create(FunctionPrototype);
  const maker = (f, how, proto) => { $.setProto(f, Function); $.fixed(f, proto); define(proto, "constructor", f, 4); Name(proto, f.name); };
  maker(function GeneratorFunction(p) { return withProto($.makeFunction(1, sliceArgs(arguments, 0)), new.target); }, 1, GeneratorFunctionPrototype);
  maker(function AsyncFunction(p) { return withProto($.makeFunction(2, sliceArgs(arguments, 0)), new.target); }, 2, AsyncFunctionPrototype);
  maker(function AsyncGeneratorFunction(p) { return withProto($.makeFunction(3, sliceArgs(arguments, 0)), new.target); }, 3, AsyncGeneratorFunctionPrototype);
  define(GeneratorFunctionPrototype, "prototype", GeneratorPrototype, 4); define(GeneratorPrototype, "constructor", GeneratorFunctionPrototype, 4);
  define(AsyncGeneratorFunctionPrototype, "prototype", AsyncGeneratorPrototype, 4); define(AsyncGeneratorPrototype, "constructor", AsyncGeneratorFunctionPrototype, 4);
  $.natives(GeneratorPrototype, "Generator."); Name(GeneratorPrototype, "Generator");
  $.natives(AsyncGeneratorPrototype, "AsyncGenerator."); Name(AsyncGeneratorPrototype, "AsyncGenerator");
  $.intrinsic("generator", GeneratorPrototype); $.intrinsic("asyncGenerator", AsyncGeneratorPrototype);
  $.intrinsic("genFunction", GeneratorFunctionPrototype); $.intrinsic("asyncFunction", AsyncFunctionPrototype); $.intrinsic("asyncGenFunction", AsyncGeneratorFunctionPrototype);
}

// Arrays

const newArray = (n) => { if (n > 4294967295) throw $.range("Invalid array length"); const a = []; a.length = n; return a; };
const arrayLike = (o, n) => {
  if (!isArray(o)) return newArray(n);
  let c = o.constructor;
  if (c === Array) return newArray(n);
  if (isObj(c)) { c = c[species]; if (c === null) c = undefined; }
  if (c === undefined) return newArray(n);
  if (!$.isCtor(c)) fail("object.constructor[Symbol.species] is not a constructor");
  return new c(n);
};
const place = (v, n, other) => { if (v === undefined) return other; v = $.toInt(v); return v < 0 ? (n + v < 0 ? 0 : n + v) : v > n ? n : v; };
const drop = (o, k) => { if (!$.delete(o, k)) fail("Cannot delete property '" + k + "'"); };
function Array(n = undefined) {
  const p = new.target === undefined || new.target === Array ? undefined : protoFrom(new.target, ArrayPrototype);
  let a = [];
  if (p !== undefined) $.setProto(a, p);
  if (arguments.length === 1) {
    if (typeof n === "number") a.length = n; else a = $.put(a, 0, n);
  } else for (let i = 0; i < arguments.length; i++) $.put(a, i, arguments[i]);
  return a;
}
define(Array, "length", 1, 4);
ctor(Array, ArrayPrototype, {
  isArray(v) { return isObj(v) && isArray(v); },
  from(items, f = undefined, self = undefined) {
    const C = this;
    if (f !== undefined) needFn(f);
    const using = items === undefined || items === null ? fail("undefined is not iterable") : method(items, iterator);
    if (using !== undefined) {
      const a = $.isCtor(C) ? new C() : [];
      let i = 0;
      const it = $.call(using, items); needObj(it);
      const u = direct(it);
      for (; ;) {
        const r = step(u);
        if (r.done) break;
        let v = r.value;
        try { if (f !== undefined) v = $.call(f, self, v, i); $.put(a, i, v); } catch (e) { abandon(it, e); }
        i++;
      }
      a.length = i;
      return a;
    }
    const o = $.toObject(items), n = $.len(o), a = $.isCtor(C) ? new C(n) : newArray(n);
    for (let i = 0; i < n; i++) $.put(a, i, f === undefined ? o[i] : $.call(f, self, o[i], i));
    a.length = n;
    return a;
  },
  of() {
    const n = arguments.length, a = $.isCtor(this) ? new this(n) : newArray(n);
    for (let i = 0; i < n; i++) $.put(a, i, arguments[i]);
    a.length = n;
    return a;
  },
  async fromAsync(items, f = undefined, self = undefined) {
    const C = this;
    if (f !== undefined) needFn(f);
    const a1 = method(items, asyncIterator), a2 = a1 === undefined ? method(items, iterator) : undefined;
    if (a1 !== undefined || a2 !== undefined) {
      const a = $.isCtor(C) ? new C() : [];
      let i = 0;
      for await (let v of { [asyncIterator]: a1 === undefined ? undefined : () => $.call(a1, items), [iterator]: () => $.call(a2, items) }) { if (f !== undefined) v = await $.call(f, self, v, i); $.put(a, i++, v); }
      a.length = i;
      return a;
    }
    const o = $.toObject(items), n = $.len(o), a = $.isCtor(C) ? new C(n) : newArray(n);
    for (let i = 0; i < n; i++) { let v = await o[i]; if (f !== undefined) v = await $.call(f, self, v, i); $.put(a, i, v); }
    a.length = n;
    return a;
  },
});
const speciesGetter = (C) => $.methods(C, { get [species]() { return this; } });
speciesGetter(Array);
const flatten = (to, at, o, n, depth, f, self) => {
  for (let i = 0; i < n; i++) if (i in o) {
    let v = o[i];
    if (f !== undefined) v = $.call(f, self, v, i, o);
    if (depth > 0 && isObj(v) && isArray(v)) at = flatten(to, at, v, $.len(v), depth - 1); else { if (at >= 9007199254740991) fail("Too long"); $.put(to, at++, v); }
  }
  return at;
};
const mergeSort = (a, less) => {
  // Insertion for short runs, then merge pairs of runs.
  const n = a.length;
  for (let lo = 0; lo < n; lo += 8) for (let i = lo + 1; i < n && i < lo + 8; i++) { const v = a[i]; let j = i; while (j > lo && less(v, a[j - 1])) { a[j] = a[j - 1]; j--; } a[j] = v; }
  let from = a, to = $.fastSlice(a, 0, n);
  for (let w = 8; w < n; w *= 2) {
    for (let lo = 0; lo < n; lo += 2 * w) {
      const mid = lo + w < n ? lo + w : n, hi = lo + 2 * w < n ? lo + 2 * w : n;
      let i = lo, j = mid, k = lo;
      while (i < mid && j < hi) to[k++] = less(from[j], from[i]) ? from[j++] : from[i++];
      while (i < mid) to[k++] = from[i++];
      while (j < hi) to[k++] = from[j++];
    }
    const t = from; from = to; to = t;
  }
  return from;
};
const sorted = (list, by) => {
  let holes = 0; const items = [];
  for (let i = 0; i < list.length; i++) if (list[i] === undefined) holes++; else $.put(items, items.length, list[i]);
  let out;
  if (by !== undefined) out = mergeSort(items, (a, b) => $.toNum($.call(by, undefined, a, b)) < 0);
  else {
    const pairs = [];
    for (let i = 0; i < items.length; i++) $.put(pairs, i, [$.toStr(items[i]), items[i]]);
    out = mergeSort(pairs, (a, b) => $.strLess(a[0], b[0]));
    for (let i = 0; i < out.length; i++) out[i] = out[i][1];
  }
  for (; holes > 0; holes--) $.put(out, out.length, undefined);
  return out;
};
const needOrder = (by) => { if (by !== undefined && !$.isFn(by)) fail("The comparison function must be either a function or undefined"); };
$.natives(ArrayPrototype, "Array.");
$.methods(ArrayPrototype, {
  at(i) { const o = $.toObject(this), n = $.len(o); i = $.toInt(i); if (i < 0) i += n; return i < 0 || i >= n ? undefined : o[i]; },
  concat(item) {
    const o = $.toObject(this), a = arrayLike(o, 0);
    let n = 0;
    for (let i = -1; i < arguments.length; i++) {
      const e = i < 0 ? o : arguments[i];
      let spread = false;
      if (isObj(e)) { const s = e[spreadable]; spread = s === undefined ? isArray(e) : !!s; }
      if (spread) {
        const len = $.len(e);
        if (n + len > 9007199254740991) fail("Too long");
        for (let k = 0; k < len; k++, n++) if (k in e) $.put(a, n, e[k]);
      } else { if (n >= 9007199254740991) fail("Too long"); $.put(a, n++, e); }
    }
    a.length = n;
    return a;
  },
  copyWithin(target, start, end = undefined) {
    const o = $.toObject(this), n = $.len(o);
    let to = place(target, n, 0), from = place(start, n, 0), count = place(end, n, n) - from, d = 1;
    if (count > n - to) count = n - to;
    if (from < to && to < from + count) { d = -1; from += count - 1; to += count - 1; }
    for (; count > 0; count--, from += d, to += d) if (from in o) o[to] = o[from]; else drop(o, to);
    return o;
  },
  fill(v, start = undefined, end = undefined) { const o = $.toObject(this), n = $.len(o), to0 = place(start, n, 0), to = place(end, n, n); for (let i = to0; i < to; i++) o[i] = v; return o; },
  find(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = 0; i < n; i++) { const v = o[i]; if ($.call(f, self, v, i, o)) return v; } },
  findIndex(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = 0; i < n; i++) if ($.call(f, self, o[i], i, o)) return i; return -1; },
  findLast(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = n - 1; i >= 0; i--) { const v = o[i]; if ($.call(f, self, v, i, o)) return v; } },
  findLastIndex(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = n - 1; i >= 0; i--) if ($.call(f, self, o[i], i, o)) return i; return -1; },
  lastIndexOf(v) {
    const o = $.toObject(this), n = $.len(o);
    if (n === 0) return -1;
    let i = arguments.length > 1 ? $.toInt(arguments[1]) : n - 1;
    i = i >= 0 ? (i < n - 1 ? i : n - 1) : n + i;
    for (; i >= 0; i--) if (i in o && o[i] === v) return i;
    return -1;
  },
  reverse() {
    const o = $.toObject(this), n = $.len(o);
    for (let i = 0, j = n - 1; i < j; i++, j--) {
      const a = i in o, x = a ? o[i] : undefined, b = j in o, y = b ? o[j] : undefined;
      if (b) o[i] = y; else if (a) drop(o, i);
      if (a) o[j] = x; else if (b) drop(o, j);
    }
    return o;
  },
  slice(start, end) {
    const o = $.toObject(this), n = $.len(o), from = place(start, n, 0), to = place(end, n, n), count = to > from ? to - from : 0;
    if ($.dense(o) && o.constructor === Array && $.len(o) === n) return $.fastSlice(o, from, to);
    const a = arrayLike(o, count);
    let k = 0;
    for (let i = from; i < to; i++, k++) if (i in o) $.put(a, k, o[i]);
    a.length = k;
    return a;
  },
  sort(by) {
    needOrder(by);
    const o = $.toObject(this), n = $.len(o), list = [];
    for (let i = 0; i < n; i++) if (i in o) $.put(list, list.length, o[i]);
    const out = sorted(list, by);
    let i = 0;
    for (; i < out.length; i++) o[i] = out[i];
    for (; i < n; i++) if (i in o) drop(o, i);
    return o;
  },
  splice(start, count) {
    const o = $.toObject(this), n = $.len(o), from = place(start, n, 0), more = arguments.length > 2 ? arguments.length - 2 : 0;
    let cut = 0;
    if (arguments.length === 1) cut = n - from; else if (arguments.length > 1) { cut = $.toInt(count); cut = cut < 0 ? 0 : cut > n - from ? n - from : cut; }
    if (n + more - cut > 9007199254740991) fail("Too long");
    const a = arrayLike(o, cut);
    for (let i = 0; i < cut; i++) if (from + i in o) $.put(a, i, o[from + i]);
    a.length = cut;
    if (more < cut) {
      for (let i = from; i < n - cut; i++) if (i + cut in o) o[i + more] = o[i + cut]; else drop(o, i + more);
      if ($.dense(o)) o.length = n - cut + more; else for (let i = n; i > n - cut + more; i--) drop(o, i - 1);
    } else if (more > cut) for (let i = n - cut; i > from; i--) if (i + cut - 1 in o) o[i + more - 1] = o[i + cut - 1]; else drop(o, i + more - 1);
    for (let i = 0; i < more; i++) o[from + i] = arguments[i + 2];
    o.length = n - cut + more;
    return a;
  },
  includes(v, from = undefined) { const o = $.toObject(this), n = $.len(o); if (n === 0) return false; for (let i = place(from, n, 0); i < n; i++) if ($.sameZero(o[i], v)) return true; return false; },
  indexOf(v, from = undefined) { const o = $.toObject(this), n = $.len(o); if (n === 0) return -1; let i = place(from, n, 0); if ($.dense(o)) return $.fastFind(o, v, i); for (; i < n; i++) if (i in o && o[i] === v) return i; return -1; },
  keys() { return $.arrayIter($.toObject(this), 0); },
  entries() { return $.arrayIter($.toObject(this), 2); },
  forEach(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = 0; i < n; i++) if (i in o) $.call(f, self, o[i], i, o); },
  filter(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); const a = arrayLike(o, 0); let k = 0; for (let i = 0; i < n; i++) if (i in o) { const v = o[i]; if ($.call(f, self, v, i, o)) $.put(a, k++, v); } return a; },
  flat(depth = undefined) { const o = $.toObject(this), n = $.len(o), d = depth === undefined ? 1 : $.toInt(depth), a = arrayLike(o, 0); flatten(a, 0, o, n, d); return a; },
  flatMap(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); const a = arrayLike(o, 0); flatten(a, 0, o, n, 1, f, self); return a; },
  map(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); const a = arrayLike(o, n); for (let i = 0; i < n; i++) if (i in o) $.put(a, i, $.call(f, self, o[i], i, o)); return a; },
  every(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = 0; i < n; i++) if (i in o && !$.call(f, self, o[i], i, o)) return false; return true; },
  some(f, self = undefined) { const o = $.toObject(this), n = $.len(o); needFn(f); for (let i = 0; i < n; i++) if (i in o && $.call(f, self, o[i], i, o)) return true; return false; },
  reduce(f) {
    const o = $.toObject(this), n = $.len(o); needFn(f);
    let i = 0, acc;
    if (arguments.length > 1) acc = arguments[1]; else { while (i < n && !(i in o)) i++; if (i >= n) fail("Reduce of empty array with no initial value"); acc = o[i++]; }
    for (; i < n; i++) if (i in o) acc = $.call(f, undefined, acc, o[i], i, o);
    return acc;
  },
  reduceRight(f) {
    const o = $.toObject(this), n = $.len(o); needFn(f);
    let i = n - 1, acc;
    if (arguments.length > 1) acc = arguments[1]; else { while (i >= 0 && !(i in o)) i--; if (i < 0) fail("Reduce of empty array with no initial value"); acc = o[i--]; }
    for (; i >= 0; i--) if (i in o) acc = $.call(f, undefined, acc, o[i], i, o);
    return acc;
  },
  toLocaleString() { const o = $.toObject(this), n = $.len(o); let s = ""; for (let i = 0; i < n; i++) { if (i > 0) s += ","; const v = o[i]; if (v !== undefined && v !== null) s += $.toStr(v.toLocaleString()); } return s; },
  toReversed() { const o = $.toObject(this), n = $.len(o), a = newArray(n); for (let i = 0; i < n; i++) $.put(a, i, o[n - 1 - i]); return a; },
  toSorted(by) { needOrder(by); const o = $.toObject(this), n = $.len(o), list = newArray(n); for (let i = 0; i < n; i++) $.put(list, i, o[i]); return sorted(list, by); },
  toSpliced(start, skip) {
    const o = $.toObject(this), n = $.len(o), from = place(start, n, 0), more = arguments.length > 2 ? arguments.length - 2 : 0;
    let cut = 0;
    if (arguments.length === 1) cut = n - from; else if (arguments.length > 1) { cut = $.toInt(skip); cut = cut < 0 ? 0 : cut > n - from ? n - from : cut; }
    if (n + more - cut > 9007199254740991) fail("Too long");
    const a = newArray(n + more - cut);
    let k = 0;
    for (let i = 0; i < from; i++) $.put(a, k++, o[i]);
    for (let i = 0; i < more; i++) $.put(a, k++, arguments[i + 2]);
    for (let i = from + cut; i < n; i++) $.put(a, k++, o[i]);
    return a;
  },
  toString() { const o = $.toObject(this), f = o.join; return $.isFn(f) ? $.call(f, o) : builtinTag(o); },
  values() { return $.arrayIter($.toObject(this), 1); },
  with(at, v) { const o = $.toObject(this), n = $.len(o); let i = $.toInt(at); if (i < 0) i += n; if (i < 0 || i >= n) throw $.range("Invalid index : " + at); const a = newArray(n); for (let k = 0; k < n; k++) $.put(a, k, k === i ? v : o[k]); return a; },
});
define(ArrayPrototype, iterator, ArrayPrototype.values);
$.intrinsic("arrayValues", ArrayPrototype.values);
$.intrinsic("Array", Array);
{
  const names = ["at", "copyWithin", "entries", "fill", "find", "findIndex", "findLast", "findLastIndex", "flat", "flatMap", "includes", "keys", "toReversed", "toSorted", "toSpliced", "values"], list = $.create(null);
  for (let i = 0; i < names.length; i++) list[names[i]] = true;
  define(ArrayPrototype, unscopables, list, 4);
}

// Numbers, booleans and bigints

const wrap = (target, other, v) => $.become($.create(protoFrom(target, other)), "Wrapped", v);
function Boolean(value) { const v = !!value; return new.target === undefined ? v : wrap(new.target, BooleanPrototype, v); }
const BooleanPrototype = {};
ctor(Boolean, BooleanPrototype);
$.methods(BooleanPrototype, { toString() { return $.primitive(this, "Boolean") ? "true" : "false"; }, valueOf() { return $.primitive(this, "Boolean"); } });
$.intrinsic("boolean", BooleanPrototype);

const NumberPrototype = {};
function Number(value) {
  let v = 0;
  if (arguments.length > 0) { v = $.toNumeric(value); if (typeof v === "bigint") v = $.bigNum(v); }
  return new.target === undefined ? v : wrap(new.target, NumberPrototype, v);
}
$.natives(global, "Global.");
$.delete(global, "0");
const whole = (v) => typeof v === "number" && v - v === 0 && $.toInt(v) === v;
ctor(Number, NumberPrototype, {
  isFinite(v) { return typeof v === "number" && v - v === 0; },
  isInteger(v) { return whole(v); },
  isNaN(v) { return typeof v === "number" && v !== v; },
  isSafeInteger(v) { return whole(v) && v <= 9007199254740991 && v >= -9007199254740991; },
  parseFloat: global.parseFloat, parseInt: global.parseInt,
});
{
  const c = { MAX_VALUE: 1.7976931348623157e308, MIN_VALUE: 5e-324, NaN: 0 / 0, NEGATIVE_INFINITY: -1 / 0, POSITIVE_INFINITY: 1 / 0, MAX_SAFE_INTEGER: 9007199254740991, MIN_SAFE_INTEGER: -9007199254740991, EPSILON: 2.220446049250313e-16 };
  for (const k in c) define(Number, k, c[k], 0);
  define(global, "NaN", 0 / 0, 0); define(global, "Infinity", 1 / 0, 0); define(global, "undefined", undefined, 0);
}
const NaN = 0 / 0, Infinity = 1 / 0;
$.methods(global, { isNaN(v) { v = $.toNum(v); return v !== v; }, isFinite(v) { v = $.toNum(v); return v - v === 0; } });
const special = (v) => v !== v ? "NaN" : v > 0 ? "Infinity" : "-Infinity";
const group = (s) => { let neg = ""; if (s[0] === "-") { neg = "-"; s = $.cut(s, 1, s.length); } let dot = $.strFind(s, ".", 0); if (dot < 0) dot = s.length; let out = $.cut(s, dot, s.length); for (let i = dot; i > 0; i -= 3) out = $.cut(s, i > 3 ? i - 3 : 0, i) + (i < dot ? "," : "") + out; return neg + out; };
$.methods(NumberPrototype, {
  toExponential(digits) { const v = $.primitive(this, "Number"), d = $.toInt(digits); if (v - v !== 0) return special(v); if (d < 0 || d > 100) throw $.range("toExponential() argument must be between 0 and 100"); return $.fixedText(v, 1, digits === undefined ? -1 : d); },
  toFixed(digits) { const v = $.primitive(this, "Number"), d = $.toInt(digits); if (d < 0 || d > 100) throw $.range("toFixed() digits argument must be between 0 and 100"); if (v - v !== 0 || v >= 1e21 || v <= -1e21) return $.toStr(v); return $.fixedText(v, 0, d); },
  toPrecision(precision) { const v = $.primitive(this, "Number"); if (precision === undefined) return $.toStr(v); const p = $.toInt(precision); if (v - v !== 0) return special(v); if (p < 1 || p > 100) throw $.range("toPrecision() argument must be between 1 and 100"); return $.fixedText(v, 2, p); },
  toString(radix) { const v = $.primitive(this, "Number"), r = radix === undefined ? 10 : $.toInt(radix); if (r < 2 || r > 36) throw $.range("toString() radix must be between 2 and 36"); return $.numText(v, r); },
  valueOf() { return $.primitive(this, "Number"); },
  toLocaleString(locales = undefined, options = undefined) { return formatNumber($.primitive(this, "Number"), options); },
});
const formatNumber = (v, o) => {
  if (v !== v) return "NaN";
  if (v - v !== 0) return v > 0 ? "∞" : "-∞";
  o ??= {};
  const style = o.style, money = style === "currency";
  if (style === "percent") v *= 100;
  const least = o.minimumFractionDigits ?? (money ? 2 : 0);
  let most = o.maximumFractionDigits ?? (money ? 2 : style === "percent" ? 0 : 3);
  if (most < least) most = least;
  let s = o.maximumSignificantDigits !== undefined ? $.toStr($.toNum($.fixedText(v, 2, o.maximumSignificantDigits))) : $.fixedText(v, 0, most);
  const dot = $.strFind(s, ".", 0);
  if (dot >= 0) { let n = s.length; while (n > dot + 1 + least && s[n - 1] === "0") n--; if (n === dot + 1) n--; s = $.cut(s, 0, n); }
  if (o.useGrouping !== false) s = group(s);
  if (money) { const sign = { USD: "$", EUR: "€", GBP: "£", JPY: "¥" }[o.currency] ?? o.currency + " "; s = s[0] === "-" ? "-" + sign + $.cut(s, 1, s.length) : sign + s; }
  return style === "percent" ? s + "%" : s;
};
$.intrinsic("number", NumberPrototype);

const BigIntPrototype = {};
function BigInt(value) { if (new.target !== undefined) fail("BigInt is not a constructor"); return $.bigOf(value); }
const toIndex = (v) => { const n = $.toInt(v); if (n < 0 || n > 9007199254740991) throw $.range("Invalid value: not a safe integer"); return n; };
ctor(BigInt, BigIntPrototype, {
  asUintN(bits, v) { bits = toIndex(bits); return $.bigAs(bits, v); },
  asIntN(bits, v) { bits = toIndex(bits); return $.bigAs(bits, v, true); },
});
$.methods(BigIntPrototype, {
  toLocaleString() { return group($.bigText($.primitive(this, "BigInt"), 10)); },
  toString(radix = undefined) { const v = $.primitive(this, "BigInt"), r = radix === undefined ? 10 : $.toInt(radix); if (r < 2 || r > 36) throw $.range("toString() radix must be between 2 and 36"); return $.bigText(v, r); },
  valueOf() { return $.primitive(this, "BigInt"); },
});
Name(BigIntPrototype, "BigInt");
$.intrinsic("bigint", BigIntPrototype);

const Math = {};
$.natives(Math, "Math.");
$.methods(Math, { sumPrecise(items) { let sum = -0, c = 0, n = 0, odd = 0; if (items === undefined || items === null) fail("not iterable"); for (const v of items) { if (typeof v !== "number") fail("sumPrecise takes numbers"); n++; if (v - v !== 0) { odd += v; continue; } const t = sum + v; c += (sum < 0 ? -sum : sum) >= (v < 0 ? -v : v) ? (sum - t) + v : (v - t) + sum; sum = t; } return odd !== 0 || odd !== odd ? odd : n === 0 ? -0 : c === 0 ? sum : sum + c; } });
{
  const c = { E: 2.718281828459045, LN10: 2.302585092994046, LN2: 0.6931471805599453, LOG10E: 0.4342944819032518, LOG2E: 1.4426950408889634, PI: 3.141592653589793, SQRT1_2: 0.7071067811865476, SQRT2: 1.4142135623730951 };
  for (const k in c) define(Math, k, c[k], 0);
}
Name(Math, "Math");
define(global, "Math", Math);

// Strings

const StringPrototype = {};
function String(value) {
  let s = "";
  if (arguments.length > 0) s = new.target === undefined && typeof value === "symbol" ? showKey(value) : $.toStr(value);
  return new.target === undefined ? s : wrap(new.target, StringPrototype, s);
}
ctor(String, StringPrototype, {
  raw(strings) { const o = $.toObject(strings), r = $.toObject(o.raw), n = $.len(r); let s = ""; for (let i = 0; i < n; i++) { s += $.toStr(r[i]); if (i + 1 < n && i + 1 < arguments.length) s += $.toStr(arguments[i + 1]); } return s; },
});
$.natives(String, "StringStatic.");
$.natives(StringPrototype, "String.");
const thisStr = (v) => { if (v === undefined || v === null) fail("String.prototype method called on null or undefined"); return $.toStr(v); };
const noRegex = (v) => { if (isRegex(v)) fail("First argument must not be a regular expression"); return $.toStr(v); };
const isRegex = (v) => { if (!isObj(v)) return false; const m = v[matchSym]; return m !== undefined ? !!m : $.kind(v) === "RegExp"; };
const pad = (v, len, fill, start) => {
  const s = thisStr(v), n = $.toLength(len), f = fill === undefined ? " " : $.toStr(fill), more = n - s.length;
  if (more <= 0 || f === "") return s;
  const p = $.cut($.repeat(f, Math_ceil(more / f.length)), 0, more);
  return start ? p + s : s + p;
};
const Math_ceil = Math.ceil, Math_floor = Math.floor, Math_max = Math.max, Math_min = Math.min;
const place0 = (v, n) => { v = $.toInt(v); return v < 0 ? 0 : v > n ? n : v; };
const viaSymbol = (self, v, sym, a, b) => { if (self === undefined || self === null) fail("String.prototype method called on null or undefined"); if (!isObj(v)) return undefined; const f = method(v, sym); return f === undefined ? undefined : [$.call(f, v, self, a, b)]; };
const expand = (template, matched, s, at, caps, groups) => {
  let out = "", i = 0;
  const n = template.length;
  for (; ;) {
    const d = $.strFind(template, "$", i);
    if (d < 0 || d + 1 >= n) return out + $.cut(template, i, n);
    out += $.cut(template, i, d);
    const c = template[d + 1];
    i = d + 2;
    if (c === "$") out += "$";
    else if (c === "&") out += matched;
    else if (c === "`") out += $.cut(s, 0, at);
    else if (c === "'") { const e = at + matched.length; out += e < s.length ? $.cut(s, e, s.length) : ""; }
    else if (c >= "0" && c <= "9") {
      let k = +c, w = 1;
      if (i < n && template[i] >= "0" && template[i] <= "9" && k * 10 + +template[i] >= 1 && k * 10 + +template[i] <= caps.length) { k = k * 10 + +template[i]; w = 2; }
      if (k >= 1 && k <= caps.length) { out += caps[k - 1] ?? ""; i += w - 1; } else out += "$" + c;
    } else if (c === "<" && groups !== undefined) {
      const e = $.strFind(template, ">", i);
      if (e < 0) out += "$<"; else { const v = groups[$.cut(template, i, e)]; if (v !== undefined) out += $.toStr(v); i = e + 1; }
    } else out += "$" + c;
  }
};
const compareText = (a, b) => {
  // Letters first without regard to case and accents, then with.
  const x = fold(a), y = fold(b);
  if (x !== y) return $.strLess(x, y) ? -1 : 1;
  return a === b ? 0 : $.strLess(a, b) ? 1 : -1;
};
const fold = (s) => $.call($["String.toLowerCase"], $.normalForm(s, 1, 1));
$.methods(StringPrototype, {
  at(i) { const s = thisStr(this); i = $.toInt(i); if (i < 0) i += s.length; return i < 0 || i >= s.length ? undefined : s[i]; },
  concat(item) { let s = thisStr(this); for (let i = 0; i < arguments.length; i++) s += $.toStr(arguments[i]); return s; },
  endsWith(find, end = undefined) { const s = thisStr(this), f = noRegex(find), e = end === undefined ? s.length : place0(end, s.length); return e >= f.length && $.cut(s, e - f.length, e) === f; },
  includes(find, from = undefined) { const s = thisStr(this), f = noRegex(find); return $.strFind(s, f, place0(from, s.length)) >= 0; },
  indexOf(find, from = undefined) { const s = thisStr(this), f = $.toStr(find); return $.strFind(s, f, place0(from, s.length)); },
  lastIndexOf(find, from = undefined) { const s = thisStr(this), f = $.toStr(find), n = $.toNum(from); return $.strFindLast(s, f, n !== n ? s.length : place0(n, s.length)); },
  isWellFormed() { return $.wellFormed(thisStr(this), true); },
  toWellFormed() { return $.wellFormed(thisStr(this)); },
  localeCompare(that) { const s = thisStr(this); return compareText(s, $.toStr(that)); },
  match(re) { const r = viaSymbol(this, re, matchSym); if (r) return r[0]; const s = thisStr(this); return makeRegex(re, "")[matchSym](s); },
  matchAll(re) {
    if (this === undefined || this === null) fail("String.prototype.matchAll called on null or undefined");
    if (isObj(re)) { if (isRegex(re)) { const f = re.flags; if (f === undefined || f === null) fail("flags is missing"); if ($.strFind($.toStr(f), "g", 0) < 0) fail("String.prototype.matchAll called with a non-global RegExp argument"); } const r = viaSymbol(this, re, matchAllSym); if (r) return r[0]; }
    const s = thisStr(this); return makeRegex(re, "g")[matchAllSym](s);
  },
  normalize(form = undefined) { const s = thisStr(this), f = form === undefined ? "NFC" : $.toStr(form); if (f !== "NFC" && f !== "NFD" && f !== "NFKC" && f !== "NFKD") throw $.range("The normalization form should be one of NFC, NFD, NFKC, NFKD."); return $.normalForm(s, f === "NFC" ? 0 : f === "NFD" ? 1 : f === "NFKC" ? 2 : 3, 0); },
  padEnd(n, fill = undefined) { return pad(this, n, fill, false); },
  padStart(n, fill = undefined) { return pad(this, n, fill, true); },
  repeat(count) { const s = thisStr(this), n = $.toInt(count); if (n < 0 || n === Infinity) throw $.range("Invalid count value: " + count); return $.repeat(s, n); },
  replace(find, by) {
    const r = viaSymbol(this, find, replaceSym, by); if (r) return r[0];
    const s = thisStr(this), f = $.toStr(find), fn = $.isFn(by); if (!fn) by = $.toStr(by);
    const at = $.strFind(s, f, 0);
    if (at < 0) return s;
    return $.cut(s, 0, at) + (fn ? $.toStr($.call(by, undefined, f, at, s)) : expand(by, f, s, at, [], undefined)) + $.cut(s, at + f.length, s.length);
  },
  replaceAll(find, by) {
    if (isRegex(find)) { const f = find.flags; if (f === undefined || f === null) fail("flags is missing"); if ($.strFind($.toStr(f), "g", 0) < 0) fail("replaceAll must be called with a global RegExp"); }
    const r = viaSymbol(this, find, replaceSym, by); if (r) return r[0];
    const s = thisStr(this), f = $.toStr(find), fn = $.isFn(by); if (!fn) by = $.toStr(by);
    let out = "", from = 0;
    const w = f.length > 0 ? f.length : 1;
    for (let at = $.strFind(s, f, 0); at >= 0; at = at + w > s.length ? -1 : $.strFind(s, f, at + w)) { out += $.cut(s, from, at) + (fn ? $.toStr($.call(by, undefined, f, at, s)) : expand(by, f, s, at, [], undefined)); from = at + f.length; }
    return from < s.length ? out + $.cut(s, from, s.length) : out;
  },
  search(re) { const r = viaSymbol(this, re, searchSym); if (r) return r[0]; const s = thisStr(this); return makeRegex(re, "")[searchSym](s); },
  slice(start, end) { const s = thisStr(this), n = s.length; return $.cut(s, place(start, n, 0), place(end, n, n)); },
  split(by, limit) {
    const r = viaSymbol(this, by, splitSym, limit); if (r) return r[0];
    const s = thisStr(this), most = limit === undefined ? 4294967295 : $.toNum(limit) >>> 0, f = $.toStr(by);
    if (most === 0) return [];
    if (by === undefined) return [s];
    if (s === "") return f === "" ? [] : [s];
    return $.strSplit(s, f, most);
  },
  startsWith(find, from = undefined) { const s = thisStr(this), f = noRegex(find), i = place0(from, s.length); return i + f.length <= s.length && $.cut(s, i, i + f.length) === f; },
  substr(start, count) { const s = thisStr(this), n = s.length, from = place(start, n, 0), c = count === undefined ? n - from : $.toInt(count); return c <= 0 ? "" : $.cut(s, from, from + c > n ? n : from + c); },
  substring(start, end) { const s = thisStr(this), n = s.length, a = place0(start, n), b = end === undefined ? n : place0(end, n); return a < b ? $.cut(s, a, b) : $.cut(s, b, a); },
  toLocaleLowerCase() { return $.call($["String.toLowerCase"], this); },
  toLocaleUpperCase() { return $.call($["String.toUpperCase"], this); },
  toString() { return $.primitive(this, "String"); },
  trim() { return $.trim(thisStr(this), true, true); },
  trimStart() { return $.trim(thisStr(this), true, false); },
  trimEnd() { return $.trim(thisStr(this), false, true); },
  valueOf() { return $.primitive(this, "String"); },
  [iterator]() { return $.textIter(thisStr(this)); },
});
define(StringPrototype, "trimLeft", StringPrototype.trimStart); define(StringPrototype, "trimRight", StringPrototype.trimEnd);
{
  const tag = (name, t, attr) => { const f = { [name](v) { let s = "<" + t; const self = thisStr(this); if (attr) s += " " + attr + '="' + $.strSplit($.toStr(v), '"', Infinity).join("&quot;") + '"'; return s + ">" + self + "</" + t + ">"; } }[name]; define(f, "length", attr ? 1 : 0, 4); define(StringPrototype, name, f); };
  tag("anchor", "a", "name"); tag("big", "big"); tag("blink", "blink"); tag("bold", "b"); tag("fixed", "tt"); tag("fontcolor", "font", "color"); tag("fontsize", "font", "size"); tag("italics", "i"); tag("link", "a", "href"); tag("small", "small"); tag("strike", "strike"); tag("sub", "sub"); tag("sup", "sup");
}
$.intrinsic("string", StringPrototype);

// Regular expressions

const RegExpPrototype = {};
const makeRegex = (source, flags) => { const o = $.create(RegExpPrototype); define(o, "lastIndex", 0, 1); return $.regexMake(o, source === undefined ? "" : $.toStr(source), flags === undefined ? "" : $.toStr(flags)); };
function RegExp(pattern, flags) {
  const like = isRegex(pattern);
  if (new.target === undefined && like && flags === undefined && pattern.constructor === RegExp) return pattern;
  let source = pattern, f = flags;
  if ($.kind(pattern) === "RegExp") { source = $.regexSource(pattern); if (flags === undefined) f = $.regexFlag(pattern, ""); }
  else if (like) { source = pattern.source; if (flags === undefined) f = pattern.flags; }
  const o = $.create(new.target === undefined ? RegExpPrototype : protoFrom(new.target, RegExpPrototype));
  define(o, "lastIndex", 0, 1);
  $.regexMake(o, source === undefined ? "" : $.toStr(source), f === undefined ? "" : $.toStr(f));
  o.lastIndex = 0;
  return o;
}
ctor(RegExp, RegExpPrototype, {
  escape(s) {
    if (typeof s !== "string") fail("RegExp.escape takes a string");
    const hex = (n) => (n < 16 ? "0" : "") + $.numText(n, 16);
    let out = "";
    for (const c of s) {
      const n = $.call($["String.codePointAt"], c, 0);
      if (out === "" && (n >= 48 && n <= 57 || (n | 32) >= 97 && (n | 32) <= 122)) out += "\\x" + hex(n);
      else if ($.strFind("^$\\.*+?()[]{}|/", c, 0) >= 0) out += "\\" + c;
      else if (n >= 9 && n <= 13) out += "\\" + "tnvfr"[n - 9];
      else if ($.strFind(",-=<>#&!%:;@~'`\"", c, 0) >= 0 || n === 32) out += "\\x" + hex(n);
      else if ($.trim(c, true, false) === "" || n >= 0xd800 && n < 0xe000) out += n < 256 ? "\\x" + hex(n) : "\\u" + hex(n >> 8) + hex(n & 255);
      else out += c;
    }
    return out;
  },
});
speciesGetter(RegExp);
const advance = (s, i, full) => { if (!full || i + 1 >= s.length) return i + 1; const c = $.call($["String.codePointAt"], s, i); return i + (c > 65535 ? 2 : 1); };
const setLast = (re, v) => { re.lastIndex = v; };
const needRegex = (re) => { if ($.kind(re) !== "RegExp") fail("Receiver is not a RegExp"); return re; };
const builtinExec = (re, s) => {
  let last = $.toLength(re.lastIndex);
  const keep = $.regexFlag(re, "g") || $.regexFlag(re, "y");
  if (!keep) last = 0;
  const m = last > s.length ? null : $.regexRun(re, s, last);
  if (m === null) { if (keep) setLast(re, 0); return null; }
  if (keep) setLast(re, m.index + m[0].length);
  return m;
};
const exec = (re, s) => {
  const f = re.exec;
  if (f === regexExec || !$.isFn(f)) return builtinExec(needRegex(re), s);
  const r = $.call(f, re, s);
  if (!isObj(r) && r !== null) fail("object null is not a function");
  return r;
};
const flagNames = [["hasIndices", "d"], ["global", "g"], ["ignoreCase", "i"], ["multiline", "m"], ["dotAll", "s"], ["unicode", "u"], ["unicodeSets", "v"], ["sticky", "y"]];
$.methods(RegExpPrototype, {
  exec(s) { needRegex(this); return builtinExec(this, $.toStr(s)); },
  test(s) { needObj(this); return exec(this, $.toStr(s)) !== null; },
  toString() { needObj(this); return "/" + $.toStr(this.source) + "/" + $.toStr(this.flags); },
  compile(pattern, flags) { needRegex(this); let s = pattern, f = flags; if ($.kind(pattern) === "RegExp") { if (flags !== undefined) fail("Invalid flags"); s = $.regexSource(pattern); f = $.regexFlag(pattern, ""); } $.regexMake(this, s === undefined ? "" : $.toStr(s), f === undefined ? "" : $.toStr(f)); setLast(this, 0); return this; },
  get flags() { needObj(this); let s = ""; for (let i = 0; i < flagNames.length; i++) if (this[flagNames[i][0]]) s += flagNames[i][1]; return s; },
  get source() {
    if (this === RegExpPrototype) return "(?:)";
    let s = $.regexSource(needRegex(this)), out = "", within = false;
    if (s === "") return "(?:)";
    for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === "\\") { out += c + (s[++i] === "\n" ? "n" : s[i] ?? ""); continue; } if (c === "[") within = true; else if (c === "]") within = false; out += c === "/" && !within ? "\\/" : c === "\n" ? "\\n" : c === "\r" ? "\\r" : c === "\u2028" ? "\\u2028" : c === "\u2029" ? "\\u2029" : c; }
    return out;
  },
  [matchSym](text) {
    const re = needObj(this), s = $.toStr(text), flags = $.toStr(re.flags);
    if ($.strFind(flags, "g", 0) < 0) return exec(re, s);
    const full = $.strFind(flags, "u", 0) >= 0 || $.strFind(flags, "v", 0) >= 0, out = [];
    setLast(re, 0);
    for (let r; (r = exec(re, s)) !== null;) { const m = $.toStr(r[0]); $.put(out, out.length, m); if (m === "") setLast(re, advance(s, $.toLength(re.lastIndex), full)); }
    return out.length === 0 ? null : out;
  },
  [matchAllSym](text) {
    const re = needObj(this), s = $.toStr(text), C = speciesOf(re, RegExp), flags = $.toStr(re.flags), m = new C(re, flags);
    m.lastIndex = $.toLength(re.lastIndex);
    const all = $.strFind(flags, "g", 0) >= 0, full = $.strFind(flags, "u", 0) >= 0 || $.strFind(flags, "v", 0) >= 0, it = $.create(MatchIteratorPrototype);
    $.tableAdd(matchState, "WeakMap", it, { __proto__: null, m, s, all, full, done: false });
    return it;
  },
  [replaceSym](text, by) {
    const re = needObj(this), s = $.toStr(text), fn = $.isFn(by); if (!fn) by = $.toStr(by);
    const flags = $.toStr(re.flags), all = $.strFind(flags, "g", 0) >= 0, full = $.strFind(flags, "u", 0) >= 0 || $.strFind(flags, "v", 0) >= 0, found = [];
    if (all) setLast(re, 0);
    for (let r; (r = exec(re, s)) !== null;) { $.put(found, found.length, r); if (!all) break; if ($.toStr(r[0]) === "") setLast(re, advance(s, $.toLength(re.lastIndex), full)); }
    let out = "", from = 0;
    for (let i = 0; i < found.length; i++) {
      const r = found[i], n = Math_max($.len(r) - 1, 0), m = $.toStr(r[0]), at = Math_max(Math_min($.toInt(r.index), s.length), 0), caps = [];
      for (let k = 1; k <= n; k++) { const c = r[k]; $.put(caps, k - 1, c === undefined ? c : $.toStr(c)); }
      let groups = r.groups, part;
      if (fn) part = $.toStr(groups === undefined ? $.call(by, undefined, m, ...caps, at, s) : $.call(by, undefined, m, ...caps, at, s, groups));
      else { if (groups !== undefined) groups = $.toObject(groups); part = expand(by, m, s, at, caps, groups); }
      if (at >= from) { out += $.cut(s, from, at) + part; from = at + m.length; }
    }
    return from >= s.length ? out : out + $.cut(s, from, s.length);
  },
  [searchSym](text) {
    const re = needObj(this), s = $.toStr(text), old = re.lastIndex;
    if (!$["Object.is"](old, 0)) setLast(re, 0);
    const r = exec(re, s), now = re.lastIndex;
    if (!$["Object.is"](now, old)) setLast(re, old);
    return r === null ? -1 : r.index;
  },
  [splitSym](text, limit) {
    const re = needObj(this), s = $.toStr(text), C = speciesOf(re, RegExp), flags = $.toStr(re.flags), full = $.strFind(flags, "u", 0) >= 0 || $.strFind(flags, "v", 0) >= 0;
    const m = new C(re, $.strFind(flags, "y", 0) >= 0 ? flags : flags + "y"), out = [], most = limit === undefined ? 4294967295 : $.toNum(limit) >>> 0;
    if (most === 0) return out;
    if (s === "") { if (exec(m, s) === null) $.put(out, 0, s); return out; }
    let p = 0, q = 0;
    while (q < s.length) {
      setLast(m, q);
      const r = exec(m, s);
      let e;
      if (r === null || (e = Math_min($.toLength(m.lastIndex), s.length)) === p) { q = advance(s, q, full); continue; }
      $.put(out, out.length, $.cut(s, p, q));
      if (out.length === most) return out;
      p = e;
      const n = Math_max($.len(r) - 1, 0);
      for (let i = 1; i <= n; i++) { $.put(out, out.length, r[i]); if (out.length === most) return out; }
      q = p;
    }
    $.put(out, out.length, $.cut(s, p, s.length));
    return out;
  },
});
const regexExec = RegExpPrototype.exec;
for (let i = 0; i < flagNames.length; i++) {
  const name = flagNames[i][0], c = flagNames[i][1];
  $.methods(RegExpPrototype, { get [name]() { if (this === RegExpPrototype) return undefined; return $.regexFlag(needRegex(this), c); } });
}
$.intrinsic("regex", RegExpPrototype);
const matchState = new_weak();
const MatchIteratorPrototype = $.create(IteratorPrototype);
$.methods(MatchIteratorPrototype, {
  next() {
    const st = isObj(this) ? $.tableHas(matchState, "WeakMap", this, 1) : undefined;
    if (st === undefined) fail("next method called on incompatible receiver");
    if (st.done) return { value: undefined, done: true };
    const r = exec(st.m, st.s);
    if (r === null) { st.done = true; return { value: undefined, done: true }; }
    if (!st.all) st.done = true; else if ($.toStr(r[0]) === "") setLast(st.m, advance(st.s, $.toLength(st.m.lastIndex), st.full));
    return { value: r, done: false };
  },
});
Name(MatchIteratorPrototype, "RegExp String Iterator");

// Maps and sets

const keyed = (C, name, adder, setsOf) => { define(global, name, C); Name(C.prototype, name); return C; };
const fillFrom = (o, items, name, pairs) => {
  if (items === undefined || items === null) return;
  const add = o[name]; needFn(add);
  if (pairs) eachEntry(items, (k, v) => { $.call(add, o, k, v); }); else for (const v of items) $.call(add, o, v);
};
const Map = class Map {
  constructor(items = undefined) { $.become(this, "Map"); fillFrom(this, items, "set", true); }
  static groupBy(items, f) { const m = new Map(), list = groups(items, f, (k) => k === 0 ? 0 : k); for (let i = 0; i < list.length; i++) $.tableAdd(m, "Map", list[i][0], list[i][1]); return m; }
  has(k) { return $.tableHas(this, "Map", k); }
  delete(k) { return $.tableDelete(this, "Map", k); }
  clear() { $.tableClear(this, "Map"); }
  entries() { return $.tableIter(this, "Map", 2, MapIteratorPrototype); }
  forEach(f, self = undefined) { const it = $.tableIter(this, "Map", 2, MapIteratorPrototype); needFn(f); for (let r; !(r = $.tableNext(it, "Map")).done;) $.call(f, self, r.value[1], r.value[0], this); }
  keys() { return $.tableIter(this, "Map", 0, MapIteratorPrototype); }
  get size() { return $.tableSize(this, "Map"); }
  values() { return $.tableIter(this, "Map", 1, MapIteratorPrototype); }
  getOrInsert(k, v) { if ($.tableHas(this, "Map", k)) return $.tableHas(this, "Map", k, 1); $.tableAdd(this, "Map", k, v); return v; }
  getOrInsertComputed(k, f) { $.tableSize(this, "Map"); needFn(f); if ($.tableHas(this, "Map", k)) return $.tableHas(this, "Map", k, 1); const v = $.call(f, undefined, k === 0 ? 0 : k); $.tableAdd(this, "Map", k, v); return v; }
};
$.natives(Map.prototype, "Map.");
define(Map.prototype, iterator, Map.prototype.entries);
speciesGetter(Map); keyed(Map, "Map");
const MapIteratorPrototype = $.create(IteratorPrototype), SetIteratorPrototype = $.create(IteratorPrototype);
$.methods(MapIteratorPrototype, { next() { return $.tableNext(this, "Map"); } }); Name(MapIteratorPrototype, "Map Iterator");
$.methods(SetIteratorPrototype, { next() { return $.tableNext(this, "Set"); } }); Name(SetIteratorPrototype, "Set Iterator");
const setLike = (o) => {
  needObj(o);
  const n = $.toNum(o.size);
  if (n !== n) fail("The 'size' property must be a number");
  const size = $.toInt(n);
  if (size < 0) throw $.range("The 'size' property must not be negative");
  const has = needFn(o.has), keys = needFn(o.keys);
  return { __proto__: null, o, size, has: (v) => !!$.call(has, o, v), keys: () => { const it = needObj($.call(keys, o)); return direct(it); } };
};
const itemsOf = (s) => { const it = $.tableIter(s, "Set", 0, SetIteratorPrototype), out = []; for (let r; !(r = $.tableNext(it, "Set")).done;) $.put(out, out.length, r.value); return out; };
const setOf = (list) => { const s = new Set(); for (let i = 0; i < list.length; i++) $.tableAdd(s, "Set", list[i]); return s; };
const inSet = (s, v) => $.tableHas(s, "Set", v);
const Set = class Set {
  constructor(items = undefined) { $.become(this, "Set"); fillFrom(this, items, "add", false); }
  has(v) { return $.tableHas(this, "Set", v); }
  add(v) { return $.tableAdd(this, "Set", v); }
  delete(v) { return $.tableDelete(this, "Set", v); }
  clear() { $.tableClear(this, "Set"); }
  entries() { return $.tableIter(this, "Set", 2, SetIteratorPrototype); }
  forEach(f, self = undefined) { const it = $.tableIter(this, "Set", 0, SetIteratorPrototype); needFn(f); for (let r; !(r = $.tableNext(it, "Set")).done;) $.call(f, self, r.value, r.value, this); }
  get size() { return $.tableSize(this, "Set"); }
  values() { return $.tableIter(this, "Set", 1, SetIteratorPrototype); }
  union(other) { $.tableSize(this, "Set"); const o = setLike(other), it = o.keys(), out = setOf(itemsOf(this)); for (let r; !(r = step(it)).done;) $.tableAdd(out, "Set", r.value); return out; }
  intersection(other) {
    const mine = $.tableSize(this, "Set"), o = setLike(other), out = new Set();
    if (mine <= o.size) { const it = $.tableIter(this, "Set", 0, SetIteratorPrototype); for (let r; !(r = $.tableNext(it, "Set")).done;) if (o.has(r.value)) $.tableAdd(out, "Set", r.value); }
    else { const it = o.keys(); for (let r; !(r = step(it)).done;) { const v = r.value; if (inSet(this, v)) $.tableAdd(out, "Set", v); } }
    return out;
  }
  difference(other) {
    const mine = $.tableSize(this, "Set"), o = setLike(other), out = setOf(itemsOf(this));
    if (mine <= o.size) { const list = itemsOf(this); for (let i = 0; i < list.length; i++) if (o.has(list[i])) $.tableDelete(out, "Set", list[i]); }
    else { const it = o.keys(); for (let r; !(r = step(it)).done;) $.tableDelete(out, "Set", r.value); }
    return out;
  }
  symmetricDifference(other) { $.tableSize(this, "Set"); const o = setLike(other), it = o.keys(), out = setOf(itemsOf(this)); for (let r; !(r = step(it)).done;) { const v = r.value; if (inSet(this, v)) $.tableDelete(out, "Set", v); else $.tableAdd(out, "Set", v); } return out; }
  isSubsetOf(other) { const mine = $.tableSize(this, "Set"), o = setLike(other); if (mine > o.size) return false; const it = $.tableIter(this, "Set", 0, SetIteratorPrototype); for (let r; !(r = $.tableNext(it, "Set")).done;) if (!o.has(r.value)) return false; return true; }
  isSupersetOf(other) { const mine = $.tableSize(this, "Set"), o = setLike(other); if (mine < o.size) return false; const it = o.keys(); for (let r; !(r = step(it)).done;) if (!inSet(this, r.value)) { closeIt(it.it); return false; } return true; }
  isDisjointFrom(other) {
    const mine = $.tableSize(this, "Set"), o = setLike(other);
    if (mine <= o.size) { const it = $.tableIter(this, "Set", 0, SetIteratorPrototype); for (let r; !(r = $.tableNext(it, "Set")).done;) if (o.has(r.value)) return false; }
    else { const it = o.keys(); for (let r; !(r = step(it)).done;) if (inSet(this, r.value)) { closeIt(it.it); return false; } }
    return true;
  }
};
define(Set.prototype, "keys", Set.prototype.values); define(Set.prototype, iterator, Set.prototype.values);
speciesGetter(Set); keyed(Set, "Set");
const canHold = (v) => isObj(v) || (typeof v === "symbol" && $["Symbol.keyFor"](v) === undefined);
const holdable = (v) => { if (!canHold(v)) fail("Invalid value used as weak map key"); return v; };
keyed(class WeakMap {
  constructor(items = undefined) { $.become(this, "WeakMap"); fillFrom(this, items, "set", true); }
  delete(k) { return $.tableDelete(this, "WeakMap", k); }
  get(k) { return $.tableHas(this, "WeakMap", k, 1); }
  set(k, v) { $.tableHas(this, "WeakMap", k); return $.tableAdd(this, "WeakMap", holdable(k), v); }
  has(k) { return $.tableHas(this, "WeakMap", k); }
  getOrInsert(k, v) { if ($.tableHas(this, "WeakMap", k)) return $.tableHas(this, "WeakMap", k, 1); $.tableAdd(this, "WeakMap", holdable(k), v); return v; }
  getOrInsertComputed(k, f) { const has = $.tableHas(this, "WeakMap", k); holdable(k); needFn(f); if (has) return $.tableHas(this, "WeakMap", k, 1); const v = $.call(f, undefined, k); $.tableAdd(this, "WeakMap", k, v); return v; }
}, "WeakMap");
keyed(class WeakSet {
  constructor(items = undefined) { $.become(this, "WeakSet"); fillFrom(this, items, "add", false); }
  delete(v) { return $.tableDelete(this, "WeakSet", v); }
  has(v) { return $.tableHas(this, "WeakSet", v); }
  add(v) { $.tableHas(this, "WeakSet", v); return $.tableAdd(this, "WeakSet", holdable(v)); }
}, "WeakSet");
keyed(class WeakRef {
  constructor(v) { $.become(this, "WeakRef", holdable(v)); }
  deref() { if ($.kind(this) !== "WeakRef") fail("Receiver is not a WeakRef"); return $.deref(this); }
}, "WeakRef");
const cleanups = new_weak();
keyed(class FinalizationRegistry {
  constructor(f) { needFn(f); $.tableAdd(cleanups, "WeakMap", this, []); }
  register(v, held) { const l = registryOf(this); if (!canHold(v)) fail("Invalid value used as target"); if ($.sameZero(v, held)) fail("target and holdings must not be same"); const t = arguments.length > 2 ? arguments[2] : undefined; if (!canHold(t)) { if (t !== undefined) fail("Invalid unregister token"); } else $.put(l, l.length, t); }
  unregister(token) { const l = registryOf(this); if (!canHold(token)) fail("Invalid unregister token"); let found = false; for (let i = 0; i < l.length; i++) if (l[i] === token) { l[i] = undefined; found = true; } return found; }
}, "FinalizationRegistry");
const registryOf = (o) => (isObj(o) ? $.tableHas(cleanups, "WeakMap", o, 1) : undefined) ?? fail("Receiver is not a FinalizationRegistry");

// Promises

const capability = (C) => {
  if (C === Promise) { const promise = $.promise(), s = $.settlers(promise); return { __proto__: null, promise, resolve: s[0], reject: s[1] }; }
  if (!$.isCtor(C)) fail("Promise capability constructor is not a constructor");
  const c = { __proto__: null, promise: undefined, resolve: undefined, reject: undefined };
  const p = new C((resolve, reject) => { if (c.resolve !== undefined || c.reject !== undefined) fail("Promise executor has already been invoked with non-undefined arguments"); c.resolve = resolve; c.reject = reject; });
  needFn(c.resolve); needFn(c.reject);
  c.promise = p;
  return c;
};
const promiseResolve = (C, v) => {
  if ($.kind(v) === "Promise" && v.constructor === C) return v;
  if (C === Promise) { const p = $.promise(); $.resolve(p, v); return p; }
  const c = capability(C); $.call(c.resolve, undefined, v); return c.promise;
};
const Promise = class Promise {
  constructor(executor) {
    if (!$.isFn(executor)) fail("Promise resolver " + (isObj(executor) ? "#<Object>" : typeof executor === "symbol" ? "Symbol()" : executor) + " is not a function");
    $.become(this, "Promise");
    const s = $.settlers(this);
    try { $.call(executor, undefined, s[0], s[1]); } catch (e) { $.call(s[1], undefined, e); }
  }
  static all(items) { return gather(this, items, (C, n, f, cap, values, left) => $.call(f, C, once((v) => { values[n] = v; if (--left.n === 0) $.call(cap.resolve, undefined, values); }), cap.reject)); }
  static allSettled(items) {
    return gather(this, items, (C, n, f, cap, values, left) => {
      const used = { v: false }, put = (v) => { values[n] = v; if (--left.n === 0) $.call(cap.resolve, undefined, values); };
      $.call(f, C, once((value) => { put({ status: "fulfilled", value }); }, used), once((reason) => { put({ status: "rejected", reason }); }, used));
    });
  }
  static any(items) {
    return gather(this, items, (C, n, f, cap, values, left) => $.call(f, C, cap.resolve, once((v) => { values[n] = v; if (--left.n === 0) $.call(cap.reject, undefined, allFailed(values)); })), true);
  }
  static race(items) { return gather(this, items, (C, n, f, cap) => $.call(f, C, cap.resolve, cap.reject), false, true); }
  static resolve(v) { return promiseResolve(needObj(this), v); }
  static reject(r) { const c = capability(this); $.call(c.reject, undefined, r); return c.promise; }
  static withResolvers() { const c = capability(this); return { promise: c.promise, resolve: c.resolve, reject: c.reject }; }
  static try(f) { const C = needObj(this), c = capability(C); try { const v = $.call(f, undefined, ...sliceArgs(arguments, 1)); $.call(c.resolve, undefined, v); } catch (e) { $.call(c.reject, undefined, e); } return c.promise; }
  then(ok, bad) {
    if ($.kind(this) !== "Promise") fail("Method Promise.prototype.then called on incompatible receiver");
    const C = speciesOf(this, Promise);
    if (C === Promise) { const p = $.promise(); $.promiseThen(this, ok, bad, p); return p; }
    const c = capability(C);
    $.promiseThen(this, ok, bad, $.capability(c.resolve, c.reject));
    return c.promise;
  }
  catch(bad) { return this.then(undefined, bad); }
  finally(f) {
    const C = speciesOf(needObj(this), Promise);
    if (!$.isFn(f)) return this.then(f, f);
    return this.then((v) => { const r = $.call(f, undefined); return promiseResolve(C, r).then(() => v); }, (e) => { const r = $.call(f, undefined); return promiseResolve(C, r).then(() => { throw e; }); });
  }
};
const once = (f, used = { v: false }) => { const g = (v) => { if (used.v) return undefined; used.v = true; return f(v); }; define(g, "name", "", 4); return g; };
const allFailed = (errors) => new global.AggregateError(errors, "All promises were rejected");
const gather = (C, items, each, fails, race) => {
  const cap = capability(C);
  let it, u;
  try {
    const f = C.resolve; needFn(f);
    if (items === undefined || items === null) fail("undefined is not iterable");
    const using = items[iterator];
    if (!$.isFn(using)) fail((isObj(items) ? "object" : typeof items === "symbol" ? "symbol" : items) + " is not iterable");
    it = needObj($.call(using, items)); u = direct(it);
    const values = [], left = { n: 1 };
    let n = 0;
    for (; ;) {
      let r; try { r = step(u); if (r.done) break; r = r.value; } catch (e) { it = undefined; throw e; }
      if (!race) $.put(values, n, undefined);
      const p = $.call(f, C, r); left.n++;
      const then = p.then;
      each(p, n++, then, cap, values, left);
    }
    it = undefined;
    if (!race && --left.n === 0) { if (fails) $.call(cap.reject, undefined, allFailed(values)); else $.call(cap.resolve, undefined, values); }
  } catch (e) {
    if (it !== undefined) try { abandon(it, e); } catch { }
    $.call(cap.reject, undefined, e);
  }
  return cap.promise;
};
speciesGetter(Promise); define(global, "Promise", Promise); Name(Promise.prototype, "Promise");
$.intrinsic("promise", Promise.prototype); $.intrinsic("Promise", Promise);
{
  const AsyncFromSync = $.create(AsyncIteratorPrototype);
  const after = (r, p, close) => {
    let done, v, inner;
    try { done = !!r.done; v = r.value; inner = $.promiseOf(v); } catch (e) { if (!done && close !== undefined && done !== undefined) { try { closeIt(close); } catch { } } $.resolve(p, e, true); return p; }
    $.promiseThen(inner, (value) => { $.resolve(p, { value, done }); }, (e) => { if (!done && close !== undefined) { try { closeIt(close); } catch { } } $.resolve(p, e, true); });
    return p;
  };
  $.methods(AsyncFromSync, {
    next(v) { const p = $.promise(), s = $.inner(this); try { const r = arguments.length > 0 ? $.call(s[1], s[0], v) : $.call(s[1], s[0]); if (!isObj(r)) fail("Iterator result is not an object"); return after(r, p, s[0]); } catch (e) { $.resolve(p, e, true); return p; } },
    return(v) { const p = $.promise(), s = $.inner(this); try { const f = method(s[0], "return"); if (f === undefined) { $.resolve(p, { value: v, done: true }); return p; } const r = arguments.length > 0 ? $.call(f, s[0], v) : $.call(f, s[0]); if (!isObj(r)) fail("Iterator result is not an object"); return after(r, p); } catch (e) { $.resolve(p, e, true); return p; } },
    throw(v) { const p = $.promise(), s = $.inner(this); try { const f = method(s[0], "throw"); if (f === undefined) { closeIt(s[0]); fail("The iterator does not provide a 'throw' method"); } const r = arguments.length > 0 ? $.call(f, s[0], v) : $.call(f, s[0]); if (!isObj(r)) fail("Iterator result is not an object"); return after(r, p, s[0]); } catch (e) { $.resolve(p, e, true); return p; } },
  });
  $.intrinsic("asyncFromSync", AsyncFromSync);
}
$.intrinsic("runModules", async (list) => {
  for (let i = 0; i < list.length; i++) {
    const p = $.runModule(list[i]), s = $.promiseState(p);
    $.promiseThen(p, () => { }, () => { });
    if (s[0] === 0) await p; else if (s[0] === 2) throw s[1];
  }
});
$.intrinsic("makeConstant", (v) => () => v);
$.methods(global, { queueMicrotask(f) { needFn(f); $.job(f); } });

// Reflect and Proxy

const Reflect = {};
$.methods(Reflect, {
  defineProperty(o, k, d) { needObj(o); const key = $.toKey(k); return $.define(o, key, needObj(d)); },
  deleteProperty(o, k) { return $.delete(needObj(o), k); },
  apply(f, self, args) { if (!$.isFn(f)) fail("Function.prototype.apply was called on something that is not a function"); if (!isObj(args)) fail("CreateListFromArrayLike called on non-object"); return $.call(f, self, ...listOf(args)); },
  construct(f, args) { const target = arguments.length > 2 ? arguments[2] : f; if (!$.isCtor(f) || !$.isCtor(target)) fail("Reflect.construct needs a constructor"); if (!isObj(args)) fail("CreateListFromArrayLike called on non-object"); return $.construct(f, listOf(args), target); },
  get(o, k) { return $.get(needObj(o), k, arguments.length > 2 ? arguments[2] : o); },
  getOwnPropertyDescriptor(o, k) { return $.getOwn(needObj(o), k); },
  getPrototypeOf(o) { return $.getProto(needObj(o)); },
  has(o, k) { return k in needObj(o); },
  isExtensible(o) { return $.extensible(needObj(o)); },
  ownKeys(o) { return $.keys(needObj(o), 0); },
  preventExtensions(o) { return $.fix(needObj(o)); },
  set(o, k, v) { return $.set(needObj(o), k, v, arguments.length > 3 ? arguments[3] : o); },
  setPrototypeOf(o, p) { needObj(o); if (!isObj(p) && p !== null) fail("Object prototype may only be an Object or null"); return $.setProto(o, p); },
});
Name(Reflect, "Reflect"); define(global, "Reflect", Reflect);
function Proxy(target, handler) { if (new.target === undefined) fail("Constructor Proxy requires 'new'"); if (!isObj(target) || !isObj(handler)) fail("Cannot create proxy with a non-object as target or handler"); return $.proxy(target, handler); }
ctor(Proxy, undefined, { revocable(target, handler) { if (!isObj(target) || !isObj(handler)) fail("Cannot create proxy with a non-object as target or handler"); const r = $.proxy(target, handler, true); return { proxy: r[0], revoke: r[1] }; } });
$.forget(Proxy, "prototype");

// JSON

const JSON = {};
$.methods(JSON, {
  parse(text, reviver) {
    const v = $.jsonParse(text);
    if (!$.isFn(reviver)) return v;
    const walk = (holder, k) => {
      const v = holder[k];
      if (isObj(v)) {
        const put = (p) => { const x = walk(v, p); if (x === undefined) $.delete(v, p); else $.define(v, p, { value: x, writable: true, enumerable: true, configurable: true }); };
        if (isArray(v)) { const n = $.len(v); for (let i = 0; i < n; i++) put($.toStr(i)); } else { const keys = $.keys(v, 3); for (let i = 0; i < keys.length; i++) put(keys[i]); }
      }
      return $.call(reviver, holder, k, v);
    };
    return walk({ "": v }, "");
  },
  stringify(value, replacer, space) {
    let filter;
    if ($.isFn(replacer)) filter = replacer;
    else if (isObj(replacer) && isArray(replacer)) {
      filter = []; const n = $.len(replacer);
      for (let i = 0; i < n; i++) { let v = replacer[i]; const kind = $.kind(v); if (typeof v === "number" || kind === "Number" || kind === "String") v = $.toStr(v); if (typeof v === "string" && $.fastFind(filter, v, 0) < 0) $.put(filter, filter.length, v); }
    }
    const kind = $.kind(space);
    if (kind === "Number") space = $.toNum(space); else if (kind === "String") space = $.toStr(space);
    const gap = typeof space === "number" ? $.repeat(" ", Math_max(0, Math_min(10, $.toInt(space)))) : typeof space === "string" ? $.cut(space, 0, Math_min(10, space.length)) : "";
    return $.jsonText(value, filter, gap);
  },
});
Name(JSON, "JSON"); define(global, "JSON", JSON);

// Binary data

const isBuffer = (o) => $.kind(o) === "ArrayBuffer" ? o : fail("Receiver is not an ArrayBuffer");
const bufferInfo = new_weak();
const infoOf = (b) => $.tableHas(bufferInfo, "WeakMap", b, 1);
const isGone = (b) => infoOf(b)?.gone === true || $.bufferState(b) === 1;
const newBuffer = (n) => $.buffer($.create(ArrayBuffer.prototype), n);
const ArrayBuffer = class ArrayBuffer {
  constructor(length) {
    const n = toIndex(length), options = arguments.length > 1 ? arguments[1] : undefined;
    let max; if (isObj(options)) { max = options.maxByteLength; if (max !== undefined) { max = toIndex(max); if (n > max) throw $.range("Invalid array buffer max length"); if (max > 1073741824) throw $.range("Array buffer allocation failed"); } }
    $.buffer(this, n);
    if (max !== undefined) $.tableAdd(bufferInfo, "WeakMap", this, { __proto__: null, max, gone: false });
  }
  static isView(v) { const k = $.kind(v); return k === "Typed" || k === "DataView"; }
  get byteLength() { return $.bufferLen(isBuffer(this)); }
  get maxByteLength() { isBuffer(this); return isGone(this) ? 0 : infoOf(this)?.max ?? $.bufferLen(this); }
  get resizable() { isBuffer(this); return infoOf(this)?.max !== undefined; }
  get detached() { return isGone(isBuffer(this)); }
  resize(length) { isBuffer(this); const max = infoOf(this)?.max; if (max === undefined) fail("The buffer is not resizable"); const n = toIndex(length); if (isGone(this)) fail("Cannot perform resize on a detached ArrayBuffer"); if ($.bufferState(this) === 2) { if (n > max || !$.wResize(this, n)) throw $.range("The memory can't take that size"); return; } if (n > max) throw $.range("Invalid array buffer length"); $.bufferResize(this, n); }
  slice(start, end) {
    isBuffer(this); if (isGone(this)) fail("Cannot perform slice on a detached ArrayBuffer");
    const n = $.bufferLen(this), from = place(start, n, 0), to = place(end, n, n), count = to > from ? to - from : 0;
    const C = speciesOf(this, ArrayBuffer), b = new C(count);
    isBuffer(b); if (isGone(b)) fail("The new buffer is detached"); if (b === this) fail("The species constructor returned this buffer"); if ($.bufferLen(b) < count) fail("The new buffer is too short");
    if (isGone(this)) fail("The buffer is detached");
    $.bufferCopy(b, 0, this, from, count); return b;
  }
  transfer() { return moveBuffer(this, arguments[0], true); }
  transferToFixedLength() { return moveBuffer(this, arguments[0], false); }
};
define(ArrayBuffer.prototype.transfer, "length", 0, 4);
const moveBuffer = (b, length, keep) => {
  isBuffer(b); const n = length === undefined ? $.bufferLen(b) : toIndex(length); if (isGone(b)) fail("Cannot transfer a detached ArrayBuffer"); if ($.bufferState(b) === 2) fail("The buffer belongs to a WebAssembly memory");
  const max = infoOf(b)?.max, to = keep && max !== undefined ? new ArrayBuffer(n, { maxByteLength: max }) : newBuffer(n);
  $.bufferCopy(to, 0, b, 0, Math_min(n, $.bufferLen(b))); detach(b); return to;
};
const detach = (b) => { const i = infoOf(b); if (i !== undefined) i.gone = true; else $.tableAdd(bufferInfo, "WeakMap", b, { __proto__: null, max: undefined, gone: true }); $.bufferResize(b, 0); };
speciesGetter(ArrayBuffer); keyed(ArrayBuffer, "ArrayBuffer"); $.intrinsic("arrayBuffer", ArrayBuffer.prototype);

const TypedArrayPrototype = {};
function TypedArray() { fail("Abstract class TypedArray not directly constructable"); }
$.fixed(TypedArray, TypedArrayPrototype);
const infoT = (o) => $.typedInfo(o) ?? fail("this is not a typed array.");
// The list holds: element type, buffer, offset, length, out of bounds, element size, whether the length follows the buffer.
const validT = (o) => { const i = infoT(o); if (i[4] || isGone(i[1])) fail("Cannot perform this method on a detached or out-of-bounds ArrayBuffer"); return i; };
const typedCtors = [];
const makeTyped = (C, args, least) => { const o = new C(...args), i = validT(o); if (least !== undefined && i[3] < least) fail("The new typed array is too short"); return o; };
const typedSpecies = (o, args, least) => { const i = $.typedInfo(o), C = speciesOf(o, typedCtors[i[0]]), n = makeTyped(C, args, least); if (bigKind($.typedInfo(n)[0]) !== bigKind(i[0])) fail("Content type mismatch"); return n; };
$.methods(TypedArray, {
  from(items, f = undefined, self = undefined) {
    const C = this; if (!$.isCtor(C)) fail("this is not a constructor"); if (f !== undefined) needFn(f);
    const using = method(items, iterator); let list;
    if (using !== undefined) { list = []; const u = direct($.call(using, items)); for (let r; !(r = step(u)).done;) $.put(list, list.length, r.value); } else list = $.toObject(items);
    const n = $.len(list), a = makeTyped(C, [n], n);
    for (let i = 0; i < n; i++) a[i] = f === undefined ? list[i] : $.call(f, self, list[i], i);
    return a;
  },
  of() { if (!$.isCtor(this)) fail("this is not a constructor"); const n = arguments.length, a = makeTyped(this, [n], n); for (let i = 0; i < n; i++) a[i] = arguments[i]; return a; },
});
speciesGetter(TypedArray);
const numeric = (i, v) => bigKind(i[0]) ? $.bigOf(isObj(v) ? $.toPrimitive(v, 1) : typeof v === "number" ? fail("Cannot convert " + v + " to a BigInt") : v) : $.toNum(v);
$.methods(TypedArrayPrototype, {
  get buffer() { return infoT(this)[1]; },
  get byteLength() { const i = infoT(this); return i[4] ? 0 : i[3] * i[5]; },
  get byteOffset() { const i = infoT(this); return i[4] || isGone(i[1]) ? 0 : i[2]; },
  get length() { return infoT(this)[3]; },
  get [toStringTag]() { const i = $.typedInfo(this); return i === undefined ? undefined : typedCtors[i[0]].name; },
  at(k) { const n = validT(this)[3]; k = $.toInt(k); if (k < 0) k += n; return k < 0 || k >= n ? undefined : this[k]; },
  copyWithin(target, start, end = undefined) {
    const i = validT(this), n = i[3]; let to = place(target, n, 0), from = place(start, n, 0), last = place(end, n, n), count = Math_min(last - from, n - to);
    if (count > 0) { const now = validT(this)[3]; count = Math_min(count, now - from, now - to); if (count > 0) $.bufferCopy(i[1], i[2] + to * i[5], i[1], i[2] + from * i[5], count * i[5]); }
    return this;
  },
  entries() { validT(this); return $.arrayIter(this, 2); },
  every(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = 0; i < n; i++) if (!$.call(f, self, this[i], i, this)) return false; return true; },
  fill(v, start = undefined, end = undefined) { const i = validT(this), n = i[3]; v = numeric(i, v); const from = place(start, n, 0), to = Math_min(place(end, n, n), validT(this)[3]); for (let k = from; k < to; k++) this[k] = v; return this; },
  filter(f, self = undefined) { const n = validT(this)[3]; needFn(f); const l = []; for (let i = 0; i < n; i++) { const v = this[i]; if ($.call(f, self, v, i, this)) $.put(l, l.length, v); } const a = typedSpecies(this, [l.length], l.length); for (let i = 0; i < l.length; i++) a[i] = l[i]; return a; },
  find(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = 0; i < n; i++) { const v = this[i]; if ($.call(f, self, v, i, this)) return v; } },
  findIndex(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = 0; i < n; i++) if ($.call(f, self, this[i], i, this)) return i; return -1; },
  findLast(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = n - 1; i >= 0; i--) { const v = this[i]; if ($.call(f, self, v, i, this)) return v; } },
  findLastIndex(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = n - 1; i >= 0; i--) if ($.call(f, self, this[i], i, this)) return i; return -1; },
  forEach(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = 0; i < n; i++) $.call(f, self, this[i], i, this); },
  includes(v, from = undefined) { const n = validT(this)[3]; if (n === 0) return false; for (let i = place(from, n, 0); i < n; i++) if ($.sameZero(this[i], v)) return true; return false; },
  indexOf(v, from = undefined) { const n = validT(this)[3]; if (n === 0) return -1; for (let i = place(from, n, 0); i < n; i++) if (i in this && this[i] === v) return i; return -1; },
  join(by) { const n = validT(this)[3]; by = by === undefined ? "," : $.toStr(by); let s = ""; for (let i = 0; i < n; i++) { if (i > 0) s += by; const v = this[i]; if (v !== undefined) s += $.toStr(v); } return s; },
  keys() { validT(this); return $.arrayIter(this, 0); },
  lastIndexOf(v) { const n = validT(this)[3]; if (n === 0) return -1; let i = arguments.length > 1 ? $.toInt(arguments[1]) : n - 1; i = i >= 0 ? Math_min(i, n - 1) : n + i; for (; i >= 0; i--) if (i in this && this[i] === v) return i; return -1; },
  map(f, self = undefined) { const n = validT(this)[3]; needFn(f); const a = typedSpecies(this, [n], n); for (let i = 0; i < n; i++) a[i] = $.call(f, self, this[i], i, this); return a; },
  reduce(f) { const n = validT(this)[3]; needFn(f); let i = 0, acc; if (arguments.length > 1) acc = arguments[1]; else { if (n === 0) fail("Reduce of empty array with no initial value"); acc = this[i++]; } for (; i < n; i++) acc = $.call(f, undefined, acc, this[i], i, this); return acc; },
  reduceRight(f) { const n = validT(this)[3]; needFn(f); let i = n - 1, acc; if (arguments.length > 1) acc = arguments[1]; else { if (n === 0) fail("Reduce of empty array with no initial value"); acc = this[i--]; } for (; i >= 0; i--) acc = $.call(f, undefined, acc, this[i], i, this); return acc; },
  reverse() { const n = validT(this)[3]; for (let i = 0, j = n - 1; i < j; i++, j--) { const v = this[i]; this[i] = this[j]; this[j] = v; } return this; },
  set(from) {
    const t = infoT(this), at = $.toInt(arguments.length > 1 ? arguments[1] : 0); if (at < 0) throw $.range("offset is out of bounds");
    if (t[4] || isGone(t[1])) fail("Cannot perform set on a detached ArrayBuffer");
    const s = $.typedInfo(from); let list = from, n;
    if (s !== undefined) { if (s[4] || isGone(s[1])) fail("Cannot perform set on a detached ArrayBuffer"); n = s[3]; if (bigKind(s[0]) !== bigKind(t[0])) fail("Cannot mix BigInt and other types"); if (s[1] === t[1]) { list = []; for (let i = 0; i < n; i++) $.put(list, i, from[i]); } }
    else { list = $.toObject(from); n = $.len(list); }
    if (at + n > t[3]) throw $.range("offset is out of bounds");
    for (let i = 0; i < n; i++) this[at + i] = list[i];
  },
  slice(start, end) {
    const t = validT(this), n = t[3], from = place(start, n, 0), to = place(end, n, n), count = Math_max(to - from, 0), a = typedSpecies(this, [count], count);
    if (count > 0) { const last = Math_min(to, validT(this)[3]), b = $.typedInfo(a); if (b[0] === t[0]) $.bufferCopy(b[1], b[2], t[1], t[2] + from * t[5], (last - from) * t[5]); else for (let i = from, k = 0; i < last; i++, k++) a[k] = this[i]; }
    return a;
  },
  some(f, self = undefined) { const n = validT(this)[3]; needFn(f); for (let i = 0; i < n; i++) if ($.call(f, self, this[i], i, this)) return true; return false; },
  sort(by) { needOrder(by); const n = validT(this)[3], out = sortTyped(this, n, by); for (let i = 0; i < n; i++) this[i] = out[i]; return this; },
  subarray(start, end) { const t = infoT(this), n = t[4] ? 0 : t[3], from = place(start, n, 0), args = [t[1], t[2] + from * t[5]]; if (!(t[6] && end === undefined)) $.put(args, 2, Math_max(place(end, n, n) - from, 0)); return typedSpecies(this, args); },
  toLocaleString() { const n = validT(this)[3]; let s = ""; for (let i = 0; i < n; i++) { if (i > 0) s += ","; const v = this[i]; if (v !== undefined && v !== null) s += $.toStr(v.toLocaleString()); } return s; },
  toReversed() { const i = validT(this), n = i[3], a = new typedCtors[i[0]](n); for (let k = 0; k < n; k++) a[k] = this[n - 1 - k]; return a; },
  toSorted(by) { needOrder(by); const i = validT(this), n = i[3], a = new typedCtors[i[0]](n), out = sortTyped(this, n, by); for (let k = 0; k < n; k++) a[k] = out[k]; return a; },
  values() { validT(this); return $.arrayIter(this, 1); },
  with(at, v) { const i = validT(this), n = i[3]; let k = $.toInt(at); if (k < 0) k += n; v = numeric(i, v); if (!(k in this) || k < 0 || k >= $.typedInfo(this)[3]) throw $.range("Invalid typed array index"); const a = new typedCtors[i[0]](n); for (let j = 0; j < n; j++) a[j] = j === k ? v : this[j]; return a; },
});
const bigKind = (t) => t === 9 || t === 10;
const sortTyped = (o, n, by) => { const l = []; for (let i = 0; i < n; i++) $.put(l, i, o[i]); return by === undefined ? mergeSort(l, (a, b) => a < b || (a === b ? a === 0 && 1 / a < 1 / b : b !== b && a === a)) : mergeSort(l, (a, b) => $.toNum($.call(by, undefined, a, b)) < 0); };
define(TypedArrayPrototype, "toString", ArrayPrototype.toString); define(TypedArrayPrototype, iterator, TypedArrayPrototype.values);
{
  const names = [["Int8Array", 1], ["Uint8Array", 1], ["Uint8ClampedArray", 1], ["Int16Array", 2], ["Uint16Array", 2], ["Int32Array", 4], ["Uint32Array", 4], ["Float32Array", 4], ["Float64Array", 8], ["BigInt64Array", 8], ["BigUint64Array", 8], ["Float16Array", 2]];
  for (let t = 0; t < names.length; t++) {
    const name = names[t][0], size = names[t][1], proto = $.create(TypedArrayPrototype);
    const C = {
      [name]: function (v, offset, length) {
        if (new.target === undefined) fail("Constructor " + name + " requires 'new'");
        if (!isObj(v)) { const n = toIndex(v), o = $.create(protoFrom(new.target, proto)); return $.typed(o, t, newBuffer(n * size), 0, n); }
        const o = $.create(protoFrom(new.target, proto)), kind = $.kind(v);
        if (kind === "ArrayBuffer") {
          const at = toIndex(offset); if (at % size !== 0) throw $.range("start offset of " + name + " should be a multiple of " + size);
          let n; if (length !== undefined) n = toIndex(length);
          if (isGone(v)) fail("Cannot perform Construct on a detached ArrayBuffer");
          const total = $.bufferLen(v);
          if (n === undefined) { if (infoOf(v)?.max !== undefined) { if (at > total) throw $.range("Start offset " + at + " is outside the bounds of the buffer"); return $.typed(o, t, v, at); } if (total % size !== 0) throw $.range("byte length of " + name + " should be a multiple of " + size); if (at > total) throw $.range("Start offset " + at + " is outside the bounds of the buffer"); n = (total - at) / size; }
          else if (at + n * size > total) throw $.range("Invalid typed array length: " + n);
          return $.typed(o, t, v, at, n);
        }
        let list = v;
        if (kind === "Typed") { const s = validT(v); if (bigKind(s[0]) !== bigKind(t)) fail("Cannot mix BigInt and other types"); }
        else { const using = method(v, iterator); if (using !== undefined && !(using === ArrayPrototype.values && $.dense(v) && ArrayIteratorPrototype.next === $["ArrayIterator.next"])) { list = []; const u = direct($.call(using, v)); for (let r; !(r = step(u)).done;) $.put(list, list.length, r.value); } }
        const n = $.len(list); if (n * size > 1073741824) throw $.range("Invalid typed array length: " + n);
        $.typed(o, t, newBuffer(n * size), 0, n);
        for (let i = 0; i < n; i++) o[i] = list[i];
        return o;
      },
    }[name];
    define(C, "length", 3, 4); $.setProto(C, TypedArray); ctor(C, proto);
    define(C, "BYTES_PER_ELEMENT", size, 0); define(proto, "BYTES_PER_ELEMENT", size, 0);
    $.put(typedCtors, t, C); $.intrinsic("typed", proto);
  }
}
{
  const at = (v, off) => { if ($.kind(v) !== "DataView") fail("Receiver is not a DataView"); };
  const span = (v) => { const i = $.inner(v), total = $.bufferLen(i[0]); if (isGone(i[0]) || i[1] > total || (i[2] !== undefined && i[1] + i[2] > total)) fail("Cannot perform DataView method on an out-of-bounds or detached ArrayBuffer"); return i[2] ?? total - i[1]; };
  const DataView = class DataView {
    constructor(buffer) {
      isBuffer(buffer); const from = toIndex(arguments[1]); if (isGone(buffer)) fail("Cannot perform DataView on a detached ArrayBuffer"); let total = $.bufferLen(buffer); if (from > total) throw $.range("Start offset " + from + " is outside the bounds of the buffer");
      const given = arguments[2], follows = given === undefined && infoOf(buffer)?.max !== undefined; let n; if (given === undefined) n = total - from; else { n = toIndex(given); if (from + n > total) throw $.range("Invalid DataView length " + n); }
      if (isGone(buffer)) fail("The buffer is detached"); total = $.bufferLen(buffer); if (from > total || (!follows && from + n > total)) throw $.range("Invalid DataView length");
      $.become(this, "DataView", buffer, from, follows ? undefined : n);
    }
    get buffer() { at(this); return $.inner(this)[0]; }
    get byteLength() { at(this); return span(this); }
    get byteOffset() { at(this); span(this); return $.inner(this)[1]; }
  };
  const kinds = [["Int8", 0, 1], ["Uint8", 1, 1], ["Int16", 3, 2], ["Uint16", 4, 2], ["Int32", 5, 4], ["Uint32", 6, 4], ["Float32", 7, 4], ["Float64", 8, 8], ["BigInt64", 9, 8], ["BigUint64", 10, 8], ["Float16", 11, 2]];
  for (let i = 0; i < kinds.length; i++) {
    const [name, t, size] = kinds[i];
    $.methods(DataView.prototype, {
      ["get" + name](offset) { at(this); const k = toIndex(offset), little = !!arguments[1]; if (k + size > span(this)) throw $.range("Offset is outside the bounds of the DataView"); const s = $.inner(this); return $.readElem(s[0], s[1] + k, t, !little); },
      ["set" + name](offset, value) { at(this); const k = toIndex(offset), v = numeric([t], value), little = !!arguments[2]; if (k + size > span(this)) throw $.range("Offset is outside the bounds of the DataView"); const s = $.inner(this); $.writeElem(s[0], s[1] + k, t, v, !little); },
    });
  }
  keyed(DataView, "DataView");
}

// Dates, which all happen in UTC

const DAY = 86400000;
const dayOf = (y, m, d) => { y += Math_floor(m / 12); m = ((m % 12) + 12) % 12; const a = m < 2 ? y - 1 : y, era = Math_floor(a / 400), yoe = a - era * 400, mp = (m + 10) % 12, doy = Math_floor((153 * mp + 2) / 5) + d - 1; return era * 146097 + yoe * 365 + Math_floor(yoe / 4) - Math_floor(yoe / 100) + doy - 719468; };
const makeTime = (y, m, d, h, min, s, ms) => { const all = y + m + d + h + min + s + ms; if (all - all !== 0) return NaN; return (dayOf($.toInt(y), $.toInt(m), 1) + $.toInt(d) - 1) * DAY + $.toInt(h) * 3600000 + $.toInt(min) * 60000 + $.toInt(s) * 1000 + $.toInt(ms); };
const clip = (t) => t - t !== 0 || t > 8.64e15 || t < -8.64e15 ? NaN : $.toInt(t);
const parts = (t) => { const days = Math_floor(t / DAY), left = t - days * DAY, z = days + 719468, era = Math_floor(z / 146097), doe = z - era * 146097, yoe = Math_floor((doe - Math_floor(doe / 1460) + Math_floor(doe / 36524) - Math_floor(doe / 146096)) / 365), doy = doe - (365 * yoe + Math_floor(yoe / 4) - Math_floor(yoe / 100)), mp = Math_floor((5 * doy + 2) / 153), d = doy - Math_floor((153 * mp + 2) / 5) + 1, m = mp < 10 ? mp + 2 : mp - 10; return [yoe + era * 400 + (m < 2 ? 1 : 0), m, d, Math_floor(left / 3600000), Math_floor(left / 60000) % 60, Math_floor(left / 1000) % 60, left % 1000, (((days + 4) % 7) + 7) % 7]; };
const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const two = (n) => (n < 10 ? "0" : "") + n, three = (s) => $.cut(s, 0, 3);
const yearText = (y) => { const s = "" + (y < 0 ? -y : y); return (y < 0 ? "-" : "") + $.repeat("0", s.length < 4 ? 4 - s.length : 0) + s; };
const dateText = (p) => three(dayNames[p[7]]) + " " + three(monthNames[p[1]]) + " " + two(p[2]) + " " + yearText(p[0]);
const timeText = (p) => two(p[3]) + ":" + two(p[4]) + ":" + two(p[5]) + " GMT+0000 (Coordinated Universal Time)";
const isoText = (t) => { const p = parts(t), y = p[0], a = y < 0 ? -y : y, ys = "" + a; return (y < 0 || y > 9999 ? (y < 0 ? "-" : "+") + $.repeat("0", 6 - ys.length) + ys : $.repeat("0", 4 - ys.length) + ys) + "-" + two(p[1] + 1) + "-" + two(p[2]) + "T" + two(p[3]) + ":" + two(p[4]) + ":" + two(p[5]) + "." + (p[6] < 100 ? "0" : "") + two(p[6]) + "Z"; };
const isoShape = $.regexMake({ lastIndex: 0 }, "^([+-]\\d{6}|\\d{4})(?:-(\\d\\d)(?:-(\\d\\d))?)?(?:T(\\d\\d):(\\d\\d)(?::(\\d\\d)(?:[.,](\\d{1,9}))?)?(Z|[+-]\\d\\d:?\\d\\d)?)?$", "");
const parseDate = (s) => {
  const m = $.regexRun(isoShape, s, 0);
  if (m !== null) {
    if (m[1] === "-000000") return NaN;
    const mo = m[2] === undefined ? 1 : +m[2], d = m[3] === undefined ? 1 : +m[3], h = +(m[4] ?? 0), mi = +(m[5] ?? 0), se = +(m[6] ?? 0), ms = m[7] === undefined ? 0 : $.toInt(+("0." + m[7]) * 1000);
    if (mo < 1 || mo > 12 || d < 1 || d > parts(makeTime(+m[1], mo, 0, 0, 0, 0, 0))[2] || h > 24 || (h === 24 && (mi || se || ms)) || mi > 59 || se > 59) return NaN;
    let t = makeTime(+m[1], mo - 1, d, h, mi, se, ms);
    if (m[8] !== undefined && m[8] !== "Z") { const z = m[8], o = +$.cut(z, 1, 3) * 60 + +$.cut(z, z.length - 2, z.length); t -= (z[0] === "-" ? -1 : 1) * o * 60000; }
    return clip(t);
  }
  // Anything else: pick out the words and numbers in whatever order they come.
  let y, mo, d, h = 0, mi = 0, se = 0, zone = 0, pm;
  const n = s.length; let i = 0; const nums = [];
  while (i < n) {
    const c = s[i];
    if (c >= "0" && c <= "9") {
      let j = i; while (j < n && s[j] >= "0" && s[j] <= "9") j++;
      const v = +$.cut(s, i, j);
      if (s[j] === ":") { h = v; let k = j + 1, e = k; while (e < n && s[e] >= "0" && s[e] <= "9") e++; if (e === k) return NaN; mi = +$.cut(s, k, e); if (s[e] === ":") { k = e + 1; e = k; while (e < n && s[e] >= "0" && s[e] <= "9") e++; se = +$.cut(s, k, e); if (s[e] === ".") { e++; while (e < n && s[e] >= "0" && s[e] <= "9") e++; } } j = e; }
      else if (j - i >= 3) y = v; else $.put(nums, nums.length, v);
      i = j; continue;
    }
    if ((c === "+" || c === "-") && (h || mi || se || zone === "utc" || y !== undefined) && s[i + 1] >= "0" && s[i + 1] <= "9") { let j = i + 1; while (j < n && (s[j] >= "0" && s[j] <= "9" || s[j] === ":")) j++; const z = $.strSplit($.cut(s, i + 1, j), ":", 9).join(""); if (z.length >= 3) { zone = (c === "-" ? -1 : 1) * (+$.cut(z, 0, z.length - 2) * 60 + +$.cut(z, z.length - 2, z.length)); i = j; continue; } }
    if (c === "(") { while (i < n && s[i] !== ")") i++; i++; continue; }
    const l = $.call($["String.toLowerCase"], c);
    if (l >= "a" && l <= "z") {
      let j = i; while (j < n && (s[j] >= "a" && s[j] <= "z" || s[j] >= "A" && s[j] <= "Z")) j++;
      const w = $.call($["String.toLowerCase"], $.cut(s, i, j)); let known = false;
      if (w === "am" || w === "pm") { pm = w; known = true; } else if (w === "gmt" || w === "utc" || w === "z" || w === "t") known = true;
      else if (w === "est" || w === "edt" || w === "cst" || w === "cdt" || w === "mst" || w === "mdt" || w === "pst" || w === "pdt") { zone = { est: -300, edt: -240, cst: -360, cdt: -300, mst: -420, mdt: -360, pst: -480, pdt: -420 }[w]; known = true; }
      else if (w.length >= 3) { const k = three(w); for (let q = 0; q < 12; q++) if (k === $.call($["String.toLowerCase"], three(monthNames[q]))) { mo = q; known = true; } for (let q = 0; q < 7; q++) if (k === $.call($["String.toLowerCase"], three(dayNames[q]))) known = true; }
      if (!known) return NaN;
      i = j; continue;
    }
    i++;
  }
  let at = 0;
  if (mo === undefined) mo = nums[at++] - 1;
  d = nums[at++] ?? 1;
  if (y === undefined) { y = nums[at]; if (y === undefined) return NaN; y += y < 50 ? 2000 : 1900; }
  if (pm === "pm" && h < 12) h += 12; if (pm === "am" && h === 12) h = 0;
  if (!(mo >= 0 && mo < 12) || d < 1 || d > 31 || h > 24 || mi > 59 || se > 59) return NaN;
  return clip(makeTime(y, mo, d, h, mi, se, 0) - zone * 60000);
};
const DatePrototype = {};
function Date(year, month, date, hours, minutes, seconds, ms) {
  const n = arguments.length;
  if (new.target === undefined) { const p = parts($.now()); return dateText(p) + " " + timeText(p); }
  let t;
  if (n === 0) t = $.now();
  else if (n === 1) { if ($.kind(year) === "Date") t = $.date(year); else { const v = $.toPrimitive(year, 0); t = typeof v === "string" ? parseDate(v) : clip($.toNum(v)); } }
  else t = clip(fromParts(arguments));
  return $.become($.create(protoFrom(new.target, DatePrototype)), "Date", t);
}
const fromParts = (a) => { const v = [NaN, 0, 1, 0, 0, 0, 0]; for (let i = 0; i < 7 && i < a.length; i++) v[i] = $.toNum(a[i]); let y = v[0]; if (y === y) { const w = $.toInt(y); if (w >= 0 && w <= 99) y = 1900 + w; } return makeTime(y, v[1], v[2], v[3], v[4], v[5], v[6]); };
ctor(Date, DatePrototype, {
  now() { return $.now(); },
  parse(s) { return parseDate($.toStr(s)); },
  UTC(year) { return clip(fromParts(arguments)); },
});
define(Date.UTC, "length", 7, 4);
const need = (t) => { if (t !== t) throw $.range("Invalid time value"); return t; };
$.methods(DatePrototype, {
  toString() { const t = $.date(this); if (t !== t) return "Invalid Date"; const p = parts(t); return dateText(p) + " " + timeText(p); },
  toDateString() { const t = $.date(this); return t !== t ? "Invalid Date" : dateText(parts(t)); },
  toTimeString() { const t = $.date(this); return t !== t ? "Invalid Date" : timeText(parts(t)); },
  toISOString() { return isoText(need($.date(this))); },
  toUTCString() { const t = $.date(this); if (t !== t) return "Invalid Date"; const p = parts(t); return three(dayNames[p[7]]) + ", " + two(p[2]) + " " + three(monthNames[p[1]]) + " " + yearText(p[0]) + " " + two(p[3]) + ":" + two(p[4]) + ":" + two(p[5]) + " GMT"; },
  toLocaleString(locales = undefined, options = undefined) { const t = $.date(this); return t !== t ? "Invalid Date" : formatDate(t, options, 3); },
  toLocaleDateString(locales = undefined, options = undefined) { const t = $.date(this); return t !== t ? "Invalid Date" : formatDate(t, options, 1); },
  toLocaleTimeString(locales = undefined, options = undefined) { const t = $.date(this); return t !== t ? "Invalid Date" : formatDate(t, options, 2); },
  getTimezoneOffset() { const t = $.date(this); return t !== t ? t : 0; },
  getYear() { const t = $.date(this); return t !== t ? t : parts(t)[0] - 1900; },
  setYear(year) { let t = $.date(this); const y = $.toNum(year); if (y !== y) return $.date(this, NaN); const w = $.toInt(y), p = t !== t ? [0, 0, 1, 0, 0, 0, 0] : parts(t); return $.date(this, clip(makeTime(w >= 0 && w <= 99 ? 1900 + w : y, p[1], p[2], p[3], p[4], p[5], p[6]))); },
  getTime() { return $.date(this); },
  setTime(v) { $.date(this); return $.date(this, clip($.toNum(v))); },
  valueOf() { return $.date(this); },
  toJSON(key) { const o = $.toObject(this), v = $.toPrimitive(o, 1); return typeof v === "number" && v - v !== 0 ? null : o.toISOString(); },
});
{
  const names = ["FullYear", "Month", "Date", "Hours", "Minutes", "Seconds", "Milliseconds", "Day"], sizes = [3, 2, 1, 4, 3, 2, 1];
  for (let i = 0; i < 8; i++) for (const utc of ["", "UTC"]) {
    $.methods(DatePrototype, { ["get" + utc + names[i]]() { const t = $.date(this); return t !== t ? t : parts(t)[i]; } });
    if (i > 6) continue;
    const f = { ["set" + utc + names[i]](v) {
      const t = $.date(this), n = arguments.length, last = i < 3 ? 3 : 7, got = [];
      $.put(got, 0, $.toNum(v)); for (let k = 1; k < n && i + k < last; k++) $.put(got, k, $.toNum(arguments[k]));
      if (t !== t && i !== 0) return t;
      const p = t !== t ? [0, 0, 1, 0, 0, 0, 0] : parts(t);
      for (let k = 0; k < got.length; k++) p[i + k] = got[k];
      return $.date(this, clip(makeTime(p[0], p[1], p[2], p[3], p[4], p[5], p[6])));
    } }["set" + utc + names[i]];
    define(f, "length", sizes[i], 4); define(DatePrototype, f.name, f);
  }
}
define(DatePrototype, "toGMTString", DatePrototype.toUTCString);
$.methods(DatePrototype, { [toPrimitive](hint) {
  needObj(this); if (hint !== "string" && hint !== "default" && hint !== "number") fail("Invalid hint: " + (typeof hint === "symbol" ? "Symbol()" : hint));
  for (const name of hint === "number" ? ["valueOf", "toString"] : ["toString", "valueOf"]) { const f = this[name]; if ($.isFn(f)) { const v = $.call(f, this); if (!isObj(v)) return v; } }
  fail("Cannot convert object to primitive value");
} }, 4);
const formatDate = (t, o, what) => {
  const p = parts(t), given = o !== undefined && o !== null, has = (k) => given && o[k] !== undefined;
  const clock = (sec) => { const h = p[3] % 12 || 12, full = given && (o.hour12 === false || o.hourCycle === "h23"); return (full ? two(p[3]) : h) + ":" + two(p[4]) + (sec ? ":" + two(p[5]) : "") + (full ? "" : p[3] < 12 ? " AM" : " PM"); };
  let date = "", time = "";
  if (has("dateStyle") || has("timeStyle")) {
    const s = o.dateStyle; if (s !== undefined) date = s === "short" ? p[1] + 1 + "/" + p[2] + "/" + $.cut(yearText(p[0]), 2, 4) : (s === "full" ? dayNames[p[7]] + ", " : "") + (s === "medium" ? three(monthNames[p[1]]) : monthNames[p[1]]) + " " + p[2] + ", " + p[0];
    if (o.timeStyle !== undefined) time = clock(o.timeStyle !== "short");
  } else {
    const anyDate = has("year") || has("month") || has("day") || has("weekday"), anyTime = has("hour") || has("minute") || has("second");
    if (!anyDate && !anyTime) { if (what & 1) date = p[1] + 1 + "/" + p[2] + "/" + p[0]; if (what & 2) time = clock(true); }
    if (anyDate) {
      const m = o.month, words = m === "long" || m === "short", day = has("day") ? (o.day === "2-digit" ? two(p[2]) : "" + p[2]) : "", year = has("year") ? (o.year === "2-digit" ? two(p[0] % 100) : "" + p[0]) : "", wd = has("weekday") ? (o.weekday === "long" ? dayNames[p[7]] : three(dayNames[p[7]])) : "";
      if (words || m === undefined) { const mo = words ? (m === "long" ? monthNames[p[1]] : three(monthNames[p[1]])) : ""; date = mo + (mo && day ? " " : "") + day + ((mo || day) && year ? (day ? ", " : " ") : "") + year; }
      else { const l = []; $.put(l, 0, m === "2-digit" ? two(p[1] + 1) : "" + (p[1] + 1)); if (day) $.put(l, l.length, day); if (year) $.put(l, l.length, year); for (let i = 0; i < l.length; i++) date += (i ? "/" : "") + l[i]; }
      if (wd) date = wd + (date ? ", " + date : "");
    }
    if (anyTime) time = has("minute") || has("second") ? clock(has("second")) : (o.hour12 === false ? two(p[3]) : (p[3] % 12 || 12) + (p[3] < 12 ? " AM" : " PM"));
  }
  return date && time ? date + ", " + time : date + time;
};

// The little of `Intl` that pages lean on, in American English

{
  const Intl = {};
  const state = new_weak(), of = (o) => (isObj(o) ? $.tableHas(state, "WeakMap", o, 1) : undefined) ?? fail("Method called on incompatible receiver");
  const add = (name, make, members) => {
    const C = { [name]: function (locales, options) { const o = $.create(new.target === undefined ? C.prototype : protoFrom(new.target, C.prototype)); $.tableAdd(state, "WeakMap", o, { ...options }); return o; } }[name];
    define(C, "length", 0, 4); $.fixed(C); $.methods(C, { supportedLocalesOf(l) { return l === undefined ? [] : typeof l === "string" ? [l] : [...l]; } }); $.methods(C.prototype, { resolvedOptions() { return { locale: "en-US", numberingSystem: "latn", timeZone: "UTC", calendar: "gregory", ...of(this) }; } }); $.methods(C.prototype, members); Name(C.prototype, "Intl." + name); define(Intl, name, C);
  };
  add("NumberFormat", 0, { get format() { const o = of(this); return (v) => formatNumber(typeof v === "bigint" ? $.bigNum(v) : $.toNum(v), o); }, formatToParts(v) { return [{ type: "literal", value: formatNumber($.toNum(v), of(this)) }]; } });
  add("DateTimeFormat", 0, { get format() { const o = of(this); return (v) => formatDate(need(v === undefined ? $.now() : clip($.toNum(v))), o, 1); }, formatToParts(v) { return [{ type: "literal", value: formatDate(v === undefined ? $.now() : $.toNum(v), of(this), 1) }]; } });
  add("Collator", 0, { get compare() { return (a, b) => compareText($.toStr(a), $.toStr(b)); } });
  add("PluralRules", 0, { select(n) { return of(this).type === "ordinal" ? (n % 10 === 1 && n % 100 !== 11 ? "one" : n % 10 === 2 && n % 100 !== 12 ? "two" : n % 10 === 3 && n % 100 !== 13 ? "few" : "other") : n === 1 ? "one" : "other"; } });
  add("ListFormat", 0, { format(list) { const l = [...list], n = l.length, w = of(this).type === "disjunction" ? "or" : "and"; return n < 2 ? n ? l[0] : "" : n === 2 ? l[0] + " " + w + " " + l[1] : l.slice(0, -1).join(", ") + ", " + w + " " + l[n - 1]; } });
  add("RelativeTimeFormat", 0, { format(v, unit) { v = $.toNum(v); const u = $.toStr(unit), one = u[u.length - 1] === "s" ? $.cut(u, 0, u.length - 1) : u, a = v < 0 ? -v : v; if (of(this).numeric === "auto" && one === "day" && a < 2) return v === 0 ? "today" : v > 0 ? "tomorrow" : "yesterday"; const s = formatNumber(a) + " " + one + (a === 1 ? "" : "s"); return v < 0 || $["Object.is"](v, -0) ? s + " ago" : "in " + s; } });
  add("Segmenter", 0, { segment(s) { return [...$.toStr(s)].map((segment, index) => ({ segment, index })); } });
  $.methods(Intl, { getCanonicalLocales(l) { return l === undefined ? [] : typeof l === "string" ? [l] : [...l]; } });
  Name(Intl, "Intl"); define(global, "Intl", Intl);
}

define(global, "globalThis", global);
