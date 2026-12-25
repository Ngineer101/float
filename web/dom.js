"use strict";
// The document as scripts see it. `$` holds the functions Float itself provides.
const window = globalThis;
const beforeWeb = Object.getOwnPropertyNames(window);
const own = new WeakMap();
/** What the browser remembers about an object, out of the page's sight. */
const of = (o) => { let s = own.get(o); if (s === undefined) own.set(o, s = {}); return s; };
const isObj = (v) => v !== null && (typeof v === "object" || typeof v === "function");
const str = (v) => typeof v === "string" ? v : typeof v === "symbol" ? `${v}` : String(v);
const whole = (v) => { v = Number(v); return Number.isFinite(v) ? Math.trunc(v) : 0; };
const lower = (s) => s.replace(/[A-Z]+/g, (m) => m.toLowerCase());
const upper = (s) => s.replace(/[a-z]+/g, (m) => m.toUpperCase());
const need = (list, n, what) => { if (list.length < n) throw new TypeError(`${what}: ${n} argument${n > 1 ? "s" : ""} required, but only ${list.length} present.`); };

/** Puts interfaces on the global object the way browsers do, their members enumerable. */
const exposed = [];
const expose = (...list) => {
  for (const c of list) {
    $.hide(window, c.name, c, 5); exposed.push(c);
    if (c.prototype) Object.defineProperty(c.prototype, Symbol.toStringTag, { value: c.name, configurable: true });
  }
};
/** What gives a promise of its answer, and so of its failure too. */
const PROMISING = { Blob: ["arrayBuffer", "bytes", "text"], Request: ["arrayBuffer", "blob", "bytes", "formData", "json", "text"], Response: ["arrayBuffer", "blob", "bytes", "formData", "json", "text"], CustomElementRegistry: ["whenDefined"], HTMLImageElement: ["decode"], HTMLMediaElement: ["play"], IDBFactory: ["databases"], CSSStyleSheet: ["replace"], Document: ["exitFullscreen"], Element: ["requestFullscreen"] };
/** Once everything is there: what interfaces hold is enumerable and only works on objects of theirs. */
const dressAll = () => { for (const c of exposed) { $.dress(c, 0); if (c.prototype) $.dress(c.prototype, c === EventTarget ? 2 : 1, PROMISING[c.name]); } };
const constants = (c, list) => { for (const k in list) for (const o of [c, c.prototype]) Object.defineProperty(o, k, { value: list[k], enumerable: true }); };
/** Reports an error nobody caught, first to the page; what goes wrong meanwhile is only noted. */
let telling = false;
/** Set when something goes wrong, for those who have to know whether their listeners did well. */
let brokeAt = null;
/** An error as the console shows it. */
const spelled = (e) => { if (!isObj(e)) return str(e); const s = e.stack; if (typeof s !== "string" || !s) return str(e); let m = ""; try { m = str(e.message ?? ""); } catch { } return m && !s.includes(m) ? `${m}\n${s}` : s; };
const report = (e, w = window) => {
  brokeAt = true;
  if (telling) { $.log("Uncaught " + spelled(e)); return; }
  telling = true;
  try {
    const at = /\((\S+):(\d+):(\d+)\)|at (\S+):(\d+):(\d+)/.exec(isObj(e) && typeof e.stack === "string" ? e.stack : "");
    const init = { message: isObj(e) && "message" in e ? `Uncaught ${e.name}: ${e.message}` : `Uncaught ${str(e)}`, error: e, cancelable: true, filename: at?.[1] ?? at?.[4] ?? $.pageUrl(), lineno: +(at?.[2] ?? at?.[5] ?? 0), colno: +(at?.[3] ?? at?.[6] ?? 0) }, ev = new ErrorEvent("error", init);
    of(ev).trusted = true;
    if (!dispatch(w, ev)) return;
    if ($.worker()) { failUp(init); return; }
  } catch { } finally { telling = false; }
  $.log("Uncaught " + spelled(e));
};
const guard = (f, self, ...args) => { try { return Reflect.apply(f, self, args); } catch (e) { report(e); } };

// Errors

const CODES = { IndexSizeError: 1, HierarchyRequestError: 3, WrongDocumentError: 4, InvalidCharacterError: 5, NoModificationAllowedError: 7, NotFoundError: 8, NotSupportedError: 9, InUseAttributeError: 10, InvalidStateError: 11, SyntaxError: 12, InvalidModificationError: 13, NamespaceError: 14, InvalidAccessError: 15, TypeMismatchError: 17, SecurityError: 18, NetworkError: 19, AbortError: 20, URLMismatchError: 21, QuotaExceededError: 22, TimeoutError: 23, InvalidNodeTypeError: 24, DataCloneError: 25 };
class DOMException extends Error {
  #name; #message;
  constructor(message = "", name = "Error") { super(); this.#name = str(isObj(name) && name.name !== undefined ? name.name : name); this.#message = str(message); $.hide(this, "stack", `${this.#name}: ${this.#message}`, 7); }
  get name() { return this.#name; }
  get message() { return this.#message; }
  get code() { return CODES[this.#name] || 0; }
}
expose(DOMException);
{
  const legacy = { INDEX_SIZE_ERR: 1, DOMSTRING_SIZE_ERR: 2, HIERARCHY_REQUEST_ERR: 3, WRONG_DOCUMENT_ERR: 4, INVALID_CHARACTER_ERR: 5, NO_DATA_ALLOWED_ERR: 6, NO_MODIFICATION_ALLOWED_ERR: 7, NOT_FOUND_ERR: 8, NOT_SUPPORTED_ERR: 9, INUSE_ATTRIBUTE_ERR: 10, INVALID_STATE_ERR: 11, SYNTAX_ERR: 12, INVALID_MODIFICATION_ERR: 13, NAMESPACE_ERR: 14, INVALID_ACCESS_ERR: 15, VALIDATION_ERR: 16, TYPE_MISMATCH_ERR: 17, SECURITY_ERR: 18, NETWORK_ERR: 19, ABORT_ERR: 20, URL_MISMATCH_ERR: 21, QUOTA_EXCEEDED_ERR: 22, TIMEOUT_ERR: 23, INVALID_NODE_TYPE_ERR: 24, DATA_CLONE_ERR: 25 };
  constants(DOMException, legacy);
}
class QuotaExceededError extends DOMException {
  #quota = null; #asked = null;
  constructor(message = "", options = {}) {
    super(message, "QuotaExceededError");
    const n = (v) => { if (v === undefined) return null; v = Number(v); if (!Number.isFinite(v)) throw new TypeError("That is not a finite number"); if (v < 0) throw new RangeError("That is less than nothing"); return v; };
    this.#quota = n(options?.quota); this.#asked = n(options?.requested);
    if (this.#quota !== null && this.#asked !== null && this.#asked < this.#quota) throw new RangeError("More was allowed than was asked for");
  }
  get quota() { return this.#quota; }
  get requested() { return this.#asked; }
}
expose(QuotaExceededError);
const oops = (name, why) => { throw new DOMException(why, name); };

// Events

const phases = { NONE: 0, CAPTURING_PHASE: 1, AT_TARGET: 2, BUBBLING_PHASE: 3 };
class Event {
  constructor(type, init = undefined) {
    need(arguments, 1, "Event");
    if (init !== undefined && init !== null && !isObj(init)) throw new TypeError("The event's options are not an object");
    const s = of(this);
    s.type = str(type); s.bubbles = !!init?.bubbles; s.cancelable = !!init?.cancelable; s.composed = !!init?.composed;
    s.target = null; s.current = null; s.phase = 0; s.stop = false; s.now = false; s.prevented = false; s.ready = true; s.busy = false; s.trusted = false; s.path = []; s.time = performance.now();
  }
  get type() { return of(this).type; }
  get target() { return of(this).target; }
  get srcElement() { return of(this).target; }
  get currentTarget() { return of(this).current; }
  get eventPhase() { return of(this).phase; }
  get bubbles() { return of(this).bubbles; }
  get cancelable() { return of(this).cancelable; }
  get composed() { return of(this).composed; }
  get defaultPrevented() { return of(this).prevented; }
  get returnValue() { return !of(this).prevented; }
  set returnValue(v) { if (!v) this.preventDefault(); }
  get cancelBubble() { return of(this).stop; }
  set cancelBubble(v) { if (v) of(this).stop = true; }
  get timeStamp() { return of(this).time; }
  get isTrusted() { return of(this).trusted; }
  composedPath() {
    const s = of(this), path = s.path, at = s.current, out = [];
    if (!at || !path.length) return out;
    let i = 0, level = 0;
    for (let k = path.length - 1; k >= 0; k--) { if (path[k].closed) level++; if (path[k].at === at) { i = k; break; } if (path[k].slotted) level--; }
    out.push(at);
    for (let k = i - 1, now = level, max = level; k >= 0; k--) { if (path[k].closed) now++; if (now <= max) out.unshift(path[k].at); if (path[k].slotted) { now--; if (now < max) max = now; } }
    for (let k = i + 1, now = level, max = level; k < path.length; k++) { if (path[k].slotted) now++; if (now <= max) out.push(path[k].at); if (path[k].closed) { now--; if (now < max) max = now; } }
    return out;
  }
  stopPropagation() { of(this).stop = true; }
  stopImmediatePropagation() { const s = of(this); s.stop = s.now = true; }
  preventDefault() { const s = of(this); if (s.cancelable && !s.passive) s.prevented = true; }
  initEvent(type, bubbles = false, cancelable = false) {
    need(arguments, 1, "initEvent");
    const s = of(this);
    if (s.busy) return;
    s.ready = true; s.stop = s.now = s.prevented = false; s.trusted = false; s.target = null; s.type = str(type); s.bubbles = !!bubbles; s.cancelable = !!cancelable;
  }
}
constants(Event, phases);

const listenerOptions = (o) => typeof o === "boolean" ? { capture: o } : isObj(o) ? { capture: !!o.capture, once: !!o.once, passive: o.passive === undefined ? undefined : !!o.passive, signal: o.signal } : { capture: !!o };
class EventTarget {
  constructor() { }
  addEventListener(type, f, options = undefined) {
    need(arguments, 2, "addEventListener");
    const o = listenerOptions(options);
    if (isObj(options) && "signal" in options && options.signal !== undefined && !(options.signal instanceof AbortSignal)) throw new TypeError("signal is not an AbortSignal");
    if (f === null || f === undefined) return;
    if (!isObj(f)) throw new TypeError("The listener is not an object");
    if (o.signal?.aborted) return;
    type = str(type);
    const self = this ?? window, all = of(self).listeners ??= new Map();
    let list = all.get(type);
    if (!list) all.set(type, list = []);
    for (const l of list) if (l.f === f && l.capture === !!o.capture) return;
    const l = { f, capture: !!o.capture, once: !!o.once, passive: o.passive ?? ((type === "touchstart" || type === "touchmove" || type === "wheel") && (self === window || self === document || self === document.body)), gone: false };
    // Changing a copy keeps lists that are being walked as they were.
    all.set(type, [...list, l]);
    if (o.signal) o.signal.addEventListener("abort", () => this.removeEventListener(type, f, o));
  }
  removeEventListener(type, f, options = undefined) {
    need(arguments, 2, "removeEventListener");
    const o = listenerOptions(options), all = of(this ?? window).listeners;
    const list = all?.get(str(type));
    if (!list) return;
    for (const l of list) if (l.f === f && l.capture === !!o.capture) { l.gone = true; all.set(str(type), list.filter((x) => x !== l)); return; }
  }
  dispatchEvent(e) {
    if (!(e instanceof Event)) throw new TypeError("The event is not an Event");
    const s = of(e);
    if (s.busy || !s.ready) oops("InvalidStateError", "The event is already being dispatched.");
    s.trusted = false;
    return dispatch(this ?? window, e);
  }
}

/** The function an `onclick` attribute or property stands for. */
/** The window a node belongs to. */
const viewOf = (n) => { const d = docOf(n); return d === document ? window : of(d).view ?? window; };
const handlerOf = (o, type) => {
  const s = own.get(o);
  const set = s?.handlers?.[type];
  if (set !== undefined) return set.f;
  let from = o;
  if (o === window || s?.frameOf) { if (!windowEvents.has(type)) return null; from = o.document?.body; if (!from) return null; }
  if (!$.isNode(from) || from.nodeType !== 1) return null;
  if (o === from && windowEvents.has(type) && sinkOf(o, type) !== o) return null;
  const text = from.getAttribute("on" + type);
  if (text === null) return null;
  const kept = of(o).compiled ??= {};
  if (kept[type]?.text !== text) {
    let f = null;
    if (mayHave(docOf(from), "script-src-attr", text, from)) try { f = $.run(`(function on${type}(${type === "error" && o === window ? "event, source, lineno, colno, error" : "event"}) {\n${text}\n})`, location.href, viewOf(from)); } catch (e) { report(e); }
    kept[type] = { text, f };
  }
  return kept[type].f;
};
const windowEvents = new Set(["blur", "error", "focus", "load", "resize", "scroll", "afterprint", "beforeprint", "beforeunload", "hashchange", "languagechange", "message", "messageerror", "offline", "online", "pagehide", "pageshow", "popstate", "rejectionhandled", "storage", "unhandledrejection", "unload"]);

const invoke = (at, e, s, capture, phase) => {
  if (s.stop) return;
  s.current = at; s.phase = phase;
  const hidden = s.hidden === true;
  const list = own.get(at)?.listeners?.get(s.type);
  const handler = capture ? null : handlerOf(at, s.type);
  if (handler) {
    // A handler runs in its place among the listeners; most often it is alone.
    if (typeof handler === "function") {
      let r;
      const saved = window.event; window.event = hidden ? undefined : e;
      try { r = s.type === "error" && at === window && e instanceof ErrorEvent ? Reflect.apply(handler, at, [e.message, e.filename, e.lineno, e.colno, e.error]) : Reflect.apply(handler, at, [e]); } catch (x) { report(x); }
      window.event = saved;
      if (s.type === "error" && at === window && e instanceof ErrorEvent ? r === true : s.type === "beforeunload" ? r !== undefined && r !== null : r === false) e.preventDefault();
    }
  }
  if (!list) return;
  for (const l of list) {
    if (l.gone || l.capture !== capture) continue;
    if (s.now) return;
    if (l.once) at.removeEventListener ? Reflect.apply(EventTarget.prototype.removeEventListener, at, [s.type, l.f, l.capture]) : 0;
    s.passive = l.passive;
    const saved = window.event; window.event = hidden ? undefined : e;
    try {
      if (typeof l.f === "function") Reflect.apply(l.f, at, [e]);
      else { const h = l.f.handleEvent; if (typeof h !== "function") throw new TypeError("handleEvent is not a function"); Reflect.apply(h, l.f, [e]); }
    } catch (x) { report(x); }
    window.event = saved;
    s.passive = false;
  }
};
/** How many elements have a shadow root. Without any, much can be left out. */
let shadowCount = 0;
/** The slot that shows a node. */
const slotFor = (n) => shadowCount > 0 && own.get($.call($.nParent, n))?.shadow ? $.call($.slotOf, n) : null;
const parentOf = (o, e) => {
  if (o === window || own.get(o)?.frameOf) return null;
  if (!$.isNode(o)) return own.get(o)?.up ?? null;
  const p = $.call($.nParent, o);
  if (p !== null) return slotFor(o) ?? p;
  if (o.nodeType === 9) return of(e).type === "load" ? null : o === document ? window : of(o).view ?? null;
  const host = own.get(o)?.host;
  return host && (of(e).composed || o !== of(e).root) ? host : null;
};
/** Whether the tree that `root` tops holds `n`, or a shadow tree in it does. */
const holds = (root, n) => { for (; n && $.isNode(n); n = own.get(n)?.host ?? null) { n = $.call($.nRoot, n); if (n === root) return true; } return false; };
/** What stands for `a` where `b` can see it. */
const retarget = (a, b) => {
  if (shadowCount === 0) return a;
  while (a && $.isNode(a)) { const r = $.call($.nRoot, a), host = own.get(r)?.host; if (!host || $.isNode(b) && holds(r, b)) break; a = host; }
  return a;
};
const isRootOf = (n, mode) => { const s = own.get(n); return !!s?.host && s.mode === mode; };
const dispatch = (target, e) => {
  const s = of(e), other = s.more?.relatedTarget ?? null, touching = other !== null && $.isNode(other);
  s.busy = true;
  s.target = target;
  s.root = $.isNode(target) ? $.call($.nRoot, target) : null;
  const path = [], add = (at, shown, slotted) => path.push({ at, target: shown, related: touching ? retarget(other, at) : other, hidden: shadowCount > 0 && $.isNode(at) && !!own.get($.call($.nRoot, at))?.host, closed: shadowCount > 0 && isRootOf(at, "closed"), slotted });
  let clear = false;
  if (!touching || target !== retarget(other, target) || target === other) {
    add(target, target, false);
    let shown = target;
    const root = s.root;
    for (let was = target, at = parentOf(target, e); at !== null; was = at, at = parentOf(at, e)) {
      const slotted = shadowCount > 0 && $.isNode(was) && $.isNode(at) && $.call($.nParent, was) !== at && own.get(was)?.host !== at && isRootOf($.call($.nRoot, at), "closed");
      if (!$.isNode(at) || $.isNode(shown) && holds($.call($.nRoot, shown), at)) add(at, null, slotted);
      else if (touching && at === retarget(other, at)) break;
      else { shown = at; add(at, at, slotted); }
    }
    s.path = path;
    for (let i = path.length - 1; i >= 0; i--) if (path[i].target !== null) { const f = (n) => n && $.isNode(n) && !!own.get($.call($.nRoot, n))?.host; clear = f(path[i].target) || f(path[i].related); break; }
    const clicks = s.type === "click" && e instanceof MouseEvent;
    let act = null, undo = null;
    if (clicks) { const near = path[0]; if ($.isNode(near.at) && near.at.nodeType === 1 && activates(near.at)) act = near.at; else if (s.bubbles) for (const p of path) if ($.isNode(p.at) && p.at.nodeType === 1 && activates(p.at)) { act = p.at; break; } }
    if (act) undo = before(act);
    // Each stop sees the target that is known in its own tree.
    const seen = []; for (let i = 0, t = null, r = null; i < path.length; i++) { t = path[i].target ?? t; seen.push(t); }
    const set = (i) => { s.target = seen[i]; s.hidden = path[i].hidden; if (touching) s.more.relatedTarget = path[i].related; };
    for (let i = path.length - 1; i >= 0; i--) { set(i); invoke(path[i].at, e, s, true, path[i].target !== null ? 2 : 1); }
    for (let i = 0; i < path.length; i++) {
      const hit = path[i].target !== null;
      if (!hit && !s.bubbles) continue;
      set(i);
      invoke(path[i].at, e, s, false, hit ? 2 : 3);
    }
    s.phase = 0; s.current = null; s.busy = false; s.stop = s.now = false; s.path = [];
    if (clear) { s.target = null; if (touching) s.more.relatedTarget = null; }
    if (act) { if (s.prevented) undo?.(); else activate(act, e, undo !== null); }
    return !s.prevented;
  }
  s.phase = 0; s.current = null; s.busy = false; s.stop = s.now = false; s.path = [];
  return !s.prevented;
};
/** Fires an event that comes from the browser itself. */
const fire = (target, type, init = undefined, Class = Event) => {
  const e = new Class(type, init);
  of(e).trusted = true;
  return dispatch(target, e);
};
/** Adds `onclick` and its like to an interface. */
/** Where a handler goes: what a body is given for the window is the window's. */
const sinkOf = (o, type) => o === undefined || o === null ? window : windowEvents.has(type) && $.isNode(o) && o.nodeType === 1 && (o.localName === "body" || o.localName === "frameset") && o.namespaceURI === HTML ? (docOf(o) === document ? window : of(docOf(o)).view ?? o) : o;
const handlers = (proto, names) => {
  for (const type of names) {
    Object.defineProperty(proto, "on" + type, {
      enumerable: true, configurable: true,
      get() { return handlerOf(sinkOf(this, type), type); },
      set(f) { (of(sinkOf(this, type)).handlers ??= {})[type] = { f: isObj(f) ? f : null }; },
    });
  }
};
const globalEvents = ["abort", "auxclick", "beforeinput", "beforetoggle", "blur", "cancel", "canplay", "canplaythrough", "change", "click", "close", "contextmenu", "copy", "cuechange", "cut", "dblclick", "drag", "dragend", "dragenter", "dragleave", "dragover", "dragstart", "drop", "durationchange", "emptied", "ended", "error", "focus", "formdata", "input", "invalid", "keydown", "keypress", "keyup", "load", "loadeddata", "loadedmetadata", "loadstart", "mousedown", "mouseenter", "mouseleave", "mousemove", "mouseout", "mouseover", "mouseup", "paste", "pause", "play", "playing", "progress", "ratechange", "reset", "resize", "scroll", "scrollend", "securitypolicyviolation", "seeked", "seeking", "select", "slotchange", "stalled", "submit", "suspend", "timeupdate", "toggle", "volumechange", "waiting", "wheel", "touchstart", "touchmove", "touchend", "touchcancel", "pointerdown", "pointerup", "pointermove", "pointerover", "pointerout", "pointerenter", "pointerleave", "pointercancel", "gotpointercapture", "lostpointercapture", "selectstart", "selectionchange", "animationstart", "animationend", "animationiteration", "animationcancel", "transitionend", "transitionrun", "transitionstart", "transitioncancel"];

/** Makes an event interface whose options become read-only members. */
const eventClass = (name, Base, members) => {
  const made = { [name]: class extends Base {
    constructor(type, init = undefined) {
      need(arguments, 1, name);
      super(type, init);
      const s = of(this);
      s.more = { ...s.more };
      for (const k in members) if (wants[k] && init?.[k] !== undefined && init[k] !== null && !(init[k] instanceof wants[k]())) throw new TypeError(`The '${k}' of a ${name} is of another kind.`);
      if (name === "FormDataEvent" && !init?.formData) throw new TypeError("A FormDataEvent needs its formData.");
      for (const k in members) s.more[k] = init?.[k] === undefined ? (typeof members[k] === "function" ? members[k]() : members[k]) : typeof members[k] === "number" ? Number(init[k]) || 0 : typeof members[k] === "boolean" ? !!init[k] : typeof members[k] === "string" ? str(init[k]) : init[k];
    }
  } }[name];
  for (const k in members) Object.defineProperty(made.prototype, k, { get() { if (!own.has(this)) throw new TypeError("Illegal invocation"); return of(this).more?.[k]; }, enumerable: true, configurable: true });
  return made;
};
/** Members of events that take only one kind of object, or null. */
const wants = { submitter: () => HTMLElement, formData: () => FormData, relatedTarget: () => EventTarget };
const CustomEvent = eventClass("CustomEvent", Event, { detail: null });
CustomEvent.prototype.initCustomEvent = function (type, bubbles, cancelable, detail) { if (of(this).busy) return; this.initEvent(type, bubbles, cancelable); of(this).more.detail = detail ?? null; };
const UIEvent = eventClass("UIEvent", Event, { view: null, detail: 0, which: 0 });
UIEvent.prototype.initUIEvent = function (type, bubbles, cancelable, view, detail) { this.initEvent(type, bubbles, cancelable); of(this).more.view = view ?? null; of(this).more.detail = detail | 0; };
const keysHeld = { ctrlKey: false, shiftKey: false, altKey: false, metaKey: false };
const MouseEvent = eventClass("MouseEvent", UIEvent, { ...keysHeld, screenX: 0, screenY: 0, clientX: 0, clientY: 0, button: 0, buttons: 0, relatedTarget: null, movementX: 0, movementY: 0 });
Object.defineProperties(MouseEvent.prototype, Object.getOwnPropertyDescriptors({
  get x() { return this.clientX; }, get y() { return this.clientY; },
  get pageX() { return this.clientX + $.scroll()[0]; }, get pageY() { return this.clientY + $.scroll()[1]; },
  get offsetX() { return this.clientX - (this.target?.getBoundingClientRect?.().x ?? 0); }, get offsetY() { return this.clientY - (this.target?.getBoundingClientRect?.().y ?? 0); },
  get layerX() { return this.pageX; }, get layerY() { return this.pageY; },
  initMouseEvent(type, bubbles, cancelable, view, detail, sx, sy, cx, cy, ctrl, alt, shift, meta, button, related) { this.initEvent(type, bubbles, cancelable); Object.assign(of(this).more, { view, detail, screenX: sx, screenY: sy, clientX: cx, clientY: cy, ctrlKey: ctrl, altKey: alt, shiftKey: shift, metaKey: meta, button, relatedTarget: related }); },
}));
const modifier = function (k) { return !!{ Control: this.ctrlKey, Shift: this.shiftKey, Alt: this.altKey, Meta: this.metaKey }[k]; };
MouseEvent.prototype.getModifierState = modifier;
const PointerEvent = eventClass("PointerEvent", MouseEvent, { pointerId: 0, width: 1, height: 1, pressure: 0, tiltX: 0, tiltY: 0, twist: 0, pointerType: "", isPrimary: false });
const WheelEvent = eventClass("WheelEvent", MouseEvent, { deltaX: 0, deltaY: 0, deltaZ: 0, deltaMode: 0 });
constants(WheelEvent, { DOM_DELTA_PIXEL: 0, DOM_DELTA_LINE: 1, DOM_DELTA_PAGE: 2 });
const KeyboardEvent = eventClass("KeyboardEvent", UIEvent, { ...keysHeld, key: "", code: "", location: 0, repeat: false, isComposing: false, keyCode: 0, charCode: 0 });
KeyboardEvent.prototype.getModifierState = modifier;
const ErrorEvent = eventClass("ErrorEvent", Event, { message: "", filename: "", lineno: 0, colno: 0, error: null });
const events = [CustomEvent, UIEvent, MouseEvent, PointerEvent, WheelEvent, KeyboardEvent, ErrorEvent,
  eventClass("FocusEvent", UIEvent, { relatedTarget: null }), eventClass("InputEvent", UIEvent, { data: null, isComposing: false, inputType: "", dataTransfer: null, targetRanges: () => [] }), eventClass("CompositionEvent", UIEvent, { data: "" }),
  eventClass("TouchEvent", UIEvent, { ...keysHeld, touches: () => [], targetTouches: () => [], changedTouches: () => [] }), eventClass("DragEvent", MouseEvent, { dataTransfer: null }), eventClass("ClipboardEvent", Event, { clipboardData: null }),
  eventClass("MessageEvent", Event, { data: null, origin: "", lastEventId: "", source: null, ports: () => [] }), eventClass("ProgressEvent", Event, { lengthComputable: false, loaded: 0, total: 0 }), eventClass("PopStateEvent", Event, { state: null }), eventClass("HashChangeEvent", Event, { oldURL: "", newURL: "" }), eventClass("PageTransitionEvent", Event, { persisted: false }),
  eventClass("PromiseRejectionEvent", Event, { promise: null, reason: undefined }), eventClass("StorageEvent", Event, { key: null, oldValue: null, newValue: null, url: "", storageArea: null }), eventClass("SubmitEvent", Event, { submitter: null }), eventClass("FormDataEvent", Event, { formData: null }), eventClass("ToggleEvent", Event, { oldState: "", newState: "" }),
  eventClass("AnimationEvent", Event, { animationName: "", elapsedTime: 0, pseudoElement: "" }), eventClass("TransitionEvent", Event, { propertyName: "", elapsedTime: 0, pseudoElement: "" }), eventClass("CloseEvent", Event, { wasClean: false, code: 0, reason: "" }), eventClass("MediaQueryListEvent", Event, { media: "", matches: false })];
const [, , , , , , , FocusEvent, InputEvent, , , , , MessageEvent, ProgressEvent, PopStateEvent, HashChangeEvent, PageTransitionEvent, PromiseRejectionEvent, , SubmitEvent, FormDataEvent, ToggleEvent, , , , MediaQueryListEvent] = events;
/** What a page is told before it is left; whatever it puts in `returnValue` asks for the user to be asked. */
class BeforeUnloadEvent extends Event {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super("beforeunload", { cancelable: true }); of(this).text = ""; }
  get returnValue() { return of(this).text; } set returnValue(v) { of(this).text = str(v); }
}
expose(Event, EventTarget, BeforeUnloadEvent, ...events);

class AbortSignal extends EventTarget {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super(); }
  get aborted() { return !!of(this).aborted; }
  get reason() { return of(this).reason; }
  throwIfAborted() { if (of(this).aborted) throw of(this).reason; }
  static abort(reason = new DOMException("signal is aborted without reason", "AbortError")) { const s = new AbortSignal(own); of(s).aborted = true; of(s).reason = reason; return s; }
  static timeout(ms) { const s = new AbortSignal(own); setTimeout(() => abort(s, new DOMException("signal timed out", "TimeoutError")), ms); return s; }
  static any(list) { const s = new AbortSignal(own); for (const x of list) { if (x.aborted) { of(s).aborted = true; of(s).reason = x.reason; return s; } } for (const x of list) x.addEventListener("abort", () => abort(s, x.reason)); return s; }
}
handlers(AbortSignal.prototype, ["abort"]);
const abort = (s, reason = new DOMException("signal is aborted without reason", "AbortError")) => { if (of(s).aborted) return; of(s).aborted = true; of(s).reason = reason; fire(s, "abort"); };
class AbortController {
  constructor() { of(this).signal = new AbortSignal(own); }
  get signal() { return of(this).signal; }
  abort(reason = undefined) { abort(of(this).signal, reason); }
}
expose(AbortSignal, AbortController);

// Watching for changes

const watchers = new Set();
let watchQueued = false;
class MutationRecord {
  constructor(key, r) { if (key !== own) throw new TypeError("Illegal constructor"); Object.assign(of(this), r); }
}
for (const k of ["type", "target", "addedNodes", "removedNodes", "previousSibling", "nextSibling", "attributeName", "attributeNamespace", "oldValue"]) Object.defineProperty(MutationRecord.prototype, k, { get() { return of(this)[k]; }, enumerable: true, configurable: true });
class MutationObserver {
  constructor(f) { if (typeof f !== "function") throw new TypeError("The callback is not a function"); Object.assign(of(this), { f, records: [], on: new Map() }); }
  observe(node, o = {}) {
    if (!$.isNode(node)) throw new TypeError("The target is not a Node");
    const w = { childList: !!o.childList, subtree: !!o.subtree, attributeOldValue: !!o.attributeOldValue, characterDataOldValue: !!o.characterDataOldValue, filter: o.attributeFilter && Array.from(o.attributeFilter, str) };
    w.attributes = o.attributes ?? (o.attributeOldValue !== undefined || o.attributeFilter !== undefined);
    w.characterData = o.characterData ?? (o.characterDataOldValue !== undefined);
    if (!w.childList && !w.attributes && !w.characterData || w.attributeOldValue && !w.attributes || w.filter && !w.attributes || w.characterDataOldValue && !w.characterData) throw new TypeError("The options observe nothing");
    of(this).on.set(node, w);
    watchers.add(this);
  }
  disconnect() { const s = of(this); s.on.clear(); s.records = []; watchers.delete(this); }
  takeRecords() { const s = of(this), r = s.records; s.records = []; return r; }
}
const note = (target, r) => {
  if (shadowCount > 0 && r.type !== "characterData") slotsMove(target, r.type === "childList");
  if (watchers.size === 0) return;
  let up = null;
  for (const m of watchers) {
    const s = of(m);
    let found = false, old = false;
    for (const [node, w] of s.on) {
      if (node !== target) { if (!w.subtree) continue; if (up === null) { up = new Set(); for (let at = target; at; at = at.parentNode) up.add(at); } if (!up.has(node)) continue; }
      if (!w[r.type] || r.type === "attributes" && w.filter && (r.attributeNamespace || !w.filter.includes(r.attributeName))) continue;
      found = true;
      if (r.type === "attributes" && w.attributeOldValue || r.type === "characterData" && w.characterDataOldValue) old = true;
    }
    if (!found) continue;
    s.records.push(new MutationRecord(own, { target, addedNodes: nodeList([]), removedNodes: nodeList([]), previousSibling: null, nextSibling: null, attributeName: null, attributeNamespace: null, ...r, oldValue: old ? r.oldValue ?? null : null }));
    if (!watchQueued) { watchQueued = true; queueMicrotask(tellWatchers); }
  }
};
const tellWatchers = () => {
  watchQueued = false;
  for (const m of [...watchers]) { const r = m.takeRecords(); if (r.length) guard(of(m).f, m, r, m); }
  if (shadowCount) for (const s of $.movedSlots()) if (!changedSlots.includes(s)) changedSlots.push(s);
  const slots = changedSlots.splice(0);
  for (const s of slots) fire(s, "slotchange", { bubbles: true });
};
const changedSlots = [];
/** Has the slots looked at again after a change, once whatever runs is done. */
const slotsMove = (target, kids) => {
  if (kids && $.call($.nType, target) === 1 && $.call($.nLocal, target) === "slot" && own.get($.call($.nRoot, target))?.host && !$.call($.inSlot, target).length && !changedSlots.includes(target)) changedSlots.push(target);
  const at = own.get(target), r = at?.host ? target : at?.shadow ?? $.call($.nRoot, target);
  if (own.get(r)?.host) $.call($.assignIn, r);
  if (!kids) { const up = own.get($.call($.nParent, target))?.shadow; if (up) $.call($.assignIn, up); }
  if (!watchQueued) { watchQueued = true; queueMicrotask(tellWatchers); }
};
expose(MutationObserver, MutationRecord);

// Lists

/** A list that counts itself again whenever the document has changed. */
const live = (proto, make, named) => {
  const o = Object.create(proto), s = of(o);
  s.make = make;
  s.named = named;
  const p = new Proxy(o, liveTraps);
  own.set(p, s);
  return p;
};
const itemsOf = (o) => { const s = of(o); if (!s.make) return s.items; if (s.always) return s.make(); const v = $.version(); if (s.version !== v) { s.version = v; s.items = s.make(); } return s.items; };
const indexOf = (k) => typeof k === "string" && /^(0|[1-9]\d{0,9})$/.test(k) ? +k : -1;
const namesOf = (o) => { const out = []; for (const e of itemsOf(o)) { for (const n of [e.id, e.namespaceURI === HTML ? e.getAttribute("name") : null]) if (n && !out.includes(n)) out.push(n); } return out; };
const byName = (o, name) => { if (!name) return undefined; if (of(o).pick) return of(o).pick(name); for (const e of itemsOf(o)) if (e.id === name || e.namespaceURI === HTML && e.getAttribute("name") === name) return e; };
const liveTraps = {
  get(o, k, self) { const i = indexOf(k); if (i >= 0) return itemsOf(o)[i]; if (typeof k === "string" && of(o).named && !(k in o)) { const e = byName(o, k); if (e) return e; } return Reflect.get(o, k, o); },
  has(o, k) { const i = indexOf(k); return i >= 0 ? i < itemsOf(o).length : k in o || typeof k === "string" && !!of(o).named && byName(o, k) !== undefined; },
  set(o, k, v) { const i = indexOf(k); if (i >= 0) { if (!of(o).select) return false; putOption(of(o).select, i, v); return true; } return Reflect.set(o, k, v, o); },
  deleteProperty(o, k) { const i = indexOf(k); if (i >= 0) return i >= itemsOf(o).length; if (typeof k === "string" && of(o).named && !Object.hasOwn(o, k) && !(k in Object.getPrototypeOf(o)) && byName(o, k)) return false; return Reflect.deleteProperty(o, k); },
  defineProperty(o, k, d) { return indexOf(k) >= 0 ? false : Reflect.defineProperty(o, k, d); },
  ownKeys(o) { const out = itemsOf(o).map((_, i) => str(i)); if (of(o).named) for (const n of namesOf(o)) if (!out.includes(n)) out.push(n); for (const k of Reflect.ownKeys(o)) if (!out.includes(k)) out.push(k); return out; },
  getOwnPropertyDescriptor(o, k) {
    const i = indexOf(k);
    if (i >= 0) { const l = itemsOf(o); return i < l.length ? { value: l[i], enumerable: true, configurable: true, writable: false } : undefined; }
    const d = Reflect.getOwnPropertyDescriptor(o, k);
    if (d || typeof k !== "string" || !of(o).named || k in Object.getPrototypeOf(o)) return d;
    const e = byName(o, k);
    return e ? { value: e, enumerable: false, configurable: true, writable: false } : undefined;
  },
};
class NodeList {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return itemsOf(this).length; }
  item(i) { return itemsOf(this)[i >>> 0] ?? null; }
}
for (const k of ["forEach", "keys", "values", "entries"]) NodeList.prototype[k] = Array.prototype[k];
$.hide(NodeList.prototype, Symbol.iterator, Array.prototype.values, 5);
class RadioNodeList extends NodeList {
  get value() { for (const e of itemsOf(this)) if (e.localName === "input" && e.type === "radio" && e.checked) return e.getAttribute("value") ?? "on"; return ""; }
  set value(v) { for (const e of itemsOf(this)) if (e.type === "radio" && (e.getAttribute("value") ?? "on") === str(v)) { e.checked = true; return; } }
}
const nodeList = (items) => { const o = Object.create(NodeList.prototype), s = of(o); s.items = items; if (items.length === 0) return o; const p = new Proxy(o, liveTraps); own.set(p, s); return p; };
class HTMLCollection {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return itemsOf(this).length; }
  item(i) { return itemsOf(this)[i >>> 0] ?? null; }
  namedItem(name) { return byName(this, str(name)) ?? null; }
}
$.hide(HTMLCollection.prototype, Symbol.iterator, Array.prototype.values, 5);
class HTMLOptionsCollection extends HTMLCollection {
  get length() { return itemsOf(this).length; }
  set length(n) { of(this).select.length = n; }
  add(e, before = null) { need(arguments, 1, "add"); of(this).select.add(e, before); }
  remove(i) { need(arguments, 1, "remove"); itemsOf(this)[i | 0]?.remove(); }
  get selectedIndex() { return of(this).select.selectedIndex; }
  set selectedIndex(i) { of(this).select.selectedIndex = i; }
}
const collection = (make, proto = HTMLCollection.prototype) => live(proto, make, true);
expose(NodeList, RadioNodeList, HTMLCollection, HTMLOptionsCollection);

// Nodes

const HTML = "http://www.w3.org/1999/xhtml", SVG = "http://www.w3.org/2000/svg", XMLNS = "http://www.w3.org/2000/xmlns/", XMLSPACE = "http://www.w3.org/XML/1998/namespace";
const nodeArg = (n, what = "The argument") => { if (!$.isNode(n)) throw new TypeError(`${what} is not a Node`); return n; };
const getters = (proto, list) => { for (const k in list) { const f = list[k]; Object.defineProperty(proto, k, { get: f, enumerable: true, configurable: true }); } };

class Node extends EventTarget {
  constructor() { throw new TypeError("Illegal constructor"); }
  get nodeName() { const t = $.call($.nType, this); return t === 1 ? this.tagName : t === 3 ? "#text" : t === 4 ? "#cdata-section" : t === 8 ? "#comment" : t === 9 ? "#document" : t === 11 ? "#document-fragment" : $.call($.nName, this); }
  get nodeValue() { const t = $.call($.nType, this); return t === 3 || t === 4 || t === 7 || t === 8 ? $.call($.nData, this) : null; }
  set nodeValue(v) { const t = $.call($.nType, this); if (t === 3 || t === 4 || t === 7 || t === 8) this.data = v === null ? "" : v; }
  get textContent() { const t = $.call($.nType, this); return t === 9 || t === 10 ? null : $.call($.nText, this); }
  set textContent(v) {
    const t = $.call($.nType, this);
    if (t === 3 || t === 4 || t === 7 || t === 8) { this.data = v === null ? "" : v; return; }
    if (t === 9 || t === 10) return;
    v = v === null ? "" : str(v);
    replaceAll(this, v === "" ? null : $.nMake(3, v, "", false, this.ownerDocument));
  }
  get ownerDocument() { return $.call($.nType, this) === 9 ? null : $.call($.nOwner, this); }
  get childNodes() { return of(this).kids ??= live(NodeList.prototype, () => $.call($.nKids, this, false), false); }
  get isConnected() { const r = this.getRootNode({ composed: true }); return $.call($.nType, r) === 9; }
  get baseURI() { return document.URL && baseOf(this.ownerDocument ?? this); }
  hasChildNodes() { return $.call($.nFirst, this) !== null; }
  getRootNode(o = undefined) { let r = $.call($.nRoot, this); if (o?.composed) while (own.get(r)?.host) r = $.call($.nRoot, own.get(r).host); return r; }
  contains(n) { if (n === null || n === undefined) return false; return $.call($.nContains, this, nodeArg(n)); }
  compareDocumentPosition(n) { need(arguments, 1, "compareDocumentPosition"); return $.call($.nOrder, this, nodeArg(n)); }
  insertBefore(n, before) { need(arguments, 2, "insertBefore"); nodeArg(n); if (before !== null && before !== undefined) nodeArg(before, "The reference"); return insert(this, n, before ?? null); }
  appendChild(n) { nodeArg(n); return insert(this, n, null); }
  removeChild(n) { nodeArg(n); if ($.call($.nParent, n) !== this) oops("NotFoundError", "The node to be removed is not a child of this node."); remove(n); return n; }
  replaceChild(n, old) {
    nodeArg(n); nodeArg(old);
    check(this, n, old, true);
    let next = old.nextSibling;
    if (next === n) next = n.nextSibling;
    const prev = old.previousSibling;
    adopt(n, this);
    const had = old.parentNode === this;
    if (had) remove(old, true);
    const added = $.call($.nType, n) === 11 ? $.call($.nKids, n, false) : [n];
    place(this, n, next, true);
    note(this, { type: "childList", addedNodes: nodeList(added), removedNodes: nodeList(had ? [old] : []), previousSibling: prev === n ? null : prev, nextSibling: next });
    return old;
  }
  cloneNode(deep = false) { return copy(this, !!deep, null); }
  normalize() {
    for (let at = this.firstChild; at;) {
      let next = at.nextSibling;
      if (at.nodeType === 3) {
        if (at.length === 0) { remove(at); at = next; continue; }
        while (next && next.nodeType === 3) { const after = next.nextSibling; const length = at.length; at.appendData(next.data); if (ranged) rangeJoin(next, at, length); remove(next); next = after; }
      } else at.normalize();
      at = next;
    }
  }
  isSameNode(n) { return this === n; }
  isEqualNode(n) {
    if (n === null || n === undefined) return false;
    nodeArg(n);
    const t = this.nodeType;
    if (t !== n.nodeType) return false;
    if (t === 10) { if (this.name !== n.name || this.publicId !== n.publicId || this.systemId !== n.systemId) return false; }
    else if (t === 1) {
      if (this.namespaceURI !== n.namespaceURI || this.prefix !== n.prefix || this.localName !== n.localName || this.attributes.length !== n.attributes.length) return false;
      for (const a of this.attributes) if (n.getAttributeNS(a.namespaceURI, a.localName) !== a.value) return false;
    } else if (t !== 9 && t !== 11 && (this.nodeName !== n.nodeName || this.data !== n.data)) return false;
    const a = $.call($.nKids, this, false), b = $.call($.nKids, n, false);
    return a.length === b.length && a.every((x, i) => x.isEqualNode(b[i]));
  }
  lookupNamespaceURI(prefix) { prefix = prefix === "" || prefix === undefined ? null : prefix; return spaceOf(this, prefix); }
  lookupPrefix(space) {
    if (space === null || space === "" || space === undefined) return null;
    let at = this.nodeType === 9 ? this.documentElement : this.nodeType === 1 ? this : this.nodeType === 2 ? this.ownerElement : this.parentElement;
    if (this.nodeType === 10 || this.nodeType === 11) return null;
    for (; at; at = at.parentElement) {
      if (at.namespaceURI === space && at.prefix !== null) return at.prefix;
      for (const a of at.attributes) if (a.prefix === "xmlns" && a.value === space) return a.localName;
    }
    return null;
  }
  isDefaultNamespace(space) { return spaceOf(this, null) === (space === "" || space === undefined ? null : space); }
}
getters(Node.prototype, { nodeType: $.nType, parentNode: $.nParent, parentElement: $.eParent, firstChild: $.nFirst, lastChild: $.nLast, previousSibling: $.nPrev, nextSibling: $.nNext });
constants(Node, { ELEMENT_NODE: 1, ATTRIBUTE_NODE: 2, TEXT_NODE: 3, CDATA_SECTION_NODE: 4, ENTITY_REFERENCE_NODE: 5, ENTITY_NODE: 6, PROCESSING_INSTRUCTION_NODE: 7, COMMENT_NODE: 8, DOCUMENT_NODE: 9, DOCUMENT_TYPE_NODE: 10, DOCUMENT_FRAGMENT_NODE: 11, NOTATION_NODE: 12, DOCUMENT_POSITION_DISCONNECTED: 1, DOCUMENT_POSITION_PRECEDING: 2, DOCUMENT_POSITION_FOLLOWING: 4, DOCUMENT_POSITION_CONTAINS: 8, DOCUMENT_POSITION_CONTAINED_BY: 16, DOCUMENT_POSITION_IMPLEMENTATION_SPECIFIC: 32 });

const spaceOf = (node, prefix) => {
  if (node.nodeType === 9) return node.documentElement ? spaceOf(node.documentElement, prefix) : null;
  if (node.nodeType === 10 || node.nodeType === 11) return null;
  let at = node.nodeType === 1 ? node : node.nodeType === 2 ? node.ownerElement : node.parentElement;
  if (!at) return null;
  if (prefix === "xml") return XMLSPACE;
  if (prefix === "xmlns") return XMLNS;
  for (; at; at = at.parentElement) {
    if (at.namespaceURI !== null && at.prefix === prefix) return at.namespaceURI;
    for (const a of at.attributes) if (a.namespaceURI === XMLNS && (a.prefix === "xmlns" && a.localName === prefix || a.prefix === null && a.localName === "xmlns" && prefix === null)) return a.value || null;
  }
  return null;
};

/** Refuses what the standard doesn't let a node hold. */
const check = (parent, n, before, replacing) => {
  const p = $.call($.nType, parent), t = $.call($.nType, n);
  if (p !== 1 && p !== 9 && p !== 11) oops("HierarchyRequestError", "This node type does not support this method.");
  if ($.call($.nContains, n, parent) || own.get($.call($.nRoot, parent))?.host && n.contains($.call($.nRoot, parent).host)) oops("HierarchyRequestError", "The new child element contains the parent.");
  if (before !== null && $.call($.nParent, before) !== parent) oops("NotFoundError", "The node before which the new node is to be inserted is not a child of this node.");
  if (t === 9 || t === 11 && of(n).host) oops("HierarchyRequestError", "This node may not be inserted.");
  if ((t === 3 || t === 4) && p === 9 || t === 10 && p !== 9) oops("HierarchyRequestError", "Nodes of this type may not be inserted here.");
  if (p !== 9) return;
  const kids = $.call($.nKids, parent, false).filter((k) => !replacing || k !== before);
  const after = (type) => { let at = replacing ? before.nextSibling : before; for (; at; at = at.nextSibling) if (at.nodeType === type) return true; return false; };
  if (t === 11) {
    const inner = $.call($.nKids, n, false), elements = inner.filter((k) => k.nodeType === 1).length;
    if (elements > 1 || inner.some((k) => k.nodeType === 3 || k.nodeType === 4) || elements === 1 && (kids.some((k) => k.nodeType === 1) || before && (!replacing && before.nodeType === 10 || after(10)))) oops("HierarchyRequestError", "Only one element on document allowed.");
  } else if (t === 1) {
    if (kids.some((k) => k.nodeType === 1) || before && (!replacing && before.nodeType === 10 || after(10))) oops("HierarchyRequestError", "Only one element on document allowed.");
  } else if (t === 10) {
    if (kids.some((k) => k.nodeType === 10)) oops("HierarchyRequestError", "Only one doctype on document allowed.");
    for (let at = parent.firstChild; at && at !== before; at = at.nextSibling) if (at.nodeType === 1) oops("HierarchyRequestError", "A doctype has to come before the element.");
  }
};
const adopt = (n, into) => {
  const doc = $.call($.nType, into) === 9 ? into : $.call($.nOwner, into);
  if ($.call($.nParent, n) !== null) remove(n);
  const from = $.call($.nOwner, n);
  if (from !== doc && $.call($.nType, n) !== 9) { $.call($.nSetOwner, n, doc); if (shadowCount) for (const e of deep(n)) { const r = own.get(e)?.shadow; if (r) $.call($.nSetOwner, r, doc); } if (defs.n) for (const e of customIn(n)) react(e, "adoptedCallback", from, doc); }
};
/** Links a node in, and lets what is in it come to life. */
const place = (parent, n, before, quiet) => defs.n ? reacting(() => link(parent, n, before, quiet)) : link(parent, n, before, quiet);
const link = (parent, n, before, quiet) => {
  const many = $.call($.nType, n) === 11;
  const nodes = many ? $.call($.nKids, n, false) : [n];
  if (nodes.length === 0) return;
  if (many) note(n, { type: "childList", removedNodes: nodeList(nodes) });
  const prev = quiet ? null : before ? before.previousSibling : parent.lastChild;
  if (ranged) rangeInserted(parent, before, nodes.length);
  let lively = false;
  for (const k of nodes) if ($.call($.nInsert, parent, k, before)) lively = true;
  if (!quiet) note(parent, { type: "childList", addedNodes: nodeList(nodes), previousSibling: prev, nextSibling: before });
  if (lively || defs.n || ruled) for (const k of nodes) arrive(k);
  if (parent.localName === "picture") for (const k of nodes) if (k.localName === "source") chooseAgain(parent, k); else if (k.localName === "img") loadImage(k);
  if (many && !lively) for (const k of nodes) if ($.call($.nType, k) === 1) freshPictures(k);
  if (defs.formed) { for (const k of nodes) facesIn(k); formsMove(); }
  if (parent.localName === "script" && !of(parent).started && parent.isConnected) runScript(parent);
};
/** Sends for the pictures in what was read outside the page. */
const freshPictures = (k) => { for (const e of k.localName === "img" ? [k] : $.call($.queryAll, k, "img")) if (!own.get(e)?.pic) loadImage(e); };
const insert = (parent, n, before) => defs.n ? reacting(() => insertNow(parent, n, before)) : insertNow(parent, n, before);
const insertNow = (parent, n, before) => {
  check(parent, n, before, false);
  if (before === n) before = n.nextSibling;
  if ($.call($.nType, n) !== 11 || $.call($.nOwner, n) !== ($.call($.nType, parent) === 9 ? parent : $.call($.nOwner, parent))) adopt(n, parent);
  place(parent, n, before, false);
  return n;
};
const remove = (n, quiet) => defs.n ? reacting(() => unlink(n, quiet)) : unlink(n, quiet);
const unlink = (n, quiet) => {
  const parent = $.call($.nParent, n);
  if (parent === null) return;
  const prev = $.call($.nPrev, n), next = $.call($.nNext, n);
  const joined = defs.n > 0 && n.isConnected;
  if (ranged) rangeRemoved(n, parent);
  $.call($.nDetach, n);
  if (!quiet) note(parent, { type: "childList", removedNodes: nodeList([n]), previousSibling: prev, nextSibling: next });
  if (joined) for (const e of customIn(n)) react(e, "disconnectedCallback");
  if (defs.formed) formsMove();
  if (parent.localName === "picture") if (n.localName === "source") { if (next) chooseAgain(parent, null); } else if (n.localName === "img") loadImage(n);
  if (focused !== null && !focused.isConnected) focused = null, $.focus(null);
};
const replaceAll = (parent, n) => defs.n ? reacting(() => refill(parent, n)) : refill(parent, n);
const refill = (parent, n) => {
  const old = $.call($.nKids, parent, false);
  if (old.length === 0 && n === null) return;
  const added = n === null ? [] : $.call($.nType, n) === 11 ? $.call($.nKids, n, false) : [n];
  for (const k of old) remove(k, true);
  if (n !== null) place(parent, n, null, true);
  if (old.length || added.length) note(parent, { type: "childList", addedNodes: nodeList(added), removedNodes: nodeList(old) });
};
const copy = (n, deep, doc) => defs.n ? reacting(() => copyNow(n, deep, doc)) : copyNow(n, deep, doc);
const copyNow = (n, deep, doc) => {
  if ($.call($.nType, n) === 11 && of(n).host) oops("NotSupportedError", "A shadow root can't be cloned.");
  const c = $.call($.nClone, n, deep);
  if (doc) $.call($.nSetOwner, c, doc);
  if (deep || $.call($.nType, n) === 1) {
    const from = [n, ...($.call($.nType, n) === 1 || deep ? $.call($.queryAll, n, "*") : [])], to = [c, ...$.call($.queryAll, c, "*")];
    if (deep || to.length === 1) for (let i = 0; i < to.length; i++) { const s = own.get(from[i]); if (s?.pic) loadImage(to[i]); if (s?.started) of(to[i]).started = true; if (s?.is) of(to[i]).is = s.is; if (s?.mixed) to[i].indeterminate = true; if (s?.shadow && of(s.shadow).clonable) copyShadow(s.shadow, to[i]); if (defs.n && $.call($.nType, to[i]) === 1) queueUpgrade(to[i]); }
  }
  return c;
};
/** Clones a shadow root that allows it, along with what holds it. */
const copyShadow = (r, to) => { const s = of(r), made = attachShadow(to, { mode: s.mode, delegatesFocus: s.delegates, clonable: true, serializable: s.serializable, slotAssignment: s.manual ? "manual" : "named" }, s.declared); for (const k of $.call($.nKids, r, false)) $.call($.nInsert, made, copyNow(k, true, docOf(to)), null); };
/** Nodes and strings as one node. */
const gather = (list, doc) => {
  const nodes = list.map((n) => $.isNode(n) ? n : $.nMake(3, str(n), "", false, doc));
  if (nodes.length === 1) return nodes[0];
  const f = $.nMake(11, "", "", false, doc);
  for (const n of nodes) insert(f, n, null);
  return f;
};
const docOf = (n) => $.call($.nType, n) === 9 ? n : $.call($.nOwner, n);
const childNode = {
  before(...list) { const p = this.parentNode; if (!p) return; let at = this.previousSibling; while (at && list.includes(at)) at = at.previousSibling; const n = gather(list, docOf(this)); insert(p, n, at ? at.nextSibling : p.firstChild); },
  after(...list) { const p = this.parentNode; if (!p) return; let at = this.nextSibling; while (at && list.includes(at)) at = at.nextSibling; insert(p, gather(list, docOf(this)), at); },
  replaceWith(...list) { const p = this.parentNode; if (!p) return; let at = this.nextSibling; while (at && list.includes(at)) at = at.nextSibling; const n = gather(list, docOf(this)); if (this.parentNode === p) p.replaceChild(n, this); else insert(p, n, at); },
  remove() { remove(this); },
};
const select = (root, how, text) => {
  text = str(text);
  if (/:(in)?valid|-range|of-range|:user-/.test(text) && document.body) judgeFields();
  const r = $.call(how, root, text);
  if (r === undefined) oops("SyntaxError", `'${text}' is not a valid selector.`);
  return r;
};
const parentNode = {
  get children() { return of(this).elements ??= collection(() => $.call($.nKids, this, true)); },
  get childElementCount() { return $.call($.nKids, this, true).length; },
  append(...list) { insert(this, gather(list, docOf(this)), null); },
  prepend(...list) { insert(this, gather(list, docOf(this)), this.firstChild); },
  moveBefore(n, before) {
    need(arguments, 2, "moveBefore"); nodeArg(n); if (before !== null && before !== undefined) nodeArg(before, "The reference"); else before = null;
    const root = (x) => x.getRootNode({ composed: true });
    if (root(this) !== root(n) || $.call($.nType, n) === 11) oops("HierarchyRequestError", "A node can only be moved within its document.");
    if (n.contains(this)) oops("HierarchyRequestError", "The new child element contains the parent.");
    if (before !== null && before.parentNode !== this) oops("NotFoundError", "The node to move before is not a child of this node.");
    const t = $.call($.nType, n);
    if (t !== 1 && t !== 3 && t !== 4 && t !== 7 && t !== 8 || t === 3 && this.nodeType === 9) oops("HierarchyRequestError", "This node can't be moved here.");
    if (this.nodeType === 9) check(this, n, before, false);
    if (before === n) before = n.nextSibling;
    const old = n.parentNode, prev = n.previousSibling, next = n.nextSibling;
    if (!old) oops("HierarchyRequestError", "This node has no parent to be moved from.");
    if (ranged) rangeRemoved(n, old);
    $.call($.nDetach, n);
    if (ranged) rangeInserted(this, before, 1);
    const last = before ? before.previousSibling : this.lastChild;
    $.call($.nInsert, this, n, before);
    note(old, { type: "childList", removedNodes: nodeList([n]), previousSibling: prev, nextSibling: next });
    note(this, { type: "childList", addedNodes: nodeList([n]), previousSibling: last, nextSibling: before });
    if (defs.n && n.isConnected) for (const e of customIn(n)) { if (of(e).custom?.calls.connectedMoveCallback) react(e, "connectedMoveCallback"); else { react(e, "disconnectedCallback"); react(e, "connectedCallback"); } }
  },
  replaceChildren(...list) { const n = gather(list, docOf(this)); check(this, n, null, false); if (n.nodeType !== 11) adopt(n, this); replaceAll(this, n); },
  querySelector(q) { need(arguments, 1, "querySelector"); return select(this, $.query, q); },
  querySelectorAll(q) { need(arguments, 1, "querySelectorAll"); return nodeList(select(this, $.queryAll, q)); },
};
const mix = (c, ...from) => { for (const f of from) Object.defineProperties(c.prototype, Object.getOwnPropertyDescriptors(f)); };

class CharacterData extends Node {
  get data() { return $.call($.nData, this); }
  set data(v) { replaceData(this, 0, this.length, v === null ? "" : str(v)); }
  get length() { return $.call($.nData, this).length; }
  substringData(at, n) { need(arguments, 2, "substringData"); at >>>= 0; n >>>= 0; const d = this.data; if (at > d.length) oops("IndexSizeError", "The offset is past the end."); return d.slice(at, at + n); }
  appendData(v) { need(arguments, 1, "appendData"); replaceData(this, this.length, 0, str(v)); }
  insertData(at, v) { need(arguments, 2, "insertData"); replaceData(this, at >>> 0, 0, str(v)); }
  deleteData(at, n) { need(arguments, 2, "deleteData"); replaceData(this, at >>> 0, n >>> 0, ""); }
  replaceData(at, n, v) { need(arguments, 3, "replaceData"); replaceData(this, at >>> 0, n >>> 0, str(v)); }
}
const replaceData = (n, at, count, v) => {
  const d = $.call($.nData, n);
  if (at > d.length) oops("IndexSizeError", "The offset is past the end.");
  if (at + count > d.length) count = d.length - at;
  $.call($.nSetData, n, d.slice(0, at) + v + d.slice(at + count));
  if (ranged) rangeData(n, at, count, v.length);
  note(n, { type: "characterData", oldValue: d });
};
mix(CharacterData, childNode);
getters(CharacterData.prototype, { previousElementSibling: $.ePrev, nextElementSibling: $.eNext });
class Text extends CharacterData {
  constructor(data = "") { return Object.setPrototypeOf($.nMake(3, str(data), "", false, document), new.target.prototype); }
  splitText(at) {
    at >>>= 0;
    const d = this.data;
    if (at > d.length) oops("IndexSizeError", "The offset is past the end.");
    const n = $.nMake(3, d.slice(at), "", false, this.ownerDocument), p = this.parentNode;
    if (p) { const i = childIndex(this); insert(p, n, this.nextSibling); if (ranged) rangeSplit(this, at, n, p, i); }
    replaceData(this, at, d.length - at, "");
    return n;
  }
  get wholeText() { let a = this; while (a.previousSibling?.nodeType === 3) a = a.previousSibling; let out = ""; for (; a && a.nodeType === 3; a = a.nextSibling) out += a.data; return out; }
  get assignedSlot() { const l = shadowCount ? $.call($.slotOf, this) : null; return l && of($.call($.nRoot, l)).mode === "open" ? l : null; }
}
class CDATASection extends Text { constructor() { throw new TypeError("Illegal constructor"); } }
class Comment extends CharacterData { constructor(data = "") { return Object.setPrototypeOf($.nMake(8, str(data), "", false, document), new.target.prototype); } }
class ProcessingInstruction extends CharacterData {
  get target() { return $.call($.nName, this); }
  hasAttributes() { return pseudo(this).size > 0; }
  getAttributeNames() { return [...pseudo(this).keys()]; }
  getAttribute(n) { return pseudo(this).get(str(n)) ?? null; }
  hasAttribute(n) { return pseudo(this).has(str(n)); }
  setAttribute(n, v) { need(arguments, 2, "setAttribute"); n = str(n); if (!xmlName.test(n)) oops("InvalidCharacterError", `'${n}' is not a valid attribute name.`); const m = pseudo(this); m.set(n, str(v)); putPseudo(this, m); }
  removeAttribute(n) { const m = pseudo(this); if (m.delete(str(n))) putPseudo(this, m); }
  toggleAttribute(n, force = undefined) { n = str(n); if (!xmlName.test(n)) oops("InvalidCharacterError", `'${n}' is not a valid attribute name.`); if (this.hasAttribute(n)) { if (force === undefined || !force) { this.removeAttribute(n); return false; } return true; } if (force === undefined || force) { this.setAttribute(n, ""); return true; } return false; }
}
/** What looks like attributes in an instruction, when all of it does. */
const pseudo = (n) => {
  const m = new Map(), re = /\s*([^\s"'<>\/=&]+)\s*=\s*(?:"([^"<]*)"|'([^'<]*)')(?=\s|$)/y, s = n.data.trimEnd();
  while (re.lastIndex < s.length) { const x = re.exec(s); if (!x || m.has(x[1]) || !xmlName.test(x[1])) return new Map(); const v = x[2] ?? x[3]; if (/&(?!(?:#\d+|#x[\da-f]+|lt|gt|amp|quot|apos);)/i.test(v)) return new Map(); m.set(x[1], v.replace(/&(#x?[\da-f]+|\w+);/gi, (_, e) => e[0] === "#" ? String.fromCodePoint(/x/i.test(e[1]) ? parseInt(e.slice(2), 16) : +e.slice(1)) : { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }[e])); }
  return m;
};
const putPseudo = (n, m) => { n.data = [...m].map(([k, v]) => `${k}="${v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")}"`).join(" "); };
class DocumentType extends Node { }
getters(DocumentType.prototype, { name: $.nName, publicId: $.nPublic, systemId: $.nSystem });
mix(DocumentType, childNode);
class DocumentFragment extends Node {
  constructor() { return Object.setPrototypeOf($.nMake(11, "", "", false, document), new.target.prototype); }
  getElementById(id) { return $.call($.byId, this, str(id)); }
}
mix(DocumentFragment, parentNode);
getters(DocumentFragment.prototype, { firstElementChild: $.eFirst, lastElementChild: $.eLast });

// Attributes

class Attr extends Node {
  get nodeType() { return 2; }
  get nodeName() { return of(this).name; }
  get name() { return of(this).name; }
  get localName() { return of(this).local; }
  get prefix() { const n = of(this).name, i = n.indexOf(":"); return i < 0 || !of(this).space ? null : n.slice(0, i); }
  get namespaceURI() { return of(this).space; }
  get ownerElement() { return of(this).owner; }
  get ownerDocument() { return of(this).owner?.ownerDocument ?? of(this).doc ?? document; }
  get specified() { return true; }
  get value() { const s = of(this); return s.owner ? s.owner.getAttributeNS(s.space, s.local) ?? "" : s.value; }
  set value(v) { const s = of(this); if (s.owner) putAttr(s.owner, s.name, str(v), s.space, s.local); else s.value = str(v); }
  get nodeValue() { return this.value; }
  set nodeValue(v) { this.value = v === null ? "" : v; }
  get textContent() { return this.value; }
  set textContent(v) { this.value = v === null ? "" : v; }
  get parentNode() { return null; }
  get parentElement() { return null; }
  get childNodes() { return nodeList([]); }
  get firstChild() { return null; }
  get lastChild() { return null; }
  get nextSibling() { return null; }
  get previousSibling() { return null; }
  get isConnected() { return false; }
  hasChildNodes() { return false; }
  getRootNode() { return this; }
  cloneNode() { return attr(this.name, this.value, this.namespaceURI, this.localName, null); }
  isEqualNode(n) { return n?.nodeType === 2 && n.name === this.name && n.namespaceURI === this.namespaceURI && n.value === this.value; }
}
const attr = (name, value, space, local, owner) => { const a = Object.create(Attr.prototype); Object.assign(of(a), { name, value, space, local, owner }); return a; };
/** The `Attr` for a name, the same one each time. */
const attrNode = (e, name, space, local) => { const all = of(e).attrs ??= new Map(), k = `${space ?? ""} ${local}`; let a = all.get(k); if (!a) all.set(k, a = attr(name, "", space, local, e)); return a; };
class NamedNodeMap {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return $.call($.aList, of(this).e).length / 4; }
  item(i) { return attrsOf(of(this).e)[i >>> 0] ?? null; }
  getNamedItem(n) { return of(this).e.getAttributeNode(n); }
  getNamedItemNS(s, n) { return of(this).e.getAttributeNodeNS(s, n); }
  setNamedItem(a) { return of(this).e.setAttributeNode(a); }
  setNamedItemNS(a) { return of(this).e.setAttributeNode(a); }
  removeNamedItem(n) { const a = this.getNamedItem(n); if (!a) oops("NotFoundError", "There is no such attribute."); return of(this).e.removeAttributeNode(a); }
  removeNamedItemNS(s, n) { const a = this.getNamedItemNS(s, n); if (!a) oops("NotFoundError", "There is no such attribute."); return of(this).e.removeAttributeNode(a); }
}
$.hide(NamedNodeMap.prototype, Symbol.iterator, Array.prototype.values, 5);
const attrsOf = (e) => { const l = $.call($.aList, e), out = []; for (let i = 0; i < l.length; i += 4) out.push(attrNode(e, l[i], l[i + 3], l[i + 2])); return out; };
const mapTraps = {
  get(o, k) { const i = indexOf(k); if (i >= 0) return attrsOf(of(o).e)[i]; if (typeof k === "string" && !(k in o)) return of(o).e.getAttributeNode(k) ?? undefined; return Reflect.get(o, k, o); },
  has(o, k) { const i = indexOf(k); return i >= 0 ? i < o.length : k in o || typeof k === "string" && of(o).e.hasAttribute(k); },
  ownKeys(o) { const l = attrsOf(of(o).e), out = l.map((_, i) => str(i)); for (const a of l) if (!out.includes(a.name) && !/[A-Z]/.test(a.name)) out.push(a.name); return [...out, ...Reflect.ownKeys(o).filter((k) => !out.includes(k))]; },
  getOwnPropertyDescriptor(o, k) { const i = indexOf(k), l = attrsOf(of(o).e), a = i >= 0 ? l[i] : typeof k === "string" ? l.find((x) => x.name === k) : undefined; return a ? { value: a, enumerable: i >= 0, configurable: true, writable: false } : Reflect.getOwnPropertyDescriptor(o, k); },
  set(o, k, v) { return indexOf(k) >= 0 ? false : Reflect.set(o, k, v, o); },
};
const putAttr = (e, name, value, space, local) => {
  const old = space === undefined ? $.call($.aGet, e, name) : e.getAttributeNS(space, local);
  if (space === undefined) $.call($.aSet, e, name, value);
  else { const i = name.indexOf(":"); $.call($.aPut, e, local, value, space ?? "", i < 0 ? "" : name.slice(0, i)); }
  attrChanged(e, local ?? name, space ?? null, old, value);
};
const attrChanged = (e, name, space, old, value) => {
  if (watchers.size || shadowCount && (name === "slot" || name === "name")) note(e, { type: "attributes", attributeName: name, attributeNamespace: space, oldValue: old });
  const s = own.get(e);
  if (defs.formed && space === null && /^(form|id|disabled)$/.test(name)) reacting(formsMove);
  if (s?.custom && s.custom.watched.includes(name)) react(e, "attributeChangedCallback", name, old, value, space);
  if (space !== null) return;
  if (name === "nonce" && !isXml(docOf(e))) $.guard("nonce", e, value ?? "");
  if (s?.refs?.[name]) delete s.refs[name];
  if ((name === "width" || name === "height") && e.localName === "canvas") resizeCanvas(e);
  if (e.localName === "source" && /^(srcset|sizes|media|type)$/.test(name)) { if (e.parentNode?.localName === "picture") chooseAgain(e.parentNode, e); }
  else if (e.localName === "img" && e.namespaceURI === HTML && /^(src|srcset|sizes|loading|crossorigin|referrerpolicy)$/.test(name)) imageChanged(e, name, old, value);
  else if (name === "src" || name === "srcset") { if (e.localName === "input" && e.type === "image") loadImage(e); else if (e.localName === "script" && old === null && e.isConnected) runScript(e); else if (e.localName === "iframe" && e.isConnected) loadFrame(e); }
  else if (name === "href" && e.isConnected && e.localName === "link") loadLink(e);
  else if (name === "href" && ruled && e.isConnected && e.localName === "base") checkBase(e);
  else if (name === "checked" && value !== null && e.type === "radio") quietRadios(e);
  else if (name === "type" && e.localName === "input" && e.namespaceURI === HTML) typeChanged(e, old, value);
  else if (name === "disabled" && value !== null && focused !== null && !canFocus(focused)) queueTask(() => { if (focused !== null && !canFocus(focused)) { focused = null; $.focus(null); } });
  else if ((name === "name" || name === "form") && e.localName === "input" && e.type === "radio" && e.checked) quietRadios(e);
  else if (name === "open" && e.localName === "details" && (old === null) !== (value === null)) queueTask(() => fire(e, "toggle", { oldState: value === null ? "open" : "closed", newState: value === null ? "closed" : "open" }, ToggleEvent));
  else if (name === "slot" || name === "name" && e.localName === "slot") $.reslot?.(e);
};
const badName = (n) => !/^(?:[A-Za-z][^\t\n\f\r \0\/>]*|[:_\x80-\uffff][\w.:\x80-\uffff-]*)$/.test(n);
/** Names as XML has them, which instructions still go by. */
const xmlName = /^[:A-Z_a-z\xC0-\xD6\xD8-\xF6\xF8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD][-.:\w\xB7\xC0-\xD6\xD8-\xF6\xF8-\u037D\u037F-\u1FFF\u200C\u200D\u203F\u2040\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD]*$/;
const badAttr = (n) => n === "" || /[\s\/>=\0]/.test(n);
/** Splits a qualified name, refusing the combinations the standard rules out. */
const qualify = (space, name, bad = badName) => {
  space = space === "" || space === undefined ? null : space === null ? null : str(space);
  const i = name.indexOf(":"), prefix = i < 0 ? null : name.slice(0, i), local = i < 0 ? name : name.slice(i + 1);
  if (bad(local) || prefix !== null && (prefix === "" || /[\s\/>\0]/.test(prefix))) oops("InvalidCharacterError", `'${name}' is not a valid name.`);
  if (prefix !== null && space === null || prefix === "xml" && space !== XMLSPACE || (name === "xmlns" || prefix === "xmlns") !== (space === XMLNS)) oops("NamespaceError", "The namespace does not go with this name.");
  return [space, prefix, local];
};

class DOMTokenList {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return words(this).length; }
  item(i) { return words(this)[i >>> 0] ?? null; }
  contains(w) { return words(this).includes(str(w)); }
  add(...list) { list = list.map(word); const w = words(this).slice(); for (const x of list) if (!w.includes(x)) w.push(x); putWords(this, w); }
  remove(...list) { list = list.map(word); putWords(this, words(this).filter((x) => !list.includes(x))); }
  toggle(w, force = undefined) { w = word(str(w)); if (this.contains(w)) { if (force === undefined || !force) { this.remove(w); return false; } return true; } if (force === undefined || force) { this.add(w); return true; } return false; }
  replace(a, b) { a = str(a); b = str(b); if (a === "" || b === "") oops("SyntaxError", "A token must not be empty."); word(a); word(b); const w = words(this).slice(), i = w.indexOf(a); if (i < 0) return false; if (w.includes(b)) { const j = w.indexOf(b); w[Math.min(i, j)] = b; if (i !== j) w.splice(Math.max(i, j), 1); } else w[i] = b; putWords(this, w); return true; }
  supports(w) { const s = of(this); if (s.name === "class" || s.name === "for") throw new TypeError("This list doesn't tell what it supports"); return ["stylesheet", "preload", "modulepreload", "icon", "preconnect", "dns-prefetch", "prefetch", "alternate", "noopener", "noreferrer", "allow-scripts", "allow-same-origin"].includes(lower(str(w))); }
  get value() { const s = of(this); return s.e.getAttribute(s.name) ?? ""; }
  set value(v) { const s = of(this); s.e.setAttribute(s.name, v); }
  toString() { return this.value; }
}
for (const k of ["forEach", "keys", "values", "entries"]) DOMTokenList.prototype[k] = Array.prototype[k];
$.hide(DOMTokenList.prototype, Symbol.iterator, Array.prototype.values, 5);
const word = (w) => { w = str(w); if (w === "") oops("SyntaxError", "The token must not be empty."); if (/[\t\n\f\r ]/.test(w)) oops("InvalidCharacterError", "The token must not contain spaces."); return w; };
const words = (t) => { const s = of(t), v = s.e.getAttribute(s.name) ?? ""; if (s.text !== v) { s.text = v; s.words = [...new Set(v.split(/[\t\n\f\r ]+/).filter((x) => x))]; } return s.words; };
const putWords = (t, w) => { const s = of(t); if (w.length === 0 && !s.e.hasAttribute(s.name)) return; s.e.setAttribute(s.name, w.join(" ")); };
const tokenTraps = { get(o, k) { const i = indexOf(k); return i >= 0 ? words(o)[i] : Reflect.get(o, k, o); }, set(o, k, v) { return indexOf(k) >= 0 ? false : Reflect.set(o, k, v, o); }, has(o, k) { const i = indexOf(k); return i >= 0 ? i < words(o).length : k in o; }, ownKeys(o) { return [...words(o).map((_, i) => str(i)), ...Reflect.ownKeys(o)]; }, getOwnPropertyDescriptor(o, k) { const i = indexOf(k); return i >= 0 ? (i < words(o).length ? { value: words(o)[i], enumerable: true, configurable: true, writable: false } : undefined) : Reflect.getOwnPropertyDescriptor(o, k); } };
const tokens = (e, name) => { const all = of(e).tokens ??= {}; if (!all[name]) { const t = new DOMTokenList(own); Object.assign(of(t), { e, name }); all[name] = new Proxy(t, tokenTraps); own.set(all[name], of(t)); } return all[name]; };
class DOMStringMap { }
const dashed = (k) => "data-" + k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const dataTraps = {
  get(o, k) { if (typeof k === "string") { const v = of(o).e.getAttribute(dashed(k)); if (v !== null) return v; } return Reflect.get(o, k, o); },
  has(o, k) { return typeof k === "string" && of(o).e.hasAttribute(dashed(k)) || k in o; },
  set(o, k, v) { if (/-[a-z]/.test(k)) oops("SyntaxError", `'${k}' is not a valid property name.`); of(o).e.setAttribute(dashed(k), v); return true; },
  deleteProperty(o, k) { if (typeof k === "string") of(o).e.removeAttribute(dashed(k)); return true; },
  ownKeys(o) { return of(o).e.getAttributeNames().filter((n) => n.startsWith("data-") && !/[A-Z]/.test(n)).map((n) => camel(n.slice(5))); },
  getOwnPropertyDescriptor(o, k) { const v = typeof k === "string" ? of(o).e.getAttribute(dashed(k)) : null; return v === null ? undefined : { value: v, enumerable: true, configurable: true, writable: true }; },
};
const dataOf = (e) => { const s = of(e); if (!s.data) { const o = Object.create(DOMStringMap.prototype); of(o).e = e; s.data = new Proxy(o, dataTraps); } return s.data; };

class DOMRectReadOnly {
  constructor(x = 0, y = 0, width = 0, height = 0) { Object.assign(of(this), { x: +x, y: +y, width: +width, height: +height }); }
  get x() { return of(this).x; } get y() { return of(this).y; } get width() { return of(this).width; } get height() { return of(this).height; }
  get top() { const s = of(this); return Math.min(s.y, s.y + s.height); } get bottom() { const s = of(this); return Math.max(s.y, s.y + s.height); }
  get left() { const s = of(this); return Math.min(s.x, s.x + s.width); } get right() { const s = of(this); return Math.max(s.x, s.x + s.width); }
  toJSON() { const { x, y, width, height, top, right, bottom, left } = this; return { x, y, width, height, top, right, bottom, left }; }
  static fromRect(r = {}) { return new this(r.x, r.y, r.width, r.height); }
}
class DOMRect extends DOMRectReadOnly {
  get x() { return of(this).x; } set x(v) { of(this).x = +v; } get y() { return of(this).y; } set y(v) { of(this).y = +v; }
  get width() { return of(this).width; } set width(v) { of(this).width = +v; } get height() { return of(this).height; } set height(v) { of(this).height = +v; }
}
/** Where the view of a document begins in that of the page. */
const originOf = (d) => { const v = d === document ? null : of(d).view, f = v ? of(v).frameOf : null; if (!f) return [0, 0]; const r = $.call($.rect, f), m = $.call($.metrics, f); return [r[0] + m[1], r[1] + m[0]]; };
const rectOf = (e) => { const r = $.call($.rect, e), d = docOf(e); if (d === document) return new DOMRect(r[0], r[1], r[2], r[3]); const [x, y] = originOf(d); return new DOMRect(r[0] - x, r[1] - y, r[2], r[3]); };
/** The element around another, also out of a shadow tree or a frame. */
const above = (e) => { const p = $.call($.nParent, e); if (p === null) return null; const t = $.call($.nType, p); return t === 1 ? p : t === 11 ? own.get(p)?.host ?? null : t === 9 && p !== document && of(p).view ? of(of(p).view).frameOf ?? null : null; };
/** The element in the tree of `root` that stands for one deeper in. */
const seenFrom = (root, e) => { while (e && $.call($.nRoot, e) !== root) { let r = $.call($.nRoot, e); e = $.call($.nType, r) === 11 ? own.get(r)?.host ?? null : of(r).view ? of(of(r).view).frameOf ?? null : null; } return e; };

// Elements

class Element extends Node {
  get tagName() { const n = $.call($.nName, this), s = of(this); if (s.tagFrom !== n) { s.tagFrom = n; s.tag = this.namespaceURI === HTML && !of(this.ownerDocument).xml ? upper(n) : n; } return s.tag; }
  get id() { return $.call($.aGet, this, "id") ?? ""; }
  set id(v) { this.setAttribute("id", v); }
  get className() { return $.call($.aGet, this, "class") ?? ""; }
  set className(v) { this.setAttribute("class", v); }
  get slot() { return $.call($.aGet, this, "slot") ?? ""; }
  set slot(v) { this.setAttribute("slot", v); }
  get classList() { return tokens(this, "class"); }
  set classList(v) { this.setAttribute("class", v); }
  get attributes() { const s = of(this); if (!s.map) { const m = new NamedNodeMap(own); of(m).e = this; s.map = new Proxy(m, mapTraps); own.set(s.map, of(m)); } return s.map; }
  hasAttributes() { return $.call($.aList, this).length > 0; }
  getAttributeNames() { const l = $.call($.aList, this), out = []; for (let i = 0; i < l.length; i += 4) out.push(l[i]); return out; }
  getAttribute(n) { need(arguments, 1, "getAttribute"); return $.call($.aGet, this, nameIn(this, n)); }
  hasAttribute(n) { need(arguments, 1, "hasAttribute"); return $.call($.aGet, this, nameIn(this, n)) !== null; }
  setAttribute(n, v) { need(arguments, 2, "setAttribute"); n = str(n); if (badAttr(n)) oops("InvalidCharacterError", `'${n}' is not a valid attribute name.`); putAttr(this, nameIn(this, n), str(v)); }
  removeAttribute(n) { need(arguments, 1, "removeAttribute"); n = nameIn(this, n); const l = $.call($.aList, this); for (let i = 0; i < l.length; i += 4) if (l[i] === n) { dropAttr(this, n, l[i + 1], l[i + 3], l[i + 2]); return; } }
  toggleAttribute(n, force = undefined) { n = str(n); if (badAttr(n)) oops("InvalidCharacterError", `'${n}' is not a valid attribute name.`); if (this.hasAttribute(n)) { if (force === undefined || !force) { this.removeAttribute(n); return false; } return true; } if (force === undefined || force) { this.setAttribute(n, ""); return true; } return false; }
  getAttributeNS(space, n) { space = space === "" || space === undefined ? null : space; n = str(n); const l = $.call($.aList, this); for (let i = 0; i < l.length; i += 4) if (l[i + 2] === n && l[i + 3] === space) return l[i + 1]; return null; }
  hasAttributeNS(space, n) { return this.getAttributeNS(space, n) !== null; }
  setAttributeNS(space, n, v) { need(arguments, 3, "setAttributeNS"); n = str(n); const [s, , local] = qualify(space, n, badAttr); putAttr(this, n, str(v), s, local); }
  removeAttributeNS(space, n) { space = space === "" || space === undefined ? null : space; const l = $.call($.aList, this); for (let i = 0; i < l.length; i += 4) if (l[i + 2] === str(n) && l[i + 3] === space) { dropAttr(this, l[i], l[i + 1], space, l[i + 2]); return; } }
  getAttributeNode(n) { n = nameIn(this, n); const l = $.call($.aList, this); for (let i = 0; i < l.length; i += 4) if (l[i] === n) return attrNode(this, l[i], l[i + 3], l[i + 2]); return null; }
  getAttributeNodeNS(space, n) { space = space === "" || space === undefined ? null : space; const l = $.call($.aList, this); for (let i = 0; i < l.length; i += 4) if (l[i + 2] === str(n) && l[i + 3] === space) return attrNode(this, l[i], l[i + 3], l[i + 2]); return null; }
  setAttributeNode(a) {
    if (!(a instanceof Attr)) throw new TypeError("The argument is not an Attr");
    const s = of(a);
    if (s.owner && s.owner !== this) oops("InUseAttributeError", "The attribute is in use by another element.");
    if (s.owner === this) return a;
    const old = this.getAttributeNodeNS(s.space, s.local), value = s.value;
    if (old) { of(old).value = old.value; of(old).owner = null; this.removeAttributeNS(s.space, s.local); }
    s.owner = this; (of(this).attrs ??= new Map()).set(`${s.space ?? ""} ${s.local}`, a);
    putAttr(this, s.name, value, s.space, s.local);
    return old;
  }
  setAttributeNodeNS(a) { return this.setAttributeNode(a); }
  removeAttributeNode(a) { const s = of(a); if (s.owner !== this) oops("NotFoundError", "The attribute is not on this element."); s.value = a.value; this.removeAttributeNS(s.space, s.local); s.owner = null; return a; }
  closest(q) { need(arguments, 1, "closest"); return select(this, $.closest, q); }
  matches(q) { need(arguments, 1, "matches"); return select(this, $.matches, q); }
  webkitMatchesSelector(q) { return select(this, $.matches, q); }
  getElementsByTagName(n) { n = str(n); return collection(() => $.call($.byTag, this, n)); }
  getElementsByTagNameNS(s, n) { n = str(n); s = s === null ? "" : str(s); return collection(() => $.call($.byTag, this, n, s)); }
  getElementsByClassName(n) { n = str(n); return collection(() => $.call($.byClass, this, n)); }
  get innerHTML() { return isXml(this) ? $.call($.nKids, this, false).map((k) => toXml(k, true)).join("") : $.call($.nInner, this); }
  setHTMLUnsafe(v) { replaceAll(this.localName === "template" && this.namespaceURI === HTML ? this.content : this, markup(this, str(v), true)); } getHTML(o = undefined) { return htmlOf(this, o); }
  set innerHTML(v) { const f = markup(this, v === null ? "" : str(v)); replaceAll(this.localName === "template" && this.namespaceURI === HTML ? this.content : this, f); }
  get outerHTML() { return isXml(this) ? toXml(this, true) : $.call($.nOuter, this); }
  set outerHTML(v) { const p = this.parentNode; if (!p) return; if (p.nodeType === 9) oops("NoModificationAllowedError", "The document's element can't be replaced this way."); p.replaceChild(markup(p.nodeType === 11 ? document.createElement("body") : p, v === null ? "" : str(v)), this); }
  insertAdjacentHTML(where, v) { need(arguments, 2, "insertAdjacentHTML"); const w = lower(str(where)), out = w === "beforebegin" || w === "afterend"; if (!out && w !== "afterbegin" && w !== "beforeend") oops("SyntaxError", `'${where}' is not a position.`); let c = out ? this.parentNode : this; if (out && (!c || c.nodeType === 9)) oops("NoModificationAllowedError", "The element has no parent."); if (c.nodeType === 11 || c.localName === "html" && c.namespaceURI === HTML) c = document.createElement("body"); adjacent(this, w, markup(c, str(v))); }
  insertAdjacentElement(where, e) { if (!(e instanceof Element)) throw new TypeError("The argument is not an Element"); return adjacent(this, lower(str(where)), e); }
  insertAdjacentText(where, t) { adjacent(this, lower(str(where)), document.createTextNode(str(t))); }
  getBoundingClientRect() { return rectOf(this); }
  getClientRects() { if (this.namespaceURI !== HTML && this.parentElement?.namespaceURI === this.namespaceURI) { const r = $.call($.rect, this); return rectList(r[2] || r[3] ? [r] : [], docOf(this)); } return rectList($.pieces(this), docOf(this)); }
  checkVisibility() { return $.call($.metrics, this)[6] > 0; }
  get clientTop() { return Math.round($.call($.metrics, this)[0]); }
  get clientLeft() { return Math.round($.call($.metrics, this)[1]); }
  get clientWidth() { return this === document.documentElement ? innerWidth : Math.round($.call($.metrics, this)[2]); }
  get clientHeight() { return this === document.documentElement ? innerHeight : Math.round($.call($.metrics, this)[3]); }
  get scrollWidth() { return this === document.documentElement ? Math.max(innerWidth, Math.round($.call($.metrics, this)[4])) : Math.round($.call($.metrics, this)[4]); }
  get scrollHeight() { return this === document.documentElement || this === document.body && document.compatMode === "BackCompat" ? Math.max(innerHeight, Math.round($.call($.metrics, this)[5])) : Math.round($.call($.metrics, this)[5]); }
  get scrollTop() { return isRoot(this) ? $.scroll()[1] : $.call($.scrolled, this)[1]; }
  set scrollTop(v) { if (isRoot(this)) window.scrollTo(pageXOffset, v); else scrollBox(this, this.scrollLeft, +v || 0); }
  get scrollLeft() { return isRoot(this) ? $.scroll()[0] : $.call($.scrolled, this)[0]; }
  set scrollLeft(v) { if (isRoot(this)) window.scrollTo(v, pageYOffset); else scrollBox(this, +v || 0, this.scrollTop); }
  scrollTo(x, y) { if (isObj(x)) { y = x.top ?? this.scrollTop; x = x.left ?? this.scrollLeft; } if (isRoot(this)) window.scrollTo(x, y); else scrollBox(this, +x || 0, +y || 0); }
  scroll(x, y) { this.scrollTo(x, y); }
  scrollBy(x, y) { if (isObj(x)) { y = x.top ?? 0; x = x.left ?? 0; } this.scrollTo(this.scrollLeft + (+x || 0), this.scrollTop + (+y || 0)); }
  scrollIntoView(o = undefined) { reveal(this, isObj(o) ? o.block ?? "start" : o === false ? "end" : "start"); }
  get shadowRoot() { const r = own.get(this)?.shadow; return r && of(r).mode === "open" ? r : null; }
  attachShadow(init) { return attachShadow(this, init); }
  get assignedSlot() { const l = shadowCount ? $.call($.slotOf, this) : null; return l && of($.call($.nRoot, l)).mode === "open" ? l : null; }
  requestFullscreen() { return Promise.reject(new TypeError("Full screen is not available")); }
  setPointerCapture() { } releasePointerCapture() { } hasPointerCapture() { return false; }
  animate(frames, options) { return animation(this, frames, options); }
  getAnimations(o = undefined) { const p = partOf(o?.pseudoElement); return motionsOn(this, !!o?.subtree && !p, p ?? undefined); }
}
const nameIn = (e, n) => { n = str(n); return e.namespaceURI === HTML && !of(e.ownerDocument).xml ? lower(n) : n; };
const dropAttr = (e, name, old, space, local) => { const kept = own.get(e)?.attrs, k = `${space ?? ""} ${local}`, a = kept?.get(k); if (a) { of(a).value = old; of(a).owner = null; kept.delete(k); } $.call($.aDel, e, name); attrChanged(e, local, space, old, null); };
const isRoot = (e) => e === document.documentElement && document.compatMode !== "BackCompat" || e === document.body && document.compatMode === "BackCompat";
const isXml = (n) => { const d = docOf(n); return of(d).xml ??= !/^(|BackCompat)$/.test($.call($.nData, d) ?? ""); };
const escapeXml = (s, inAttr) => { s = s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); return inAttr ? s.replace(/"/g, "&quot;").replace(/\t/g, "&#9;").replace(/\n/g, "&#10;").replace(/\r/g, "&#13;") : s; };
/** Writes a node as XML, declaring the namespaces it needs. */
const toXml = (n, strict = false, scope = { "": null, xml: XMLSPACE }, state = { n: 1 }) => {
  const bad = (why) => { if (strict) oops("InvalidStateError", why); };
  const kids = (s) => $.call($.nKids, n, false).map((k) => toXml(k, strict, s, state)).join("");
  switch ($.call($.nType, n)) {
    case 3: if (/[\0-\x08\x0b\x0c\x0e-\x1f]/.test(n.data)) bad("The text can't be written as XML."); return escapeXml(n.data);
    case 4: return `<![CDATA[${n.data}]]>`;
    case 7: if (n.data.includes("?>")) bad("The instruction can't be written as XML."); return `<?${n.target} ${n.data}?>`;
    case 8: if (/--|-$/.test(n.data)) bad("The comment can't be written as XML."); return `<!--${n.data}-->`;
    case 9: case 11: return kids(scope);
    case 10: return `<!DOCTYPE ${n.name}${n.publicId ? ` PUBLIC "${n.publicId}"` : n.systemId ? " SYSTEM" : ""}${n.systemId ? ` "${n.systemId}"` : ""}>`;
    case 1: break;
    default: throw new TypeError("This can't be written as XML");
  }
  const space = n.namespaceURI, inner = { ...scope }, own_ = new Map();
  let out = "", ignored = false;
  for (const a of n.attributes) if (a.namespaceURI === XMLNS) { if (a.prefix) { if (a.value !== XMLSPACE && inner[a.localName] !== a.value) own_.set(a.localName, a.value); } else own_.set("", a.value || null); }
  const find = (uri, want) => { if (want && (own_.get(want) ?? inner[want]) === uri) return want; const l = Object.keys(inner).filter((p) => p && inner[p] === uri && !(own_.has(p) && own_.get(p) !== uri)); for (const [p, v] of own_) if (p && v === uri) l.push(p); return l.at(-1); };
  const outside = inner[""];
  let name;
  if (outside === space) { if (own_.has("") && own_.get("") !== space) { own_.delete(""); ignored = true; } name = space === XMLSPACE ? "xml:" + n.localName : n.localName; if (own_.has("")) inner[""] = own_.get(""); if (own_.has("") && own_.get("") === space) { own_.delete(""); ignored = true; } }
  else {
    let p = n.prefix === "xmlns" ? "xmlns" : space === null ? undefined : find(space, n.prefix);
    if (n.prefix === null && own_.has("") && own_.get("") === space) p = undefined;
    if (p) name = `${p}:${n.localName}`;
    else if (n.prefix && space !== null) { p = n.prefix; if (own_.has(p)) p = `ns${state.n++}`; own_.delete(p); inner[p] = space; out += ` xmlns:${p}="${escapeXml(space, true)}"`; name = `${p}:${n.localName}`; }
    else { name = n.localName; if (!own_.has("") || own_.get("") !== space) { ignored = true; own_.delete(""); inner[""] = space; out += ` xmlns="${escapeXml(space ?? "", true)}"`; } else inner[""] = space; }
  }
  for (const [p, v] of own_) inner[p] = v;
  if (strict && (n.localName.includes(":") || !xmlName.test(n.localName))) bad("The name can't be written as XML.");
  const seen = new Set();
  for (const a of n.attributes) {
    const s = a.namespaceURI, k = `${s} ${a.localName}`;
    if (strict && seen.has(k)) bad("An attribute is there twice.");
    seen.add(k);
    let p = null;
    if (s === XMLNS) { if (a.value === XMLSPACE || a.prefix === null && ignored || a.prefix !== null && !own_.has(a.localName) && scope[a.localName] === a.value) continue; if (strict && (a.value === XMLNS || a.prefix && a.value === "")) bad("The namespace can't be written as XML."); if (a.prefix) p = "xmlns"; }
    else if (s !== null) { p = s === XMLSPACE ? "xml" : find(s, a.prefix); if (!p) { p = a.prefix && !own_.has(a.prefix) && !(a.prefix in inner) ? a.prefix : `ns${state.n++}`; inner[p] = s; own_.set(p, s); out += ` xmlns:${p}="${escapeXml(s, true)}"`; } }
    if (strict && (a.localName.includes(":") || !xmlName.test(a.localName) || a.localName === "xmlns" && s === null)) bad("The attribute can't be written as XML.");
    out += ` ${p ? p + ":" : ""}${a.localName}="${escapeXml(a.value, true)}"`;
  }
  const body = n.localName === "template" && space === HTML ? toXml(n.content, strict, inner, state) : kids(inner);
  if (body === "" && !n.firstChild) { if (space !== HTML) return `<${name}${out}/>`; if (/^(area|base|basefont|bgsound|br|col|embed|frame|hr|img|input|keygen|link|menuitem|meta|param|source|track|wbr)$/.test(n.localName)) return `<${name}${out} />`; }
  return `<${name}${out}>${body}</${name}>`;
};
const markup = (context, text, whole = false) => {
  if (isXml(context) && !whole) {
    let spaces = "", at = context, seen = new Set();
    for (; at; at = at.parentElement) { if (!seen.has(at.prefix ?? "") && at.namespaceURI) { seen.add(at.prefix ?? ""); spaces += ` xmlns${at.prefix ? ":" + at.prefix : ""}="${escapeXml(at.namespaceURI, true)}"`; } for (const a of at.attributes) if (a.namespaceURI === XMLNS) { const p = a.name === "xmlns" ? "" : a.localName; if (!seen.has(p)) { seen.add(p); spaces += ` ${a.name}="${escapeXml(a.value, true)}"`; } } }
    const d = $.parseDoc(`<r${spaces}>${text}</r>`.replace(/^<r/, spaces.includes(' xmlns="') ? "<r" : "<r"), "application/xml"), root = d.documentElement;
    if (root.localName === "parsererror") oops("SyntaxError", root.textContent);
    const f = $.nMake(11, "", "", false, docOf(context));
    while (root.firstChild) insert(f, root.firstChild, null);
    return f;
  }
  const f = $.call($.nParse, context, text, whole); if (whole) rootTemplates(); for (const s of $.call($.queryAll, f, "script")) of(s).started = true; return f; };
const adjacent = (e, w, n) => {
  switch (w) {
    case "beforebegin": if (!e.parentNode) return null; insert(e.parentNode, n, e); break;
    case "afterbegin": insert(e, n, e.firstChild); break;
    case "beforeend": insert(e, n, null); break;
    case "afterend": if (!e.parentNode) return null; insert(e.parentNode, n, e.nextSibling); break;
    default: oops("SyntaxError", `'${w}' is not a position.`);
  }
  return n;
};
const scrollBox = (e, x, y) => { const a = $.call($.scrolled, e); $.call($.scrollBox, e, x, y); const b = $.call($.scrolled, e); if (a[0] !== b[0] || a[1] !== b[1]) queueTask(() => fire(e, "scroll")); };
const reveal = (e, block) => {
  for (let p = above(e); p; p = above(p)) {
    if (isRoot(p) || !/auto|scroll|hidden/.test($.call($.style, p, "overflow-y"))) continue;
    const [x, y, w, h] = $.call($.rect, e), [u, v, k, l] = $.call($.rect, p), a = new DOMRect(x, y, w, h), b = new DOMRect(u, v, k, l);
    if (a.top < b.top || a.bottom > b.bottom) scrollBox(p, p.scrollLeft, p.scrollTop + (block === "end" ? a.bottom - b.bottom : block === "center" ? (a.top + a.bottom - b.top - b.bottom) / 2 : a.top - b.top));
  }
  const at = $.call($.rect, e), r = new DOMRect(at[0], at[1], at[2], at[3]), y = pageYOffset;
  if (block === "nearest") { if (r.top < 0) window.scrollTo(pageXOffset, y + r.top); else if (r.bottom > innerHeight) window.scrollTo(pageXOffset, y + r.bottom - innerHeight); return; }
  window.scrollTo(pageXOffset, y + (block === "end" ? r.bottom - innerHeight : block === "center" ? r.top - (innerHeight - r.height) / 2 : r.top));
};
mix(Element, childNode, parentNode);
getters(Element.prototype, { namespaceURI: $.nSpace, prefix: $.nPrefix, localName: $.nLocal, firstElementChild: $.eFirst, lastElementChild: $.eLast, previousElementSibling: $.ePrev, nextElementSibling: $.eNext });
expose(Node, CharacterData, Text, CDATASection, Comment, ProcessingInstruction, DocumentType, DocumentFragment, Attr, NamedNodeMap, DOMTokenList, DOMStringMap, DOMRectReadOnly, DOMRect, Element);

// Shadow trees

class ShadowRoot extends DocumentFragment {
  constructor() { throw new TypeError("Illegal constructor"); }
  get host() { return of(this).host; }
  get mode() { return of(this).mode; }
  get delegatesFocus() { return !!of(this).delegates; }
  get slotAssignment() { return of(this).manual ? "manual" : "named"; } get clonable() { return !!of(this).clonable; } get serializable() { return !!of(this).serializable; }
  setHTMLUnsafe(v) { replaceAll(this, markup(of(this).host, str(v), true)); } getHTML(o = undefined) { return htmlOf(this, o); }
  get innerHTML() { return $.call($.nInner, this); }
  set innerHTML(v) { replaceAll(this, markup(of(this).host, v === null ? "" : str(v))); }
  get activeElement() { return focused ? seenFrom(this, focused) : null; }
  get styleSheets() { return of(this).sheets ??= sheetList(this); }
  get adoptedStyleSheets() { return adoptedBy(this); }
  set adoptedStyleSheets(l) { adoptSheets(this, l); }
  elementFromPoint(x, y) { return fromPoint(this, x, y); }
  elementsFromPoint(x, y) { return pileAt(this, x, y); }
}
/** What defines an element, whether it has been upgraded or not. */
const definitionFor = (e) => own.get(e)?.custom || own.get(e)?.early || (defs.n ? definitionOf(e) : undefined);
const attachShadow = (e, init, declared = false) => {
  if (!isObj(init) || init.mode !== "open" && init.mode !== "closed") throw new TypeError("mode must be 'open' or 'closed'");
  if (init.slotAssignment !== undefined && !/^(manual|named)$/.test(init.slotAssignment)) throw new TypeError("slotAssignment must be 'manual' or 'named'");
  const s = of(e);
  if (definitionFor(e)?.bans.includes("shadow")) oops("NotSupportedError", "This element does without a shadow root.");
  if (s.shadow && of(s.shadow).declared && !declared && of(s.shadow).mode === init.mode) { of(s.shadow).declared = false; replaceAll(s.shadow, null); return s.shadow; }
  if (s.shadow) oops("NotSupportedError", "The element already has a shadow root.");
  if (e.namespaceURI !== HTML || !/-/.test(e.localName) && !/^(article|aside|blockquote|body|div|footer|h[1-6]|header|main|nav|p|section|span)$/.test(e.localName)) oops("NotSupportedError", "This element can't have a shadow root.");
  const r = Object.setPrototypeOf($.nMake(11, "", "", false, e.ownerDocument), ShadowRoot.prototype);
  Object.assign(of(r), { host: e, mode: init.mode, manual: init.slotAssignment === "manual", delegates: !!init.delegatesFocus, declared, clonable: !!init.clonable, serializable: !!init.serializable });
  s.shadow = r; of(r).forInternals = !!(s.custom || s.early);
  shadowCount++;
  $.call($.setShadow, e, r, init.slotAssignment === "manual");
  return r;
};
expose(ShadowRoot);
handlers(ShadowRoot.prototype, ["slotchange"]);
/** Turns the templates that say so into shadow roots, those parsed since the last time. */
const rootTemplates = () => {
  const l = $.declared();
  for (let i = 0; i < l.length; i += 3) {
    const t = l[i], r = Object.setPrototypeOf(l[i + 1], ShadowRoot.prototype), e = l[i + 2], has = (k) => t.hasAttribute("shadowroot" + k);
    Object.assign(of(r), { host: e, mode: lower(t.getAttribute("shadowrootmode")), manual: lower(t.getAttribute("shadowrootslotassignment") ?? "") === "manual", delegates: has("delegatesfocus"), clonable: has("clonable"), serializable: has("serializable"), declared: true });
    of(e).shadow = r;
    shadowCount++;
  }
};
/** The markup inside a node, with the shadow roots asked for. */
const htmlOf = (n, o = undefined) => {
  const all = !!o?.serializableShadowRoots, given = o?.shadowRoots ? [...o.shadowRoots] : [];
  if (!all && !given.length) return $.call($.nInner, n);
  const put = (x) => { const c = $.call($.nClone, x, false); $.call($.nInsert, c, $.nMake(3, "\u0001", "", false, null), null); return $.call($.nOuter, c).split("\u0001"); };
  const inside = (x) => { let out = ""; const r = own.get(x)?.shadow; if (r && (of(r).serializable && all || given.includes(r))) out += `<template shadowrootmode="${of(r).mode}"${of(r).delegates ? ' shadowrootdelegatesfocus=""' : ""}${of(r).manual ? ' shadowrootslotassignment="manual"' : ""}${of(r).serializable ? ' shadowrootserializable=""' : ""}${of(r).clonable ? ' shadowrootclonable=""' : ""}>${inside(r)}</template>`; for (const k of $.call($.nKids, x, false)) { if (k.nodeType !== 1 || !$.call($.nKids, k, false).length && !own.get(k)?.shadow) out += $.call($.nOuter, k); else { const [a, b] = put(k); out += b === undefined ? a : a + inside(k) + b; } } return out; };
  return inside(n);
};

// Custom elements

/** How many elements have been defined, in all documents. */
const defs = { n: 0, formed: 0 }, byClass = new Map(), faces = new Set();
/** Elements with something to be told once the change that is being made is done. */
let pile = null;
const told = (e) => { const j = of(e).jobs; while (j && j.length) j.shift()(); };
const reacting = (f) => {
  if (defs.n === 0) return f();
  const up = pile; pile = [];
  try { return f(); } finally { const l = pile; pile = up; for (const e of l) told(e); }
};
const afterwards = (e, job) => { (of(e).jobs ??= []).push(job); if (pile) pile.push(e); else told(e); };
const callOf = (e, name, args) => { const f = own.get(e)?.custom?.calls[name]; return f && (() => guard(f, e, ...args)); };
const react = (e, name, ...args) => { const f = callOf(e, name, args); if (f) afterwards(e, f); };
/** An element and everything below it, shadow trees included. */
const deep = (n) => { if (!shadowCount) return $.call($.nType, n) === 1 ? [n, ...$.call($.queryAll, n, "*")] : [...$.call($.queryAll, n, "*")]; const out = []; const go = (n) => { if ($.call($.nType, n) === 1) out.push(n); const r = own.get(n)?.shadow; if (r) go(r); for (const k of $.call($.nKids, n, false)) go(k); }; go(n); return out; };
const customIn = (n) => { const t = $.call($.nType, n); return t === 1 || t === 11 || t === 9 ? deep(n).filter((e) => own.get(e)?.custom) : []; };
/** Which registry a document has: none if it isn't shown anywhere. */
const registryOf = (d) => d === document ? of(customElements) : of(d).view ? of(of(d).view.customElements) : null;
const findDefinition = (d, local, is) => { const r = registryOf(d)?.names; if (!r) return undefined; let f = r.get(local); if (f && f.local === local) return f; f = is ? r.get(is) : undefined; return f && f.local === local ? f : undefined; };
const isOf = (e) => { const s = own.get(e); return s?.is !== undefined ? s.is : e.getAttribute("is"); };
const definitionOf = (e) => e.namespaceURI === HTML ? findDefinition(docOf(e), $.call($.nLocal, e), isOf(e)) : undefined;
const upgrade = (e) => {
  const s = of(e), d = s.custom || s.failed ? undefined : definitionOf(e);
  if (!d) return;
  s.custom = d;
  const l = $.call($.aList, e), next = [];
  for (let i = 0; i < l.length; i += 4) if (d.watched.includes(l[i + 2])) next.push(callOf(e, "attributeChangedCallback", [l[i + 2], null, l[i + 1], l[i + 3] || null]));
  if (e.isConnected) next.push(callOf(e, "connectedCallback", []));
  s.custom = undefined; s.failed = true;
  d.made.push(e);
  try {
    if (d.bans.includes("shadow") && s.shadow) oops("NotSupportedError", "This element does without a shadow root.");
    s.early = d;
    if (Reflect.construct(d.c, []) !== e) throw new TypeError("The constructor answered another element");
  } catch (x) { s.jobs = []; s.early = undefined; report(x); return; } finally { d.made.pop(); }
  s.custom = d; s.failed = false; s.early = undefined;
  $.call($.flag, e, "defined", true);
  (s.jobs ??= []).unshift(...next.filter((f) => f));
  if (d.formed) { faces.add(e); $.call($.flag, e, "formed", true); formsMove(); told(e); }
};
const queueUpgrade = (e) => { const s = own.get(e); if (!s?.custom && !s?.failed && definitionOf(e)) afterwards(e, () => upgrade(e)); };
/** Tells form-associated elements about their forms, and whether they are disabled. */
const formsMove = () => {
  for (const e of [...faces]) {
    const s = of(e), f = formOf(e), off = disabledNow(e);
    if (f !== (s.formOwner ?? null)) { s.formOwner = f; react(e, "formAssociatedCallback", f); }
    if (off !== !!s.off) { s.off = off; react(e, "formDisabledCallback", off); }
    if (!e.isConnected && $.call($.nParent, e) === null) faces.delete(e);
  }
};
const facesIn = (n) => { if (defs.formed) { for (const e of customIn(n)) if (of(e).custom.formed) faces.add(e); } };
const customName = (n) => /^[a-z][^A-Z\s\/>\0]*-[^A-Z\s\/>\0]*$/.test(n) && !/^(annotation-xml|color-profile|font-face|font-face-src|font-face-uri|font-face-format|font-face-name|missing-glyph)$/.test(n);
class CustomElementRegistry {
  constructor() { Object.assign(of(this), { names: new Map(), classes: new Map(), waiting: new Map(), busy: false, doc: () => null }); }
  define(name, c, options = undefined) {
    need(arguments, 2, "define");
    const r = of(this);
    name = str(name);
    if (typeof c !== "function" || !$.isCtor(c)) throw new TypeError("The class is not a constructor");
    if (!customName(name)) oops("SyntaxError", `'${name}' is not a valid custom element name.`);
    if (r.names.has(name)) oops("NotSupportedError", `'${name}' has already been defined.`);
    if (r.classes.has(c)) oops("NotSupportedError", "This class has already been used.");
    const from = options?.extends, local = from === undefined || from === null ? name : str(from);
    if (local !== name && (customName(local) || !tags[local] && !/^(abbr|address|article|aside|b|bdi|bdo|cite|code|dd|dfn|dt|em|figcaption|figure|footer|header|hgroup|i|kbd|main|mark|nav|noscript|rp|rt|ruby|s|samp|search|section|small|strong|sub|summary|sup|u|var|wbr)$/.test(local))) oops("NotSupportedError", `'${local}' can't be extended.`);
    if (r.busy) oops("NotSupportedError", "An element is being defined already.");
    r.busy = true;
    const calls = {}, listed = (v) => v === undefined ? [] : Array.from(v, str);
    let watched = [], bans, formed;
    try {
      const proto = c.prototype;
      if (!isObj(proto)) throw new TypeError("The class has no prototype");
      const take = (k) => { const f = proto[k]; if (f !== undefined) { if (typeof f !== "function") throw new TypeError(`${k} is not a function`); calls[k] = f; } };
      for (const k of ["connectedCallback", "disconnectedCallback", "adoptedCallback", "connectedMoveCallback", "attributeChangedCallback"]) take(k);
      if (calls.attributeChangedCallback) watched = listed(c.observedAttributes);
      bans = listed(c.disabledFeatures);
      formed = !!c.formAssociated;
      if (formed) for (const k of ["formAssociatedCallback", "formResetCallback", "formDisabledCallback", "formStateRestoreCallback"]) take(k);
    } finally { r.busy = false; }
    const d = { name, local, c, calls, watched, bans, formed, made: [], doc: r.doc };
    r.names.set(name, d); r.classes.set(c, d); byClass.set(c, d);
    defs.n++; if (formed) defs.formed++;
    const doc = r.doc(), sel = local === name ? name : `${local}[is="${name}"]`;
    if (doc) reacting(() => { for (const e of doc === document ? $.everywhere(sel) : deep(doc)) queueUpgrade(e); });
    const w = r.waiting.get(name);
    r.waiting.delete(name);
    w?.ok(c);
  }
  get(name) { return of(this).names.get(str(name))?.c; }
  getName(c) { if (typeof c !== "function") throw new TypeError("The class is not a constructor"); return of(this).classes.get(c)?.name ?? null; }
  whenDefined(name) { name = str(name); const r = of(this); if (!customName(name)) return Promise.reject(new DOMException(`'${name}' is not a valid custom element name.`, "SyntaxError")); const d = r.names.get(name); if (d) return Promise.resolve(d.c); let w = r.waiting.get(name); if (!w) { w = {}; w.promise = new Promise((ok) => { w.ok = ok; }); r.waiting.set(name, w); } return w.promise; }
  upgrade(root) { if (!$.isNode(root)) throw new TypeError("The argument is not a Node"); reacting(() => { for (const e of deep(root)) queueUpgrade(e); }); }
}
expose(CustomElementRegistry);
/** Brings what a parser has made in a document to life. */
const enliven = (d) => {
  if (rules()) for (const e of $.call($.queryAll, d, "base[href]")) checkBase(e);
  if (d === document ? $.guard("hides", d) : of(d).hides) for (const e of $.call($.queryAll, d, `[nonce]:not([nonce=""])`)) hideNonce(e);
  rootTemplates();
  if (d === document) for (const e of $.call($.queryAll, d, "img")) if (!own.get(e)?.pic) loadImage(e);
  const r = defs.n ? registryOf(d)?.names : null;
  if (!r?.size) return;
  const sel = [...r.values()].map((d) => d.local === d.name ? d.name : `${d.local}[is="${d.name}"]`).join();
  reacting(() => { for (const e of d === document ? $.everywhere(sel) : deep(d)) queueUpgrade(e); });
};
/** What happens once a node is in its new place. */
const arrive = (n) => {
  const t = $.call($.nType, n);
  if (t !== 1 || !n.isConnected) return;
  rules();
  for (const e of [n, ...$.call($.queryAll, n, "*")]) {
    const s = own.get(e);
    if (ruled && $.call($.aGet, e, "nonce") && $.guard("hides", docOf(e))) hideNonce(e);
    if (defs.n) { if (s?.custom) react(e, "connectedCallback"); else queueUpgrade(e); }
    switch ($.call($.nLocal, e)) {
      case "script": if (!s?.started) runScript(e); break;
      case "link": loadLink(e); break;
      case "base": if (ruled) checkBase(e); break;
      case "style": { const ok = !rules() || $.guard("style", e); breached(); queueTask(() => fire(e, ok ? "load" : "error")); break; }
      case "img": if (!s?.pic || dozing.has(e)) loadImage(e); break;
      case "input": if (e.type === "image") loadImage(e); else if (e.type === "radio" && e.checked) quietRadios(e); break;
      case "iframe": loadFrame(e); break;
    }
    if (s?.shadow) for (const k of $.call($.nKids, s.shadow, true)) arrive(k);
  }
};
