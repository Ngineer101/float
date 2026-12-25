// Forms

const listed = "button, fieldset, input, object, output, select, textarea";
const isListed = (e) => /^(button|fieldset|input|object|output|select|textarea)$/.test(e.localName) && e.namespaceURI === HTML || !!own.get(e)?.custom?.formed;
/** The form an element belongs to: the one it names, the one it was read inside of, or the one around it. */
const formOf = (e) => {
  const id = e.localName === "img" ? null : e.getAttribute?.("form");
  if (id !== null && id !== undefined && e.isConnected) { const f = id === "" ? null : $.call($.byId, $.call($.nRoot, e), id); return f?.localName === "form" ? f : null; }
  return $.call($.formFor, e) ?? e.parentElement?.closest("form") ?? null;
};
const controlsOf = (form) => { const root = $.call($.nRoot, form); return $.call($.queryAll, root, defs.formed ? "*" : listed).filter((e) => isListed(e) && formOf(e) === form); };
const disabledNow = (e) => { if (e.hasAttribute("disabled")) return true; for (let p = e.parentElement; p; p = p.parentElement) if (p.localName === "fieldset" && p.hasAttribute("disabled")) { const l = firstOf(p, "legend"); if (!l?.contains(e)) return true; } return false; };
class HTMLFormControlsCollection extends HTMLCollection { namedItem(n) { return of(this).pick(str(n)) ?? null; } }
expose(HTMLFormControlsCollection);
/** The controls that `make` finds. A name that several have stands for a list of them. */
const controlList = (make) => {
  const list = collection(make, HTMLFormControlsCollection.prototype), groups = new Map();
  of(list).pick = (n) => {
    if (n === "") return undefined;
    const same = () => itemsOf(list).filter((e) => $.call($.aGet, e, "id") === n || $.call($.aGet, e, "name") === n), l = same();
    if (l.length < 2) return l[0];
    if (!groups.has(n)) groups.set(n, live(RadioNodeList.prototype, same));
    return groups.get(n);
  };
  return list;
};
/** An attribute that only takes some words: what is there, or one of the two others when it is missing or something else. */
const oneOf = (e, name, words, none, bad = none) => { const v = $.call($.aGet, e, name); if (v === null) return none; const w = lower(v); return words.includes(w) ? w : bad; };
const enctypes = ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"], methods = ["get", "post", "dialog"];
const actionOf = (e, name) => { const v = $.call($.aGet, e, name), d = e.ownerDocument; return v ? $.url(v, baseOf(d), d.characterSet)?.[0] ?? v : d.URL; };
element("form", class HTMLFormElement extends HTMLElement {
  get elements() { return of(this).controls ??= controlList(() => controlsOf(this).filter((e) => e.type !== "image")); }
  get length() { return this.elements.length; }
  get action() { return actionOf(this, "action"); } set action(v) { this.setAttribute("action", v); }
  get method() { return oneOf(this, "method", methods, "get"); } set method(v) { this.setAttribute("method", v); }
  get enctype() { return oneOf(this, "enctype", enctypes, enctypes[0]); } set enctype(v) { this.setAttribute("enctype", v); }
  get encoding() { return this.enctype; } set encoding(v) { this.enctype = v; }
  get autocomplete() { return oneOf(this, "autocomplete", ["on", "off"], "on"); } set autocomplete(v) { this.setAttribute("autocomplete", v); }
  submit() { sendForm(this, null); }
  requestSubmit(by = null) {
    if (by !== null) {
      if (!(by instanceof HTMLElement)) throw new TypeError("The submitter is not an HTML element.");
      if (!isSubmit(by)) throw new TypeError("The submitter is not a button that submits.");
      if (formOf(by) !== this) oops("NotFoundError", "The button is not in this form.");
    }
    submitForm(this, by);
  }
  reset() { resetForm(this); }
  checkValidity() { return faultsOf(this) === null; }
  reportValidity() { const l = faultsOf(this); if (l) complain(l); return l === null; }
}, { tokens: "relList=rel", text: "rel name target acceptCharset=accept-charset", flag: "noValidate" });
$.hide(HTMLFormElement.prototype, Symbol.iterator, Array.prototype.values, 5);
const isSubmit = (e) => e.localName === "button" ? e.type === "submit" : e.localName === "input" && (e.type === "submit" || e.type === "image");
/** Tells the controls of a form that hold something wrong: null when there are none, else those whose telling nobody took over. */
const faultsOf = (form) => { const bad = controlsOf(form).filter((e) => e.checkValidity && e.willValidate && !validityOf_(e).valid); return bad.length ? bad.filter((e) => fire(e, "invalid", { cancelable: true })) : null; };
/** Shows the user the first thing that is wrong. */
const complain = (l) => { const e = l.find((x) => canFocus(x)); if (e) { setFocus(e); showFault(e, e.validationMessage); } };

// What forms, lists and the document hold by name and number

$.named = (o, key) => {
  if (o.localName === "select") return typeof key === "number" ? optionsOf(o)[key] : undefined;
  if (o.localName === "form") {
    if (typeof key === "number") return itemsOf(o.elements)[key];
    const found = of(o.elements).pick(key), past = of(o).past ??= new Map();
    if (found) { if (found instanceof Element) past.set(key, found); return found; }
    const l = $.call($.queryAll, $.call($.nRoot, o), "img").filter((e) => ($.call($.aGet, e, "id") === key || $.call($.aGet, e, "name") === key) && formOf(e) === o);
    if (l.length) { if (l.length === 1) past.set(key, l[0]); return l.length === 1 ? l[0] : nodeList(l); }
    const was = past.get(key); if (was && formOf(was) === o) return was;
    return undefined;
  }
  if (typeof key === "number" || o.nodeType !== 9 || isXml(o)) return undefined;
  const find = () => $.call($.queryAll, o, "embed, form, iframe, img, object").filter((e) => { const n = $.call($.aGet, e, "name"); if (n === key) return true; return $.call($.aGet, e, "id") === key && (e.localName === "object" || e.localName === "img" && !!n); });
  const l = find();
  if (l.length < 2) return l[0]?.localName === "iframe" ? l[0].contentWindow : l[0];
  const lists = of(o).lists_ ??= new Map(); if (!lists.has(key)) lists.set(key, collection(find)); return lists.get(key);
};
/** What putting something at a number does; answers whether that means anything. */
$.putAt = (o, i, v) => { if (o.localName !== "select") return o.localName === "form"; putOption(o, i, v); return true; };
$.namesIn = (o) => {
  if (o.localName === "select") return optionsOf(o).map((_, i) => str(i));
  const l = o.localName === "form" ? [...itemsOf(o.elements), ...$.call($.queryAll, $.call($.nRoot, o), "img").filter((e) => formOf(e) === o)] : [], out = l.filter((e) => e.localName !== "img").map((_, i) => str(i));
  for (const e of l) for (const n of ["id", "name"]) { const v = $.call($.aGet, e, n); if (v && !out.includes(v)) out.push(v); }
  return out;
};

// What is wrong with a value

const mailLike = /^[\w.!#$%&'*+\/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i;
const matcher = (p) => { try { new RegExp(p, "v"); return new RegExp(`^(?:${p})$`, "v"); } catch { return null; } };
/** Whether a control can be changed by the user. */
const mutable = (e) => !disabledNow(e) && !(takesReadonly(e) && e.hasAttribute("readonly"));
const takesReadonly = (e) => e.localName === "textarea" || e.localName === "input" && valueMode(e.type) === "value" && e.type !== "range" && e.type !== "color";
const lacks = (e, type) => {
  if (type === "radio") return !!e.name && !radiosOf(e).some((x) => x.checked) && radiosOf(e).some((x) => x.hasAttribute("required"));
  if (!e.hasAttribute("required")) return false;
  switch (type) {
    case "checkbox": return !e.checked; case "file": return e.files.length === 0;
    case "select-one": case "select-multiple": { const l = optionsOf(e).filter((o) => o.selected); return l.length === 0 || !e.multiple && e.size <= 1 && l[0] === optionsOf(e)[0] && l[0].value === "" && l[0].parentElement === e; }
    case "range": case "color": case "hidden": case "submit": case "image": case "reset": case "button": return false;
  }
  return "value" in e && e.localName !== "button" && e.localName !== "output" && mutable(e) && e.value === "";
};
const validityOf_ = (e) => {
  const s = of(e), tag = e.localName, type = tag === "input" ? e.type : tag === "textarea" ? tag : e.type ?? tag, v = tag === "input" || tag === "textarea" ? e.value : "";
  const has = (n) => e.getAttribute(n), full = v !== "", texty = /^(text|search|url|tel|email|password)$/.test(type), timed = tag === "input" && steps(e), pattern = texty && full ? has("pattern") : null;
  const at = full && timed ? readAs(e, v) : NaN, low = timed ? readAs(e, has("min") ?? "") : NaN, high = timed ? readAs(e, has("max") ?? "") : NaN, turned = type === "time" && low > high;
  const each = type === "email" && e.multiple ? v.split(",") : [v], long = (texty || tag === "textarea") && full && !!s.edited, most = long ? e.maxLength : -1, least = long ? e.minLength : -1;
  const r = {
    valueMissing: lacks(e, type),
    typeMismatch: full && (type === "email" ? !each.every((x) => mailLike.test(x)) : type === "url" ? !URL.canParse(v) : false),
    patternMismatch: pattern !== null && ((m) => m !== null && !each.every((x) => m.test(x)))(matcher(pattern)),
    tooLong: most >= 0 && v.length > most, tooShort: least >= 0 && v.length < least,
    rangeUnderflow: turned ? at > high && at < low : at < low, rangeOverflow: turned ? at > high && at < low : at > high,
    stepMismatch: full && timed && !Number.isNaN(at) && offStep(e, at),
    badInput: s.draft !== undefined, customError: !!s.custom_,
  };
  r.valid = !Object.values(r).some((x) => x);
  return r;
};
class ValidityState { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } }
for (const k of ["valueMissing", "typeMismatch", "patternMismatch", "tooLong", "tooShort", "rangeUnderflow", "rangeOverflow", "stepMismatch", "badInput", "customError", "valid"]) Object.defineProperty(ValidityState.prototype, k, { get() { const s = of(this); return s.faults ? s.faults()[k] : validityOf_(s.e)[k]; }, enumerable: true, configurable: true });
expose(ValidityState);
/** Keeps what selectors go by up to date: which fields hold something wrong, and which nobody asks about. */
let judgedAt = -1;
const judgeFields = () => {
  const v = $.version(); if (v === judgedAt) return; judgedAt = v; $.judging();
  const mark = (e, k, on) => { const s = of(e), m = s.marks ??= {}; if (!!m[k] !== on) { m[k] = on; $.call($.flag, e, k, on); } };
  const l = shadowCount ? deep(document).filter((e) => e.nodeType === 1) : $.call($.queryAll, document, defs.formed ? "*" : listed + ", form"), bad = new Set(), sets = [];
  for (const e of l) {
    if (e.localName === "form" || e.localName === "fieldset") { sets.push(e); continue; }
    if (own.get(e)?.custom?.formed) { const i = of(e).internals, off = !i || !i.willValidate, no = !off && !validityOf(i).valid; mark(e, "exempt", off); if (no) bad.add(e); $.call($.flag, e, "invalid", no); continue; }
    if (!isListed(e)) continue;
    const free = !e.willValidate, r = validityOf_(e), no = !free && !r.valid;
    mark(e, "exempt", free); if (no) bad.add(e);
    if (!!of(e).wrong !== no || of(e).custom_ !== undefined) { of(e).wrong = no; $.call($.flag, e, "invalid", no); }
    const limits = e.localName === "input" && !free && steps(e) && (e.type === "range" || !Number.isNaN(readAs(e, e.getAttribute("min") ?? "")) || !Number.isNaN(readAs(e, e.getAttribute("max") ?? ""))), out = r.rangeUnderflow || r.rangeOverflow;
    mark(e, "inside", limits && !out); mark(e, "outside", limits && out);
  }
  if (sets.length) { const forms = new Set(); for (const e of bad) { const f = formOf(e); if (f) forms.add(f); } for (const e of sets) { const no = e.localName === "form" ? forms.has(e) : [...bad].some((b) => e.contains(b)); if (!!of(e).wrong !== no) { of(e).wrong = no; $.call($.flag, e, "invalid", no); } } }
};
/** Notes that the user has had a hand in a field. */
const touch = (e) => { const s = of(e); if (!s.touched) { s.touched = true; $.call($.flag, e, "touched", true); } };
const faultText = (e) => { const s = of(e), v = validityOf_(e), t = e.type; return v.valid ? "" : s.custom_ || (v.valueMissing ? t === "checkbox" ? "Please tick this box to go on." : t === "radio" ? "Please choose one of these." : t === "file" ? "Please choose a file." : /^select/.test(t) ? "Please choose something from the list." : "Please fill out this field." : v.badInput ? "Please enter a valid value." : v.typeMismatch ? t === "email" ? "Please enter an email address." : "Please enter an address." : v.patternMismatch ? e.title ? `Please match the requested format: ${e.title}` : "Please match the requested format." : v.tooLong ? `Please use at most ${e.maxLength} characters.` : v.tooShort ? `Please use at least ${e.minLength} characters.` : v.rangeUnderflow ? `The value must be ${e.min} or more.` : v.rangeOverflow ? `The value must be ${e.max} or less.` : "Please enter a valid value."); };
const labelList = (e) => e.localName === "input" && e.type === "hidden" ? null : of(e).labels ??= live(NodeList.prototype, () => $.call($.queryAll, $.call($.nRoot, e), "label").filter((l) => l.control === e));
/** What the user is being told about a field. */
let fault = null;
const showFault = (e, text) => { fault = { e, text, at: $.clock() }; setTimeout(() => { fault = null; }, 6000); };
const control = {
  get form() { return formOf(this); },
  get labels() { return labelList(this); },
  get validity() { const s = of(this); if (!s.validity) { s.validity = new ValidityState(own); of(s.validity).e = this; } return s.validity; },
  get validationMessage() { return this.willValidate ? faultText(this) : ""; },
  get willValidate() { return !/^(object|output|fieldset)$/.test(this.localName) && !/^(hidden|reset|button)$/.test(this.type) && mutable(this) && !(this.localName === "input" && this.hasAttribute("readonly")) && !this.closest("datalist"); },
  checkValidity() { if (!this.willValidate || validityOf_(this).valid) return true; fire(this, "invalid", { cancelable: true }); return false; },
  reportValidity() { if (!this.willValidate || validityOf_(this).valid) return true; if (fire(this, "invalid", { cancelable: true })) complain([this]); return false; },
  setCustomValidity(m) { need(arguments, 1, "setCustomValidity"); of(this).custom_ = m = str(m).replace(/\r\n?/g, "\n"); $.call($.flag, this, "invalid", m !== ""); },
};

// Selections in fields

/** Whether scripts may ask what is selected in a field. */
const selects = (e) => e.localName === "textarea" || /^(text|search|url|tel|password)$/.test(e.type);
const caret = (e) => { const n = shownOf(e).length, c = own.get(e)?.caret; return c ? [Math.min(c[0], n), Math.min(c[1], n)] : [0, 0]; };
const showCaret = (e) => { if (focused === e) $.caret(e, ...caret(e)); };
const putCaret = (e, a, b, direction = "none", tell = true) => {
  const s = of(e), n = shownOf(e).length, was = caret(e), way = s.direction ?? "none"; b = Math.min(b, n); a = Math.min(a, b);
  direction = direction === "forward" || direction === "backward" ? direction : "none";
  s.caret = [a, b]; s.direction = direction; showCaret(e);
  if (tell && (was[0] !== a || was[1] !== b || way !== direction) && !s.telling) { s.telling = true; queueTask(() => { s.telling = false; fire(e, "select", { bubbles: true }); if (docOf(e) === document) fire(document, "selectionchange"); }); }
};
const mustSelect = (e) => { if (!selects(e)) oops("InvalidStateError", "This kind of field has no selection to ask for."); };
const selection = {
  get selectionStart() { return selects(this) ? caret(this)[0] : null; }, set selectionStart(v) { mustSelect(this); v >>>= 0; putCaret(this, v, Math.max(v, caret(this)[1]), of(this).direction); },
  get selectionEnd() { return selects(this) ? caret(this)[1] : null; }, set selectionEnd(v) { mustSelect(this); v >>>= 0; putCaret(this, Math.min(caret(this)[0], v), v, of(this).direction); },
  get selectionDirection() { return selects(this) ? of(this).direction ?? "none" : null; }, set selectionDirection(v) { mustSelect(this); putCaret(this, ...caret(this), str(v)); },
  setSelectionRange(a, b, direction = undefined) { need(arguments, 2, "setSelectionRange"); mustSelect(this); putCaret(this, a >>> 0, b >>> 0, direction === undefined ? "none" : str(direction)); },
  setRangeText(t, a = undefined, b = undefined, mode = "preserve") {
    need(arguments, 1, "setRangeText"); if (arguments.length === 2) throw new TypeError("setRangeText takes a start and an end, or neither.");
    mustSelect(this); t = str(t); mode = str(mode);
    if (!["select", "start", "end", "preserve"].includes(mode)) throw new TypeError(`'${mode}' is not a way to select.`);
    const v = this.value, n = v.length, c = caret(this);
    if (a === undefined) [a, b] = c; else { a >>>= 0; b >>>= 0; }
    if (a > b) oops("IndexSizeError", "The start lies behind the end.");
    a = Math.min(a, n); b = Math.min(b, n);
    let [x, y] = c; const end = a + t.length, more = t.length - (b - a);
    keepValue(this, v.slice(0, a) + t + v.slice(b));
    if (mode === "select") { x = a; y = end; } else if (mode === "start") x = y = a; else if (mode === "end") x = y = end;
    else { if (x > b) x += more; else if (x > a) x = a; if (y > b) y += more; else if (y > a) y = end; }
    of(this).caret = c; putCaret(this, x, y, of(this).direction);
  },
  select() { if (this.localName === "textarea" || valueMode(this.type) === "value" && !/^(range|color)$/.test(this.type)) putCaret(this, 0, shownOf(this).length); },
};
/** What a field shows, which may not be a value yet. */
const shownOf = (e) => own.get(e)?.draft ?? e.value;
const setShown = (e, t) => { const fine = e.localName === "textarea" || !(e.type in kindsOf) && e.type !== "number" || t === "" || cleaned(e, t).replace("T", " ") === t.replace("T", " "); $.call($.setValue, e, fine ? cleaned(e, t) : ""); of(e).draft = fine ? undefined : t; $.call($.draft, e, fine ? undefined : t); };
/** Gives a field a value of its own. */
const keepValue = (e, v) => { $.call($.setValue, e, v); if (of(e).draft !== undefined) { of(e).draft = undefined; $.call($.draft, e, undefined); } };
const putValue = (e, v) => { const old = shownOf(e); of(e).edited = false; keepValue(e, v); if (old !== v) { putCaret(e, v.length, v.length, "none", false); } };

const inputTypes = new Set("hidden text search tel url email password date month week time datetime-local number range color checkbox radio file submit image reset button".split(" "));
const readNumber = (v, other = NaN) => /^-?(\d+(\.\d+)?|\.\d+)(e[-+]?\d+)?$/i.test(v) && Number.isFinite(+v) ? +v : other;
const pad = (n, k) => str(n).padStart(k, "0");
const dayAt = (y, m, d) => { const t = new Date(0); t.setUTCFullYear(y, m - 1, d); return +t; };
const DAY = 86400000;
/** The Monday that begins the first week of a year. */
const firstWeek = (y) => { const t = dayAt(y, 1, 4); return t - (new Date(t).getUTCDay() + 6) % 7 * DAY; };
/** Dates and times in fields: how to read and write them as numbers, and how large a step is. */
const kindsOf = {
  date: { read: (s) => { const m = /^(\d{4,})-(\d\d)-(\d\d)$/.exec(s); if (!m || +m[1] < 1 || +m[2] < 1 || +m[2] > 12 || +m[3] < 1) return NaN; const t = dayAt(+m[1], +m[2], +m[3]); return new Date(t).getUTCMonth() + 1 === +m[2] ? t : NaN; }, write: (n) => { const d = new Date(n); return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`; }, scale: DAY, step: 1 },
  month: { read: (s) => { const m = /^(\d{4,})-(\d\d)$/.exec(s); return m && +m[1] >= 1 && +m[2] >= 1 && +m[2] <= 12 ? (+m[1] - 1970) * 12 + +m[2] - 1 : NaN; }, write: (n) => `${pad(1970 + Math.floor(n / 12), 4)}-${pad((n % 12 + 12) % 12 + 1, 2)}`, scale: 1, step: 1 },
  week: { read: (s) => { const m = /^(\d{4,})-W(\d\d)$/.exec(s); if (!m || +m[1] < 1 || +m[2] < 1) return NaN; const t = firstWeek(+m[1]) + (+m[2] - 1) * 7 * DAY; return t < firstWeek(+m[1] + 1) ? t : NaN; }, write: (n) => { const t = n - (new Date(n).getUTCDay() + 6) % 7 * DAY, y = new Date(t + 3 * DAY).getUTCFullYear(); return `${pad(y, 4)}-W${pad(Math.round((t - firstWeek(y)) / (7 * DAY)) + 1, 2)}`; }, scale: 7 * DAY, step: 1, base: -3 * DAY },
  time: { read: (s) => { const m = /^(\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?$/.exec(s); return m && +m[1] < 24 && +m[2] < 60 && +(m[3] ?? 0) < 60 ? ((+m[1] * 60 + +m[2]) * 60 + +(m[3] ?? 0)) * 1000 + +(m[4] ?? "0").padEnd(3, "0") : NaN; }, write: (n) => { n = (n % DAY + DAY) % DAY; const s = Math.floor(n / 1000) % 60, ms = n % 1000; return `${pad(Math.floor(n / 3600000), 2)}:${pad(Math.floor(n / 60000) % 60, 2)}${s || ms ? ":" + pad(s, 2) : ""}${ms ? "." + pad(ms, 3).replace(/0+$/, "") : ""}`; }, scale: 1000, step: 60 },
  "datetime-local": { read: (s) => { const i = s.search(/[T ]/); return i < 0 ? NaN : kindsOf.date.read(s.slice(0, i)) + kindsOf.time.read(s.slice(i + 1)); }, write: (n) => { const day = Math.floor(n / DAY) * DAY; return `${kindsOf.date.write(day)}T${kindsOf.time.write(n - day)}`; }, scale: 1000, step: 60 },
};
const readAs = (e, v) => kindsOf[e.type] ? kindsOf[e.type].read(v) : readNumber(v), writeAs = (e, n) => kindsOf[e.type] ? kindsOf[e.type].write(n) : str(n);
const steps = (e) => e.type in kindsOf || e.type === "number" || e.type === "range";
/** How far apart the values of a field are, or 0 when any will do; and what they are counted from. */
const stepOf = (e) => { const a = e.getAttribute("step"), k = kindsOf[e.type] ?? { scale: 1, step: 1 }; if (a !== null && lower(a) === "any") return 0; const n = readNumber(a ?? ""); return (n > 0 ? n : k.step) * k.scale; };
const stepBase = (e) => { for (const n of ["min", "value"]) { const v = readAs(e, e.getAttribute(n) ?? ""); if (!Number.isNaN(v)) return v; } return kindsOf[e.type]?.base ?? 0; };
const offStep = (e, n) => { const s = stepOf(e); if (!s) return false; const k = (n - stepBase(e)) / s; return Math.abs(k - Math.round(k)) > 1e-7; };
const cleaned = (e, v) => { switch (e.type) { case "text": case "search": case "tel": case "password": return v.replace(/[\r\n]/g, ""); case "url": return trimmed(v.replace(/[\r\n]/g, "")); case "email": v = v.replace(/[\r\n]/g, ""); return e.multiple ? v.split(",").map((x) => plainMail(trimmed(x))).join(",") : plainMail(trimmed(v)); case "number": return Number.isNaN(readNumber(v)) ? "" : v; case "range": {
  const lo = readNumber(e.getAttribute("min") ?? "", 0), hi = Math.max(readNumber(e.getAttribute("max") ?? "", 100), lo); let n = readNumber(v, lo + (hi - lo) / 2);
  n = Math.min(Math.max(n, lo), hi);
  const step = stepOf(e); if (step) { const base = stepBase(e), k = (n - base) / step, r = Math.floor(k + 0.5 + 1e-9); if (Math.abs(k - Math.round(k)) > 1e-7) { n = base + r * step; if (n > hi + 1e-9) n -= step; if (n < lo - 1e-9) n += step; n = +n.toPrecision(15); } }
  return str(n); } case "color": { const p3 = lower(e.getAttribute("colorspace") ?? "") === "display-p3", alpha = e.hasAttribute("alpha"), how = (p3 ? "p3" : alpha ? "rgb" : "hex") + (alpha ? " alpha" : ""); return $.color(v, how) ?? $.color("#000000", how); } case "date": case "month": case "week": case "time": return Number.isNaN(kindsOf[e.type].read(v)) ? "" : v; case "datetime-local": { const n = kindsOf["datetime-local"].read(v); return Number.isNaN(n) ? "" : kindsOf["datetime-local"].write(n); } default: return v; } };
/** An address with its host written the way the network knows it. */
const plainMail = (v) => { if (!/[^\0-\x7f]/.test(v)) return v; const i = v.lastIndexOf("@"); if (i < 0) return v; const u = $.url("http://" + v.slice(i + 1)); return u ? v.slice(0, i + 1) + new URL(u[0]).hostname : v; };
const trimmed = (v) => v.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, "");
const valueMode = (t) => /^(checkbox|radio)$/.test(t) ? "on" : /^(hidden|submit|image|reset|button)$/.test(t) ? "plain" : t === "file" ? "file" : "value";
const kindOfInput = (t) => { t = lower(t ?? "text"); return inputTypes.has(t) ? t : "text"; };
/** Carries the value of a field over when it becomes another kind of field. */
const typeChanged = (e, old, now) => {
  old = kindOfInput(old); now = kindOfInput(now); if (old === now) return;
  const was = valueMode(old), mode = valueMode(now), kept = $.call($.value, e), s = of(e), could = /^(text|search|url|tel|password)$/.test(old);
  if (s.draft !== undefined) { s.draft = undefined; $.call($.draft, e, undefined); }
  if (was === "value" && (mode === "plain" || mode === "on")) { if (kept !== "") $.call($.aSet, e, "value", kept); $.call($.setValue, e, undefined); }
  else if (was !== "value" && mode === "value") $.call($.setValue, e, undefined);
  else if (mode === "file") $.call($.setValue, e, undefined);
  else if (mode === "value" && $.call($.value, e) !== "") $.call($.setValue, e, cleaned(e, kept));
  if (!could && selects(e)) { s.caret = undefined; s.direction = "none"; }
  if (now === "radio" && $.call($.checked, e)) quietRadios(e);
};
/** What a word for filling in a field by itself comes down to, or "" when it means nothing. */
const fillWords = new Set("name honorific-prefix given-name additional-name family-name honorific-suffix nickname username new-password current-password one-time-code organization-title organization street-address address-line1 address-line2 address-line3 address-level4 address-level3 address-level2 address-level1 country country-name postal-code cc-name cc-given-name cc-additional-name cc-family-name cc-number cc-exp cc-exp-month cc-exp-year cc-csc cc-type transaction-currency transaction-amount language bday bday-day bday-month bday-year sex url photo".split(" "));
const reachWords = new Set("tel tel-country-code tel-national tel-area-code tel-local tel-local-prefix tel-local-suffix tel-extension email impp".split(" "));
const fillOf = (e) => {
  const l = lower($.call($.aGet, e, "autocomplete") ?? "").split(/[\t\n\f\r ]+/).filter((w) => w); if (!l.length) return "";
  const hidden = e.localName === "input" && e.type === "hidden", out = []; let w = l.pop();
  if (w === "webauthn") { if (!l.length) return hidden ? "" : w; out.unshift(w); w = l.pop(); }
  if (w === "on" || w === "off") return l.length || hidden || out.length ? "" : w;
  if (!fillWords.has(w) && !reachWords.has(w)) return "";
  out.unshift(w);
  if (reachWords.has(w) && /^(home|work|mobile|fax|pager)$/.test(l.at(-1) ?? "")) out.unshift(l.pop());
  if (/^(shipping|billing)$/.test(l.at(-1) ?? "")) out.unshift(l.pop());
  if (/^section-/.test(l.at(-1) ?? "")) out.unshift(l.pop());
  return l.length ? "" : out.join(" ");
};
/** Members that say how much: never less than nothing, or than one. */
const amounts = (c, list) => { for (const [k, other, least] of list) { const a = lower(k); Object.defineProperty(c.prototype, k, { get() { const m = /^[\t\n\f\r ]*\+?(\d+)/.exec($.call($.aGet, this, a) ?? ""), n = m ? +m[1] : NaN; return n >= least && n <= 2147483647 ? n : other; }, set(v) { v = least > 0 || k === "size" ? v >>> 0 : v | 0; if (v < 0 || k === "size" && v === 0 && least > 0) oops("IndexSizeError", `${k} can't be ${v}.`); this.setAttribute(a, least > 0 && (v === 0 || v > 2147483647) ? other : v); }, enumerable: true, configurable: true }); } };
const formParts = {
  get formAction() { return actionOf(this, "formaction"); }, set formAction(v) { this.setAttribute("formaction", v); },
  get formMethod() { return oneOf(this, "formmethod", methods, "", "get"); }, set formMethod(v) { this.setAttribute("formmethod", v); },
  get formEnctype() { return oneOf(this, "formenctype", enctypes, "", enctypes[0]); }, set formEnctype(v) { this.setAttribute("formenctype", v); },
};
const filling_ = { get autocomplete() { return fillOf(this); }, set autocomplete(v) { this.setAttribute("autocomplete", v); } };
element("input", class HTMLInputElement extends HTMLElement {
  get type() { return kindOfInput($.call($.aGet, this, "type")); } set type(v) { this.setAttribute("type", v); }
  get value() { switch (valueMode(this.type)) { case "on": return this.getAttribute("value") ?? "on"; case "plain": return this.getAttribute("value") ?? ""; case "file": return this.files.length ? "C:\\fakepath\\" + this.files[0].name : ""; } return cleaned(this, $.call($.value, this)); }
  set value(v) { v = v === null ? "" : str(v); switch (valueMode(this.type)) { case "on": case "plain": this.setAttribute("value", v); return; case "file": if (v !== "") oops("InvalidStateError", "A file field can only be emptied."); of(this).files = undefined; $.call($.setValue, this, undefined); return; } putValue(this, cleaned(this, v)); }
  get defaultValue() { return this.getAttribute("value") ?? ""; } set defaultValue(v) { this.setAttribute("value", v); }
  get checked() { return $.call($.checked, this); } set checked(v) { $.call($.setChecked, this, !!v); if (v && this.type === "radio") quietRadios(this); }
  get indeterminate() { return !!of(this).mixed; } set indeterminate(v) { of(this).mixed = !!v; $.call($.flag, this, "mixed", !!v); }
  get valueAsNumber() { return steps(this) ? readAs(this, this.value) : NaN; }
  set valueAsNumber(v) { v = +v; if (v === Infinity || v === -Infinity) throw new TypeError("That isn't a finite number."); if (!steps(this)) oops("InvalidStateError", "This field holds no number."); this.value = Number.isNaN(v) ? "" : writeAs(this, v); }
  get valueAsDate() { const t = this.type; if (!(t in kindsOf) || t === "datetime-local") return null; const n = readAs(this, this.value); return Number.isNaN(n) ? null : new Date(t === "month" ? dayAt(1970 + Math.floor(n / 12), (n % 12 + 12) % 12 + 1, 1) : n); }
  set valueAsDate(d) { const t = this.type; if (d !== null && !(d instanceof Date)) throw new TypeError("That isn't a date."); if (!(t in kindsOf) || t === "datetime-local") oops("InvalidStateError", "This field holds no date."); this.value = d === null || Number.isNaN(+d) ? "" : t === "month" ? d.toISOString().slice(0, -17) : writeAs(this, +d); }
  get files() { return this.type === "file" ? of(this).files ??= Object.assign(Object.create(FileList.prototype), { length: 0 }) : null; } set files(v) { if (v === null || this.type !== "file") return; if (!(v instanceof FileList)) throw new TypeError("That isn't a list of files."); of(this).files = v; $.call($.setValue, this, v.length > 1 ? `${v.length} files` : v[0]?.name); }
  get alpha() { return this.hasAttribute("alpha"); } set alpha(v) { this.toggleAttribute("alpha", !!v); } get colorSpace() { return oneOf(this, "colorspace", ["limited-srgb", "display-p3"], "limited-srgb"); } set colorSpace(v) { this.setAttribute("colorspace", v); }
  get list() { if (/^(hidden|checkbox|radio|file|submit|image|reset|button|password)$/.test(this.type)) return null; const id = this.getAttribute("list"), l = id ? $.call($.byId, $.call($.nRoot, this), id) : null; return l?.localName === "datalist" ? l : null; }
  get width() { return imageSide(this, "width"); } set width(v) { this.setAttribute("width", v >>> 0); } get height() { return imageSide(this, "height"); } set height(v) { this.setAttribute("height", v >>> 0); }
  stepUp(n = 1) { stepBy(this, n | 0); } stepDown(n = 1) { stepBy(this, -(n | 0)); }
  showPicker() { if (!mutable(this) || this.hasAttribute("readonly") && this.type in kindsOf) oops("InvalidStateError", "This field can't be changed."); mayPick(this); if (this.type === "file") pickFiles(this); else openFor(this); }
}, { text: "accept alt dirName formTarget max min name pattern placeholder step align useMap", link: "src", flag: "defaultChecked=checked disabled multiple readOnly required formNoValidate" });
amounts(HTMLInputElement, [["size", 20, 1], ["maxLength", -1, 0], ["minLength", -1, 0]]);
const imageSide = (e, way) => { if (e.type !== "image") return 0; if ($.call($.metrics, e)[6]) return Math.round($.call($.rects, e)[way === "width" ? 2 : 3]); const m = /^\s*(\d+)/.exec(e.getAttribute(way) ?? ""); return m ? +m[1] : $.pictureSize(e.src)?.[way === "width" ? 0 : 1] ?? 0; };
const mayPick = (e) => { if (docOf(e) === document && family.parent && !["file", "color"].includes(e.type)) oops("SecurityError", "A frame of another site may not open this."); if (!active()) oops("NotAllowedError", "Only something the user did lets a page open this."); useUp(); };
/** Moves the value of a field by a number of steps, to where a step ends and inside its limits. */
const stepBy = (e, n, typed = false) => {
  if (!steps(e)) oops("InvalidStateError", "This field has no steps.");
  let step = stepOf(e); if (!step) { if (!typed) oops("InvalidStateError", "This field takes any value."); step = kindsOf[e.type] ? kindsOf[e.type].step * kindsOf[e.type].scale : 1; }
  const ranged = e.type === "range", lo = readAs(e, e.getAttribute("min") ?? ""), hi = readAs(e, e.getAttribute("max") ?? ""), low = Number.isNaN(lo) ? ranged ? 0 : -Infinity : lo, high = Number.isNaN(hi) ? ranged ? 100 : Infinity : hi, base = stepBase(e);
  if (low > high || n === 0) return;
  const first = base + Math.ceil((low - base) / step - 1e-9) * step, last = base + Math.floor((high - base) / step + 1e-9) * step;
  if (first > high) return;
  let v = readAs(e, e.value); const none = Number.isNaN(v); if (none) v = kindsOf[e.type] && typed ? Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / kindsOf[e.type].scale) * kindsOf[e.type].scale : 0;
  const was = v, k = (v - base) / step;
  if (Math.abs(k - Math.round(k)) > 1e-7) { v = base + (n > 0 ? Math.floor(k) + n : Math.ceil(k) + n) * step; } else v = base + (Math.round(k) + n) * step;
  if (v < low) v = first; if (v > high) v = last;
  if (!none && (n > 0 ? v < was : v > was)) return;
  e.value = writeAs(e, +v.toPrecision(15));
};
const radiosOf = (e) => { const n = $.call($.aGet, e, "name"); if (!n) return [e]; const l = $.call($.queryAll, $.call($.nRoot, e), "input").filter((x) => x.type === "radio" && $.call($.aGet, x, "name") === n && formOf(x) === formOf(e)); return l.includes(e) ? l : [e, ...l]; };
const quietRadios = (e) => { for (const x of radiosOf(e)) if (x !== e && $.call($.checked, x)) $.call($.setChecked, x, false); };
element("textarea", class HTMLTextAreaElement extends HTMLElement {
  get type() { return "textarea"; }
  get value() { return $.call($.value, this).replace(/\r\n?/g, "\n"); } set value(v) { putValue(this, (v === null ? "" : str(v)).replace(/\r\n?/g, "\n")); }
  get defaultValue() { let t = ""; for (const k of $.call($.nKids, this, false)) if (k.nodeType === 3 || k.nodeType === 4) t += k.data; return t; } set defaultValue(v) { this.textContent = v; }
  get textLength() { return this.value.length; }
}, { text: "dirName name placeholder wrap", flag: "disabled readOnly required" });
amounts(HTMLTextAreaElement, [["cols", 20, 1], ["rows", 2, 1], ["maxLength", -1, 0], ["minLength", -1, 0]]);
element("button", class HTMLButtonElement extends HTMLElement { get command() { const v = this.getAttribute("command") ?? "", k = lower(v); return v.startsWith("--") || k === "" ? v : /^(toggle-popover|show-popover|hide-popover|close|request-close|show-modal)$/.test(k) ? k : ""; } set command(v) { this.setAttribute("command", v); } get type() { const t = lower(this.getAttribute("type") ?? ""); return t === "reset" || t === "button" || t === "submit" ? t : this.hasAttribute("command") || this.hasAttribute("commandfor") || this.parentElement?.localName === "select" ? "button" : "submit"; } set type(v) { this.setAttribute("type", v); } }, { text: "name value formTarget", flag: "disabled formNoValidate" });
mix(HTMLInputElement, formParts, filling_); mix(HTMLButtonElement, formParts); mix(HTMLTextAreaElement, filling_);
const optionsOf = (e) => $.call($.queryAll, e, "option");
/** Makes sure that a single choice has exactly one option chosen. */
const settleSelect = (e) => { if (e.multiple) return; const l = optionsOf(e), on = l.filter((o) => $.call($.checked, o)); if (on.length > 1) for (const o of on.slice(0, -1)) $.call($.setChecked, o, false); };
/** Puts an option at a place of a list, making room when that lies further on; nothing takes one away. */
const putOption = (s, i, v) => {
  if (v === null || v === undefined) { optionsOf(s)[i]?.remove(); return; }
  if (!(v instanceof HTMLOptionElement)) throw new TypeError("Only options go into a list.");
  const n = optionsOf(s).length; if (i > n) s.length = i;
  const old = optionsOf(s)[i]; if (old) old.replaceWith(v); else s.append(v);
};
element("select", class HTMLSelectElement extends HTMLElement {
  get type() { return this.multiple ? "select-multiple" : "select-one"; }
  get options() { const s = of(this); if (!s.options) { s.options = collection(() => optionsOf(this), HTMLOptionsCollection.prototype); of(s.options).select = this; } return s.options; }
  get length() { return optionsOf(this).length; } set length(n) { n >>>= 0; const l = optionsOf(this); if (n > l.length && n > 100000) return; for (let i = l.length - 1; i >= n; i--) l[i].remove(); if (n > l.length) { const f = document.createDocumentFragment(); for (let i = l.length; i < n; i++) f.append(this.ownerDocument.createElement("option")); this.append(f); } }
  item(i) { return optionsOf(this)[i >>> 0] ?? null; } namedItem(n) { n = str(n); return n === "" ? null : optionsOf(this).find((o) => o.id === n || o.getAttribute("name") === n) ?? null; }
  add(e, before = null) {
    need(arguments, 1, "add"); if (!(e instanceof HTMLOptionElement || e instanceof HTMLOptGroupElement)) throw new TypeError("Only options and groups of them go into a list.");
    if (e.contains(this)) oops("HierarchyRequestError", "The list is inside of that.");
    if (before !== null && before !== undefined && !(before instanceof HTMLElement)) before = optionsOf(this)[before | 0] ?? null;
    if (before && !this.contains(before)) oops("NotFoundError", "The other element is not in this list."); if (before === e) return;
    insert(before?.parentNode ?? this, e, before ?? null);
  }
  remove(i = undefined) { if (arguments.length === 0) remove(this); else optionsOf(this)[i | 0]?.remove(); }
  get selectedOptions() { return of(this).chosen ??= collection(() => optionsOf(this).filter((o) => o.selected)); }
  get selectedIndex() { settleSelect(this); const l = optionsOf(this), i = l.findIndex((o) => $.call($.checked, o)); return i >= 0 || this.multiple || this.size > 1 || of(this).none ? i : l.findIndex((o) => !shutOption(o)); }
  set selectedIndex(i) { i |= 0; const l = optionsOf(this); of(this).none = !l[i]; l.forEach((o, k) => $.call($.setChecked, o, k === i)); }
  get value() { const o = optionsOf(this)[this.selectedIndex]; return o ? o.value : ""; }
  set value(v) { v = str(v); const l = optionsOf(this); this.selectedIndex = l.findIndex((o) => o.value === v); }
  showPicker() { if (!mutable(this)) oops("InvalidStateError", "This list can't be changed."); mayPick(this); if (!boxed(this)) oops("NotSupportedError", "The list isn't shown."); openFor(this); }
}, { text: "name", flag: "disabled multiple required" });
mix(HTMLSelectElement, filling_); amounts(HTMLSelectElement, [["size", 0, 0]]);
$.hide(HTMLSelectElement.prototype, Symbol.iterator, Array.prototype.values, 5);
const optionText = (e) => { let t = ""; for (const k of $.call($.nKids, e, false)) t += k.nodeType === 3 || k.nodeType === 4 ? k.data : k.nodeType === 1 && !(k.localName === "script" && (k.namespaceURI === HTML || k.namespaceURI === SVG)) ? optionText(k) : ""; return t; };
element("option", class HTMLOptionElement extends HTMLElement {
  get value() { return this.getAttributeNS(null, "value") ?? this.text; } set value(v) { this.setAttribute("value", v); }
  get text() { return trimmed(optionText(this).replace(/[\t\n\f\r ]+/g, " ")); } set text(v) { this.textContent = v; }
  get label() { return this.getAttributeNS(null, "label") ?? this.text; } set label(v) { this.setAttribute("label", v); }
  get selected() { const s = this.closest("select"); return s && !s.multiple ? optionsOf(s)[s.selectedIndex] === this : $.call($.checked, this); }
  set selected(v) { const s = this.closest("select"); if (s && !s.multiple) { if (v) for (const o of optionsOf(s)) if (o !== this) $.call($.setChecked, o, false); of(s).none = false; } $.call($.setChecked, this, !!v); }
  get index() { const s = this.closest("select"); return s ? optionsOf(s).indexOf(this) : 0; }
  get form() { const s = this.closest("select"); return s ? formOf(s) : null; }
}, { flag: "defaultSelected=selected disabled" });
const Option = function Option(text = "", value = undefined, defaultSelected = false, selected = false) { if (!new.target) throw new TypeError("Option must be called with 'new'."); const e = document.createElement("option"); if (new.target !== Option) Object.setPrototypeOf(e, new.target.prototype); text = str(text); if (text !== "") e.append(text); if (value !== undefined) e.setAttribute("value", value); if (defaultSelected) e.setAttribute("selected", ""); if (!!selected !== !!defaultSelected) $.call($.setChecked, e, !!selected); return e; };
Option.prototype = HTMLOptionElement.prototype; $.hide(window, "Option", Option, 5);
element("optgroup", class HTMLOptGroupElement extends HTMLElement { }, { text: "label", flag: "disabled" });
element("datalist", class HTMLDataListElement extends HTMLElement { get options() { return of(this).options ??= collection(() => optionsOf(this)); } });
element("fieldset", class HTMLFieldSetElement extends HTMLElement { get type() { return "fieldset"; } get elements() { return of(this).controls ??= collection(() => $.call($.queryAll, this, "*").filter(isListed)); } }, { text: "name", flag: "disabled" });
element("legend", class HTMLLegendElement extends HTMLElement { get form() { const f = this.parentElement; return f?.localName === "fieldset" ? formOf(f) : null; } }, { text: "align" });
const labelable = (e) => e && (/^(button|input|meter|output|progress|select|textarea)$/.test(e.localName) && e.namespaceURI === HTML && e.type !== "hidden" || own.get(e)?.custom?.formed) ? e : null;
element("label", class HTMLLabelElement extends HTMLElement { get control() { const id = this.getAttribute("for"); return id !== null ? id === "" ? null : labelable($.call($.byId, $.call($.nRoot, this), id)) : $.call($.queryAll, this, defs.formed ? "*" : "button, input, meter, output, progress, select, textarea").find(labelable) ?? null; } get form() { return this.control ? formOf(this.control) : null; } }, { text: "htmlFor=for" });
element("output", class HTMLOutputElement extends HTMLElement { get type() { return "output"; } get value() { return this.textContent; } set value(v) { of(this).other ??= this.textContent; this.textContent = v; } get defaultValue() { return of(this).other ?? this.textContent; } set defaultValue(v) { if (of(this).other === undefined) this.textContent = v; else of(this).other = str(v); } }, { text: "name", tokens: "htmlFor=for" });
/** A number in an attribute, as the standard reads them. */
const numberIn = (e, name, other) => { const m = /^[\t\n\f\r ]*([-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?)/i.exec($.call($.aGet, e, name) ?? ""), n = m ? +m[1] : NaN; return Number.isFinite(n) ? n : other; };
const finite = (v) => { v = +v; if (!Number.isFinite(v)) throw new TypeError("That isn't a finite number."); return v; };
const within = (v, lo, hi) => v < lo ? lo : v > hi ? hi : v;
element("progress", class HTMLProgressElement extends HTMLElement {
  get max() { const v = numberIn(this, "max", 1); return v > 0 ? v : 1; } set max(v) { v = finite(v); if (v > 0) this.setAttribute("max", v); }
  get value() { return within(numberIn(this, "value", 0), 0, this.max); } set value(v) { this.setAttribute("value", finite(v)); }
  get position() { return this.hasAttribute("value") ? this.value / this.max : -1; }
});
element("meter", class HTMLMeterElement extends HTMLElement { });
for (const [k, f] of [["min", (e) => numberIn(e, "min", 0)], ["max", (e) => Math.max(e.min, numberIn(e, "max", 1))], ["value", (e) => within(numberIn(e, "value", 0), e.min, e.max)], ["low", (e) => within(numberIn(e, "low", e.min), e.min, e.max)], ["high", (e) => within(numberIn(e, "high", e.max), e.low, e.max)], ["optimum", (e) => within(numberIn(e, "optimum", (e.min + e.max) / 2), e.min, e.max)]]) Object.defineProperty(HTMLMeterElement.prototype, k, { get() { return f(this); }, set(v) { this.setAttribute(k, finite(v)); }, enumerable: true, configurable: true });
for (const c of [HTMLInputElement, HTMLTextAreaElement, HTMLButtonElement, HTMLSelectElement, HTMLOutputElement, HTMLFieldSetElement, HTMLObjectElement]) mix(c, control);
delete HTMLFieldSetElement.prototype.labels; delete HTMLObjectElement.prototype.labels;
mix(HTMLInputElement, selection); mix(HTMLTextAreaElement, selection);
for (const c of [HTMLProgressElement, HTMLMeterElement]) Object.defineProperty(c.prototype, "labels", Object.getOwnPropertyDescriptor(control, "labels"));

// Sending and resetting

/** The names and values a form sends. */
const crumbUrl = (d) => d !== document && /^https?:/.test(of(d).url ?? "") ? of(d).url : undefined;
const dirOf = (e) => e.matches(":dir(rtl)") ? "rtl" : "ltr";
const wrapped = (v, n) => v.split("\n").map((l) => { const out = []; for (let i = 0; i === 0 || i < l.length; i += n) out.push(l.slice(i, i + n)); return out.join("\n"); }).join("\n");
const entriesOf = (form, by, charset = "UTF-8") => {
  const out = [];
  for (const e of controlsOf(form)) {
    if (disabledNow(e) || e.closest("datalist")) continue;
    const name = e.getAttribute("name") ?? "", t = e.type;
    if (own.get(e)?.custom?.formed) { const v = own.get(e).formValue; if (v instanceof FormData) for (const p of v) out.push(p); else if (name && v !== undefined && v !== null) out.push([name, v]); continue; }
    if (/^(submit|reset|button)$/.test(t) && e !== by || t === "image" && e !== by || (t === "checkbox" || t === "radio") && !e.checked) continue;
    if (t === "image") { const p = name ? name + "." : ""; const [x, y] = own.get(e)?.hitAt ?? [0, 0]; out.push([p + "x", String(x)], [p + "y", String(y)]); continue; }
    if (!name || e.localName === "object" || e.localName === "output" || e.localName === "fieldset") continue;
    if (e.localName === "select") { for (const o of optionsOf(e)) if (o.selected && !shutOption(o)) out.push([name, o.value]); } else if (t === "file") { if (e.files.length === 0) out.push([name, new File([], "", { type: "application/octet-stream" })]); for (const f of e.files) out.push([name, f]); } else if (t === "hidden" && lower(name) === "_charset_") out.push([name, charset]);
    else { out.push([name, e.localName === "textarea" && lower(e.getAttribute("wrap") ?? "") === "hard" ? wrapped(e.value, e.cols) : e.value]); const dir = e.getAttribute("dirname"); if (dir && (e.localName === "textarea" || /^(hidden|text|search|tel|url|email|password|submit|reset|button)$/.test(t))) out.push([dir, dirOf(e)]); }
  }
  return out;
};
const submitForm = (form, by) => {
  const s = of(form); if (!form.isConnected || s.sending) return;
  s.sending = true;
  try {
    const free = form.hasAttribute("novalidate") || by?.hasAttribute("formnovalidate");
    if (!free) { for (const e of controlsOf(form)) touch(e); const bad = faultsOf(form); if (bad) { complain(bad); return; } }
    if (!fire(form, "submit", { bubbles: true, cancelable: true, submitter: by }, SubmitEvent)) return;
  } finally { s.sending = false; }
  sendForm(form, by);
};
/** What Enter in a field does: it presses the form's first button, or sends a form that asks for a single thing. */
const enterForm = (f) => {
  const l = controlsOf(f), by = l.find(isSubmit);
  if (by) { if (!disabledNow(by)) by.click(); return; }
  if (l.filter((e) => e.localName === "input" && /^(text|search|tel|url|email|password|number)$/.test(e.type)).length <= 1) submitForm(f, null);
};
const encodedAs = (charset, t) => /^UTF-/.test(charset) ? t : new Uint8Array($.charset("encode", charset, t.toWellFormed()));
const formPart = (charset, v) => { v = v.toWellFormed(); let out = ""; for (const b of new Uint8Array($.charset("encode", charset, v.replace(/\r\n?|\n/g, "\r\n")))) { const c = String.fromCharCode(b); out += c === " " ? "+" : b < 128 && /[\w*.\-]/.test(c) ? c : "%" + b.toString(16).toUpperCase().padStart(2, "0"); } return out; };
const sendForm = (form, by) => {
  if (!form.isConnected) return;
  const pick = (a, own_) => by?.hasAttribute("form" + a) ? by.getAttribute("form" + a) : own_, doc = docOf(form);
  const method = by?.hasAttribute("formmethod") ? by.formMethod : form.method;
  if (method === "dialog") { const d = form.closest("dialog"); if (d?.hasAttribute("open")) d.close(by?.type === "image" ? (own.get(by)?.hitAt ?? [0, 0]).join(",") : by?.getAttribute("value") ?? undefined); return; }
  const charset = form.acceptCharset.trim().split(/[\s,]+/).map((l) => $.charset("named", l)).find((n) => n) ?? doc.characterSet;
  const data = formEntries(form, by ?? undefined, /^UTF-/.test(charset) ? "UTF-8" : charset); if (data === null || !form.isConnected) return;
  const list = data.map(([k, v]) => [crlf(k), typeof v === "string" ? crlf(v) : crlf(v.name)]);
  const action = $.url(pick("action", form.getAttribute("action")) || doc.URL, baseOf(doc), doc.characterSet);
  if (!action || !mayLoad(doc, "form-action", action[0], form)) return;
  const type = by?.hasAttribute("formenctype") ? by.formEnctype : form.enctype, target = pick("target", form.getAttribute("target")) ?? $.call($.query, doc, "base[target]")?.getAttribute("target") ?? "";
  const text = /^UTF-/.test(charset) ? new URLSearchParams(list).toString() : list.map(([k, v]) => `${formPart(charset, k)}=${formPart(charset, v)}`).join("&");
  let url = action[0], body, kind;
  if (/^(javascript|data):$/.test(action[1]) && method === "post") { /* these take nothing along */ } else if (method !== "post") { if (/^(https?|file|data|about):/.test(url)) { const i = url.indexOf("#"), head = i < 0 ? url : url.slice(0, i), q = head.indexOf("?"); url = `${q < 0 ? head : head.slice(0, q)}?${text}${i < 0 ? "" : url.slice(i)}`; } }
  else if (type === "multipart/form-data") { const [b, mark] = multipart(data, charset); body = b; kind = `multipart/form-data; boundary=${mark}`; }
  else if (type === "text/plain") { body = encodedAs(charset, list.map(([k, v]) => `${k}=${v}\r\n`).join("")); kind = type; } else { body = text; kind = type; }
  // Sending twice before the first has gone out sends only the last.
  const s = of(form), rel = form.relList, plan = s.plan = { };
  queueTask(() => { if (s.plan !== plan) return; s.plan = undefined; if (body === undefined) navigate(form, target, url, "GET", "", "", rel.contains("noreferrer") ? "no-referrer" : ""); else navigate(form, target, url, "POST", body, kind, rel.contains("noreferrer") ? "no-referrer" : ""); });
};
const resetForm = (form) => { const s = of(form); if (s.resetting) return; s.resetting = true; try { defs.n ? reacting(() => resetNow(form)) : resetNow(form); } finally { s.resetting = false; } };
const resetNow = (form) => {
  if (!fire(form, "reset", { bubbles: true, cancelable: true })) return;
  for (const e of controlsOf(form)) {
    if (own.get(e)?.custom?.formed) react(e, "formResetCallback");
    else if (e.localName === "select") { of(e).none = false; for (const o of optionsOf(e)) $.call($.setChecked, o, undefined); }
    else if (e.localName === "output") { const t = of(e).other; if (t !== undefined) { of(e).other = undefined; e.textContent = t; } }
    else if (e.localName === "input" || e.localName === "textarea") { keepValue(e, undefined); $.call($.setChecked, e, undefined); of(e).files = undefined; const n = shownOf(e).length; if (own.get(e)?.caret) putCaret(e, n, n, "none", false); }
    of(e).edited = of(e).typed = false; if (of(e).touched) { of(e).touched = false; $.call($.flag, e, "touched", false); }
  }
};

// Every element's interface is known by now.
$.protos({ ...tags, image: HTMLUnknownElement.prototype, "#htmlelement": HTMLElement.prototype, "#html": HTMLUnknownElement.prototype, "#element": Element.prototype, "#math": Element.prototype, "#svg": SVGElement.prototype, "svg:svg": SVGSVGElement.prototype, ...shapes, "#text": Text.prototype, "#comment": Comment.prototype, "#pi": ProcessingInstruction.prototype, "#fragment": DocumentFragment.prototype, "#doctype": DocumentType.prototype });
