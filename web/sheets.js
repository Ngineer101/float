// Styles and stylesheets

/** Every property: its longhands when it is a shorthand, and what it is really called. */
const longsOf = new Map(), realName = new Map(), shortsOf = new Map();
for (const [name, real, longs] of $.table()) {
  realName.set(name, real);
  if (longs) { const l = longs.split(" "); longsOf.set(name, l); if (name === real) for (const p of l) { const s = shortsOf.get(p); if (s) s.push(name); else shortsOf.set(p, [name]); } }
}
for (const l of shortsOf.values()) l.sort((a, b) => longsOf.get(b).length - longsOf.get(a).length || (a < b ? -1 : 1));
const plainNames = [...realName].filter(([k, r]) => k === r && !longsOf.has(k)).map(([k]) => k).sort((a, b) => (a[0] === "-") - (b[0] === "-") || (a < b ? -1 : 1));
const known = { has: (k) => realName.has(k) };
const nameOf = (k) => { k = str(k); if (k.startsWith("--")) return k; k = lower(k); return realName.get(k) ?? k; };
const pending = (v) => v.charCodeAt(0) === 0;

/** Turns name, value and importance in a row into a block. What was important stays so. */
const blockFrom = (l) => {
  const out = new Map();
  for (let i = 0; i < l.length; i += 3) { const k = l[i], old = out.get(k), hard = l[i + 2] === "!"; if (old) { if (old[1] && !hard) continue; out.delete(k); } out.set(k, [l[i + 1], hard]); }
  return out;
};
/** What a shorthand is, going by its longhands, or `""` when it can't say all of that. */
const gathered = (b, k, longs) => {
  const vals = [];
  let hard;
  for (const p of longs) { const v = b.get(p); if (!v || hard !== undefined && v[1] !== hard) return ""; hard = v[1]; vals.push(v[0]); }
  if (vals.some(pending)) { const [, from, text] = vals[0].split("\0"); return from === k && vals.every((v) => v === vals[0]) ? text : ""; }
  if (k === "all") return vals.every((v) => v === vals[0]) && /^(inherit|initial|unset|revert|revert-layer|revert-rule)$/.test(vals[0]) ? vals[0] : "";
  return $.gather(k, vals);
};
const written = (b) => {
  const out = [], done = new Set(), refused = new Set();
  const say = (k, v, hard) => out.push(`${k.startsWith("--") ? CSS.escape(k) : k}:${v ? " " : ""}${v}${hard ? " !important" : ""};`);
  for (const [k, [v, hard]] of b) {
    if (done.has(k)) continue;
    let made = false;
    for (const s of shortsOf.get(k) ?? []) {
      if (refused.has(s)) continue;
      const longs = longsOf.get(s), text = longs.length > b.size || longs.some((p) => done.has(p)) ? "" : gathered(b, s, longs);
      if (text === "") { refused.add(s); continue; }
      say(s, text, hard); for (const p of longs) done.add(p); made = true; break;
    }
    if (!made && !pending(v)) say(k, v, hard);
  }
  return out.join(" ");
};

class CSSStyleDeclaration {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return of(this).fixed ? shownNames(this).length : blockOf(this).size; }
  item(i) { need(arguments, 1, "item"); return (of(this).fixed ? shownNames(this) : [...blockOf(this).keys()])[i >>> 0] ?? ""; }
  get cssText() { return of(this).fixed ? "" : written(blockOf(this)); }
  set cssText(v) { settled(this); setBlock(this, allowed(this, $.block(str(v)))); }
  getPropertyValue(k) {
    need(arguments, 1, "getPropertyValue"); k = nameOf(k);
    const s = of(this);
    if (s.fixed) return s.gone || !hasStyle(s.e) ? "" : s.part ? $.call($.pseudo, s.e, k, s.part) : $.call($.style, s.e, k);
    const b = blockOf(this), v = b.get(k);
    if (v) return pending(v[0]) ? "" : v[0];
    const longs = longsOf.get(k);
    return longs ? gathered(b, k, longs) : "";
  }
  getPropertyPriority(k) { need(arguments, 1, "getPropertyPriority"); k = nameOf(k); if (of(this).fixed) return ""; const b = blockOf(this), longs = longsOf.get(k); return b.get(k)?.[1] || longs && longs.every((p) => b.get(p)?.[1]) ? "important" : ""; }
  setProperty(k, v, priority = "") {
    need(arguments, 2, "setProperty"); k = nameOf(k); settled(this);
    v = v === null ? "" : str(v); priority = priority === null ? "" : str(priority);
    if (!k.startsWith("--") && !realName.has(k) && !of(this).told && !of(this).also?.has(k)) return;
    if (v.trim() === "" && !(k.startsWith("--") && v !== "")) { this.removeProperty(k); return; }
    if (priority !== "" && lower(priority) !== "important") return;
    const s = of(this);
    if (s.hardly && priority !== "") return;
    if (s.told || s.also?.has(k)) { if (s.told && !s.told.has(k)) return; const t = $.told(k, v); if (t === null) return; const m = new Map(blockOf(this)); m.set(k, [t, false]); setBlock(this, m); return; }
    const l = $.one(k, v), hard = priority !== "";
    if (l.length === 0) return;
    if (s.may) for (let i = 0; i < l.length; i += 3) if (!s.may(l[i])) return;
    const old = blockOf(this), b = new Map(old);
    let any = false;
    for (let i = 0; i < l.length; i += 3) {
      const was = b.get(l[i]);
      const later = was && twins(b, l[i]);
      if (was && was[0] === l[i + 1] && was[1] === hard && !later) continue;
      any = true;
      // What a property and its flow-relative twin say has to stay in the order it was said in.
      if (later) b.delete(l[i]);
      b.set(l[i], [l[i + 1], hard]);
    }
    if (any) setBlock(this, b);
  }
  removeProperty(k) {
    need(arguments, 1, "removeProperty"); k = nameOf(k); settled(this);
    const old = this.getPropertyValue(k), b = new Map(blockOf(this));
    let any = b.delete(k);
    for (const p of longsOf.get(k) ?? []) if (b.delete(p)) any = true;
    if (any) setBlock(this, b);
    return old;
  }
  get parentRule() { return of(this).rule ?? null; }
}
$.hide(CSSStyleDeclaration.prototype, Symbol.iterator, Array.prototype.values, 5);
const settled = (d) => { if (of(d).fixed) oops("NoModificationAllowedError", "These styles are computed, and can't be changed."); };
const shownNames = (d) => { const s = of(d); if (s.gone || !hasStyle(s.e)) return []; const c = $.call($.varNames, s.e); return c.length ? [...plainNames, ...c.sort()] : plainNames; };
/** Only what is in a page, and has its place there, has a style. */
const hasStyle = (e) => {
  if (!e.isConnected) return false;
  for (let x = e; x; ) { const p = x.parentNode; if (p && own.get(p)?.shadow && !$.call($.slotOf, x)) return false; x = p?.nodeType === 11 ? of(p).host : p; }
  return true;
};
const flowed = /inline|block|-start|-end/, sided = /-?(top|right|bottom|left|width|height|inline|block)(-start|-end)?|start-start|start-end|end-start|end-end/g;
/** Whether a later declaration is about the same thing in the other way of naming sides. */
const twins = (b, k) => {
  if (!/top|right|bottom|left|width|height|inline|block|start|end/.test(k)) return false;
  const kind = k.replace(sided, "#"), way = flowed.test(k);
  let after = false;
  for (const p of b.keys()) { if (p === k) after = true; else if (after && flowed.test(p) !== way && p.replace(sided, "#") === kind) return true; }
  return false;
};
class CSSStyleProperties extends CSSStyleDeclaration {
  get cssFloat() { return this.getPropertyValue("float"); }
  set cssFloat(v) { this.setProperty("float", v); }
}
class CSSPageDescriptors extends CSSStyleDeclaration { }
class CSSFontFaceDescriptors extends CSSStyleDeclaration { }
class CSSPositionTryDescriptors extends CSSStyleDeclaration { }
const nameStyles = (proto, names) => {
  for (const k of names) {
    const d = { get() { return this.getPropertyValue(k); }, set(v) { this.setProperty(k, v); }, enumerable: true, configurable: true };
    Object.defineProperty(proto, camel(k), d);
    if (k.startsWith("-webkit-")) Object.defineProperty(proto, camel(k.slice(1)), d);
    if (k.includes("-")) Object.defineProperty(proto, k, d);
  }
};
nameStyles(CSSStyleProperties.prototype, realName.keys());
nameStyles(CSSPositionTryDescriptors.prototype, realName.keys());
const faceNames = "font-family src font-style font-weight font-stretch font-width unicode-range font-feature-settings font-variation-settings font-named-instance font-display font-language-override ascent-override descent-override line-gap-override size-adjust".split(" ");
nameStyles(CSSFontFaceDescriptors.prototype, faceNames);
nameStyles(CSSPageDescriptors.prototype, ["margin", "margin-top", "margin-right", "margin-bottom", "margin-left", "size", "page-orientation", "marks", "bleed"]);

const allowed = (d, l) => { const s = of(d); if (s.told) return new Map(); const m = blockFrom(l); if (s.may) for (const [k, v] of [...m]) if (!s.may(k) || s.hardly && v[1]) m.delete(k); return m; };
const blockOf = (d) => {
  const s = of(d);
  if (s.fixed) return new Map();
  if (s.rule) return s.map;
  const text = ruled && !$.guard("dress", s.e) ? "" : $.call($.aGet, s.e, "style") ?? "";
  if (s.from !== text || !s.map) { s.from = text; s.map = blockFrom($.block(text)); }
  return s.map;
};
const setBlock = (d, map) => {
  const s = of(d);
  if (s.rule) { s.map = map; changed(s.rule); return; }
  const text = written(map);
  s.map = map; s.from = text;
  if (ruled) $.guard("wrote", s.e, text);
  putAttr(s.e, "style", text);
};
const styleTraps = {
  get(o, k) { const i = indexOf(k); return i >= 0 ? o.item(i) || undefined : Reflect.get(o, k, o); },
  set(o, k, v) { return Reflect.set(o, k, v, o); },
  has(o, k) { const i = indexOf(k); return i >= 0 ? i < o.length : k in o; },
  ownKeys(o) { const n = o.length, l = []; for (let i = 0; i < n; i++) l.push(String(i)); return [...l, ...Reflect.ownKeys(o)]; },
  getOwnPropertyDescriptor(o, k) { const i = indexOf(k); if (i < 0) return Reflect.getOwnPropertyDescriptor(o, k); const v = o.item(i); return v ? { value: v, writable: false, enumerable: true, configurable: true } : undefined; },
};
const styleFor = (init, C = CSSStyleProperties) => { const d = new C(own); Object.assign(of(d), init); const p = new Proxy(d, styleTraps); own.set(p, of(d)); return p; };
const inlineStyle = { get style() { return of(this).style ??= styleFor({ e: this }); }, set style(v) { this.style.cssText = v; } };

// Media lists

const illegal = () => { throw new TypeError("Illegal constructor"); };
class MediaList {
  constructor() { illegal(); }
  get mediaText() { return mediaOf(this).join(", "); }
  set mediaText(v) { setMedia(this, $.queries(v === null ? "" : str(v))); }
  get length() { return mediaOf(this).length; }
  item(i) { need(arguments, 1, "item"); return mediaOf(this)[i >>> 0] ?? null; }
  appendMedium(m) { need(arguments, 1, "appendMedium"); const l = $.queries(str(m)); if (l.length !== 1) return; const old = mediaOf(this); if (!old.includes(l[0])) setMedia(this, [...old, l[0]]); }
  deleteMedium(m) { need(arguments, 1, "deleteMedium"); const l = $.queries(str(m)); if (l.length !== 1) return; const old = mediaOf(this), out = old.filter((x) => x !== l[0]); if (out.length === old.length) oops("NotFoundError", "The list has no such medium."); setMedia(this, out); }
  toString() { return this.mediaText; }
}
$.hide(MediaList.prototype, Symbol.iterator, Array.prototype.values, 5);
const mediaOf = (m) => { const s = of(m); if (s.e) { const t = $.call($.aGet, s.e, "media") ?? ""; if (s.from !== t) { s.from = t; s.list = $.queries(t); } } return s.list; };
const setMedia = (m, l) => { const s = of(m); s.list = l; if (s.e) { s.from = l.join(", "); putAttr(s.e, "media", s.from); } else s.changed?.(); };
const mediaFor = (init) => { const m = Object.create(MediaList.prototype), s = Object.assign(of(m), init); s.list ??= []; const p = new Proxy(m, { get(o, k) { const i = indexOf(k); return i >= 0 ? mediaOf(o)[i] : Reflect.get(o, k, o); }, has(o, k) { const i = indexOf(k); return i >= 0 ? i < mediaOf(o).length : k in o; }, set(o, k, v) { return Reflect.set(o, k, v, o); } }); own.set(p, s); return p; };

// Rules

class CSSRuleList { constructor() { illegal(); } get length() { return itemsOf(this).length; } item(i) { need(arguments, 1, "item"); return itemsOf(this)[i >>> 0] ?? null; } }
$.hide(CSSRuleList.prototype, Symbol.iterator, Array.prototype.values, 5);
const always = (l) => { of(l).always = true; return l; };
const readable_ = (r) => r[0] !== "?";
/** The rules of a sheet or a rule that groups others, made into objects when somebody looks. */
const kidsOf = (o) => { const s = of(o); return s.kids ??= (s.raw ?? []).filter(readable_).map((r) => ruleFrom(r, s.sheet ?? null, s.isSheet ? null : s.self ?? o)); };
const listOf = (o) => of(o).view ??= always(live(CSSRuleList.prototype, () => kidsOf(o), false));
class CSSRule {
  constructor() { illegal(); }
  get cssText() { return textOf(this); }
  set cssText(v) { }
  get parentRule() { return of(this).up ?? null; }
  get parentStyleSheet() { return of(this).sheet ?? null; }
  get type() { return ({ style: 1, import: 3, media: 4, "font-face": 5, page: 6, keyframes: 7, key: 8, margin: 9, namespace: 10, "counter-style": 11, supports: 12, "font-feature-values": 14 })[of(this).kind] ?? 0; }
}
const spot = (i, l) => { i >>>= 0; if (i > l.length) oops("IndexSizeError", "The index is past the end."); return i; };
/** The one rule that a text is. */
const oneRule = (text, around) => { const l = $.outline(str(text), around); if (l.length !== 1 || !readable_(l[0])) oops("SyntaxError", "The text is not one rule."); return l[0]; };
const aroundOf = (o) => { for (let x = o; x; x = of(x).up) { const k = of(x).kind; if (k === "style") return "&"; if (k === "scope") return "^"; } return "@"; };
const putRule = (o, text, i) => {
  const l = kidsOf(o), around = aroundOf(o), r = $.outline(str(text), around);
  i = spot(i, l);
  if (r.length !== 1 || !readable_(r[0]) || r[0][0] === "import" || r[0][0] === "namespace") { if (/^\s*@(import|namespace)\b/i.test(text)) oops("HierarchyRequestError", "Such a rule can't be in here."); oops("SyntaxError", "The text is not one rule."); }
  l.splice(i, 0, ruleFrom(r[0], of(o).sheet, o)); changed(o); return i;
};
const loosen = (r) => { const s = of(r); s.up = null; s.sheet = null; for (const k of s.kids ?? []) if (of(k).up) unsheet(k); };
const unsheet = (r) => { const s = of(r); s.sheet = null; for (const k of s.kids ?? []) unsheet(k); };
const dropRule = (o, i) => { const l = kidsOf(o); i >>>= 0; if (i >= l.length) oops("IndexSizeError", "The index is past the end."); loosen(l.splice(i, 1)[0]); changed(o); };
const spacesOf = (sheet) => sheet ? kidsOf(sheet).filter((r) => of(r).kind === "namespace").reverse().flatMap((r) => [r.prefix, r.namespaceURI]) : [];
class CSSGroupingRule extends CSSRule {
  get cssRules() { return listOf(this); }
  insertRule(text, i = 0) { need(arguments, 1, "insertRule"); return putRule(this, text, i); }
  deleteRule(i) { need(arguments, 1, "deleteRule"); dropRule(this, i); }
}
/** The properties that count in some kinds of rules. */
const mayIn = {
  "position-try": (k) => /^(top|right|bottom|left|inset(-.*)?|margin(-.*)?|(min-|max-)?(width|height|inline-size|block-size)|(align|justify|place)-self|position-anchor|position-area)$/.test(k),
  key: (k) => !/^(-webkit-)?animation(-(?!timing-function|composition).*)?$/.test(k),
  page: (k) => /^(--.*|size|page-orientation|marks|bleed|margin(-.*)?|padding(-.*)?|border(-.*)?|background(-.*)?|color|font(-.*)?|line-height|letter-spacing|word-spacing|text-.*|white-space|width|height|(min|max)-(width|height)|outline(-.*)?|counter-.*|quotes|direction|visibility|vertical-align|z-index)$/.test(k),
};
mayIn.margin = (k) => mayIn.page(k) || /^(content|overflow|unicode-bidi)$/.test(k);
const ownMap = (s) => { const m = blockFrom(s.decls), may = mayIn[s.kind]; if (may) for (const [k, v] of [...m]) if (!may(k) || s.kind === "position-try" && v[1]) m.delete(k); return m; };
const ruleStyle = (C) => ({ get style() { const s = of(this); return s.style ??= styleFor({ rule: this, map: ownMap(s), may: mayIn[s.kind], hardly: s.kind === "key" || s.kind === "position-try", told: s.kind === "font-face" ? new Set(faceNames) : undefined, also: s.kind === "page" ? new Set(["size", "page-orientation"]) : undefined }, C); }, set style(v) { this.style.cssText = v; } });
const withStyle = (c, C = CSSStyleProperties) => mix(c, ruleStyle(C));
class CSSStyleRule extends CSSGroupingRule {
  get selectorText() { return of(this).parts[0]; }
  set selectorText(v) { const t = $.selector(str(v), of(this).up ? aroundOf(of(this).up) : "", spacesOf(of(this).sheet)); if (t === null) return; of(this).parts[0] = t; changed(this); }
}
withStyle(CSSStyleRule);
class CSSNestedDeclarations extends CSSRule { }
withStyle(CSSNestedDeclarations);
class CSSConditionRule extends CSSGroupingRule { get conditionText() { return of(this).parts[0]; } }
class CSSMediaRule extends CSSConditionRule {
  get media() { const s = of(this); return s.media ??= mediaFor({ list: $.queries(s.parts[0]), changed: () => { s.parts[0] = of(s.media).list.join(", "); changed(this); } }); }
  set media(v) { this.media.mediaText = v; }
  get matches() { return !!of(this).sheet && $.media(of(this).parts[0]); }
}
class CSSSupportsRule extends CSSConditionRule { get matches() { return of(this).parts[1] === "1"; } }
class CSSContainerRule extends CSSConditionRule {
  get containerName() { const p = of(this).parts; return p.length === 3 ? p[1] : ""; }
  get containerQuery() { const p = of(this).parts; return p.length === 3 ? p[2] : ""; }
  get conditions() { const s = of(this); if (!s.conditions) { const l = []; for (let i = 1; i < s.parts.length; i += 2) l.push(Object.freeze({ name: s.parts[i], query: s.parts[i + 1] })); s.conditions = Object.freeze(l); } return s.conditions; }
}
class CSSLayerBlockRule extends CSSGroupingRule { get name() { return of(this).parts[0]; } }
class CSSLayerStatementRule extends CSSRule { get nameList() { const s = of(this); return s.names ??= Object.freeze([...s.parts]); } }
const orNull = (v) => v === "\0" ? null : v;
class CSSScopeRule extends CSSGroupingRule { get start() { return orNull(of(this).parts[0]); } get end() { return orNull(of(this).parts[1]); } }
class CSSStartingStyleRule extends CSSGroupingRule { }
class CSSImportRule extends CSSRule {
  get href() { return of(this).parts[0]; }
  get media() { const s = of(this); return s.media ??= mediaFor({ list: $.queries(s.parts[1]), changed: () => { s.parts[1] = of(s.media).list.join(", "); changed(this); } }); }
  set media(v) { this.media.mediaText = v; }
  get styleSheet() {
    const s = of(this);
    if (s.inner) return s.inner;
    let base = document.baseURI; for (let x = s.sheet; x; x = of(x).above) { if (of(x).href) { base = of(x).href; break; } }
    let url; try { url = new URL(s.parts[0], base).href; } catch { return null; }
    const text = $.sheetText(url);
    if (text === null) return null;
    s.inner = Object.create(CSSStyleSheet.prototype);
    Object.assign(of(s.inner), { isSheet: true, sheet: s.inner, href: url, above: s.sheet, ownerRule: this, raw: $.outline(text, "") });
    return s.inner;
  }
  get layerName() { return orNull(of(this).parts[2]); }
  get supportsText() { return orNull(of(this).parts[3]); }
}
class CSSNamespaceRule extends CSSRule { get namespaceURI() { return of(this).parts[0]; } get prefix() { return of(this).parts[1]; } }
class CSSFontFaceRule extends CSSRule { }
withStyle(CSSFontFaceRule, CSSFontFaceDescriptors);
class CSSPageRule extends CSSGroupingRule { get selectorText() { return of(this).parts[0]; } set selectorText(v) { const t = $.pageText(str(v)); if (t !== null) { of(this).parts[0] = t; changed(this); } } }
withStyle(CSSPageRule, CSSPageDescriptors);
class CSSMarginRule extends CSSRule { get name() { return of(this).parts[0]; } }
withStyle(CSSMarginRule);
class CSSKeyframeRule extends CSSRule { get keyText() { return of(this).parts[0]; } set keyText(v) { const t = $.keyText(str(v)); if (t === null) oops("SyntaxError", "These are not steps of an animation."); of(this).parts[0] = t; changed(this); } }
withStyle(CSSKeyframeRule);
class CSSKeyframesRule extends CSSRule {
  get name() { return of(this).parts[0]; }
  set name(v) { v = str(v); const p = of(this).parts; p[0] = v; p[1] = v === "" || /^(none|default|initial|inherit|unset|revert|revert-layer|revert-rule)$/i.test(v) ? JSON.stringify(v) : CSS.escape(v); changed(this); }
  get cssRules() { return listOf(this); }
  get length() { return kidsOf(this).length; }
  appendRule(text) { need(arguments, 1, "appendRule"); const l = $.outline(str(text), "%"); if (l.length !== 1 || !readable_(l[0])) return; kidsOf(this).push(ruleFrom(l[0], of(this).sheet, this)); changed(this); }
  deleteRule(key) { need(arguments, 1, "deleteRule"); const l = kidsOf(this), i = l.lastIndexOf(this.findRule(key)); if (i >= 0) { loosen(l.splice(i, 1)[0]); changed(this); } }
  findRule(key) { need(arguments, 1, "findRule"); const t = $.keyText(str(key)); return t === null ? null : kidsOf(this).findLast((r) => r.keyText === t) ?? null; }
}
$.hide(CSSKeyframesRule.prototype, Symbol.iterator, Array.prototype.values, 5);
class CSSPropertyRule extends CSSRule { get name() { return of(this).parts[0]; } get syntax() { return of(this).parts[1]; } get inherits() { return of(this).parts[2] === "true"; } get initialValue() { return orNull(of(this).parts[3]); } }
const describes = (c, list) => { for (const k of list) Object.defineProperty(c.prototype, camel(k), { get() { return blockFrom(of(this).decls).get(k)?.[0] ?? ""; }, set(v) { const s = of(this), t = $.told(k, str(v)); if (t === null) return; const b = blockFrom(s.decls); b.set(k, [t, false]); s.decls = [...b].flatMap(([n, x]) => [n, x[0], ""]); changed(this); }, enumerable: true, configurable: true }); };
class CSSCounterStyleRule extends CSSRule { get name() { return of(this).parts[0]; } set name(v) { v = str(v); if (/^(none|decimal|disc|square|circle|disclosure-open|disclosure-closed)$/i.test(v) || !v) return; of(this).parts[0] = CSS.escape(v); changed(this); } }
describes(CSSCounterStyleRule, ["system", "symbols", "additive-symbols", "negative", "prefix", "suffix", "range", "pad", "speak-as", "fallback"]);
class CSSFontPaletteValuesRule extends CSSRule { get name() { return of(this).parts[0]; } }
for (const k of ["font-family", "base-palette", "override-colors"]) Object.defineProperty(CSSFontPaletteValuesRule.prototype, camel(k), { get() { return blockFrom(of(this).decls).get(k)?.[0] ?? ""; }, enumerable: true, configurable: true });
class CSSViewTransitionRule extends CSSRule { get navigation() { return blockFrom(of(this).decls).get("navigation")?.[0] ?? ""; } get types() { const v = blockFrom(of(this).decls).get("types")?.[0] ?? "none"; return Object.freeze(v === "none" ? [] : v.split(" ")); } }
class CSSPositionTryRule extends CSSRule { get name() { return of(this).parts[0]; } }
withStyle(CSSPositionTryRule, CSSPositionTryDescriptors);
class CSSFontFeatureValuesMap extends Map { set(k, v) { return super.set(str(k), typeof v === "number" ? [v] : [...v]); } }
class CSSFontFeatureValuesRule extends CSSRule { get fontFamily() { return of(this).parts[0]; } set fontFamily(v) { of(this).parts[0] = str(v); changed(this); } }
for (const k of ["annotation", "ornaments", "stylistic", "swash", "character-variant", "styleset"]) Object.defineProperty(CSSFontFeatureValuesRule.prototype, camel(k), { get() { const s = of(this), m = s.maps ??= {}; if (!m[k]) { m[k] = new CSSFontFeatureValuesMap(); for (const r of s.raw) if (r[1][0] === k) for (let i = 0; i < r[2].length; i += 3) m[k].set(r[2][i], r[2][i + 1].split(" ").map(Number)); } return m[k]; }, enumerable: true, configurable: true });

const ruleKinds = { style: CSSStyleRule, nested: CSSNestedDeclarations, media: CSSMediaRule, supports: CSSSupportsRule, container: CSSContainerRule, layer: CSSLayerBlockRule, layers: CSSLayerStatementRule, scope: CSSScopeRule, "starting-style": CSSStartingStyleRule, import: CSSImportRule, namespace: CSSNamespaceRule, "font-face": CSSFontFaceRule, page: CSSPageRule, margin: CSSMarginRule, key: CSSKeyframeRule, keyframes: CSSKeyframesRule, property: CSSPropertyRule, "counter-style": CSSCounterStyleRule, "font-palette-values": CSSFontPaletteValuesRule, "font-feature-values": CSSFontFeatureValuesRule, "view-transition": CSSViewTransitionRule, "position-try": CSSPositionTryRule };
const ruleFrom = ([kind, parts, decls, raw], sheet, up) => {
  let r = Object.create(ruleKinds[kind].prototype);
  const s = Object.assign(of(r), { kind, parts, decls, raw, sheet, up });
  if (kind === "keyframes") { r = new Proxy(r, { get(o, k) { const i = indexOf(k); return i >= 0 ? kidsOf(r)[i] : Reflect.get(o, k, o); }, set(o, k, v) { return Reflect.set(o, k, v, o); } }); own.set(r, s); s.self = r; }
  return r;
};
const kidTexts = (r) => kidsOf(r).map((k) => { const t = textOf(k); return t && "\n  " + t; }).join("");
const declsText = (s) => written(s.style ? of(s.style).map : ownMap(s));
const toldText = (s) => { const out = []; for (const [k, [v]] of s.style ? of(s.style).map : ownMap(s)) out.push(`${k}: ${v};`); return out.join(" "); };
const textOf = (r) => {
  const s = of(r), p = s.parts, group = (head) => `${head} {${kidTexts(r)}\n}`;
  switch (s.kind) {
    case "style": case "page": {
      const d = declsText(s), k = kidTexts(r), head = s.kind === "page" ? `@page${p[0] ? " " + p[0] : ""}` : p[0];
      return k ? `${head} {${d ? "\n  " + d : ""}${k}\n}` : `${head} { ${d}${d ? " " : ""}}`;
    }
    case "nested": return declsText(s);
    case "margin": case "key": case "position-try": { const d = declsText(s); return `${s.kind === "key" ? "" : s.kind === "margin" ? "@" : "@position-try "}${p[0]} { ${d}${d ? " " : ""}}`; }
    case "media": return group(`@media ${p[0]}`);
    case "supports": return group(`@supports ${p[0]}`);
    case "container": return group(`@container ${p[0]}`);
    case "layer": return group(p[0] ? `@layer ${p[0]}` : "@layer");
    case "layers": return `@layer ${p.join(", ")};`;
    case "starting-style": return group("@starting-style");
    case "scope": return group(`@scope${p[0] === "\0" ? "" : ` (${p[0]})`}${p[1] === "\0" ? "" : ` to (${p[1]})`}`);
    case "import": return `@import url(${JSON.stringify(p[0])})${p[2] === "\0" ? "" : p[2] ? ` layer(${p[2]})` : " layer"}${p[3] === "\0" ? "" : ` supports(${p[3]})`}${p[1] ? " " + p[1] : ""};`;
    case "namespace": return `@namespace ${p[1] ? CSS.escape(p[1]) + " " : ""}url(${JSON.stringify(p[0])});`;
    case "keyframes": return `@keyframes ${p[1]} {${kidTexts(r)}\n}`;
    case "font-face": case "view-transition": { const d = toldText(s); return `@${s.kind} { ${d}${d ? " " : ""}}`; }
    case "counter-style": case "font-palette-values": { const d = toldText(s); return `@${s.kind} ${p[0]} { ${d}${d ? " " : ""}}`; }
    case "property": return `@property ${p[0]} { syntax: ${JSON.stringify(p[1])}; inherits: ${p[2]};${p[3] === "\0" ? "" : ` initial-value: ${p[3]};`} }`;
    case "font-feature-values": return `@font-feature-values ${p[0]} { ${s.raw.map((x) => { let d = ""; for (let i = 0; i < x[2].length; i += 3) d += ` ${x[2][i]}: ${x[2][i + 1]};`; return `@${x[1][0]} {${d} } `; }).join("")}}`;
  }
  return "";
};

// Sheets

class StyleSheet {
  constructor() { if (!new.target || new.target === StyleSheet) illegal(); }
  get type() { return "text/css"; }
  get href() { return of(this).href ?? null; }
  get ownerNode() { const s = of(this); return s.e && sheetOf(s.e) === this ? s.e : null; }
  get parentStyleSheet() { return of(this).above ?? null; }
  get title() { const s = of(this); return s.e && !isRoot(s.e.getRootNode?.() ?? null) ? s.e.getAttribute("title") || null : s.e?.getAttribute("title") || null; }
  get media() { const s = of(this); return s.ownerRule ? s.ownerRule.media : s.media ??= mediaFor(s.e ? { e: s.e } : { list: [], changed: () => hand(this) }); }
  set media(v) { this.media.mediaText = v; }
  get disabled() { return !!of(this).off; }
  set disabled(v) { const s = of(this); v = !!v; if (!!s.off === v) return; s.off = v; hand(this); }
}
let sheetCount = 0;
class CSSStyleSheet extends StyleSheet {
  constructor(init = undefined) {
    super(); init = dict(init ?? {});
    const s = Object.assign(of(this), { isSheet: true, sheet: this, made: true, key: ++sheetCount, kids: [], off: !!init.disabled });
    if (init.baseURL !== undefined) try { s.base = new URL(str(init.baseURL), document.baseURI).href; } catch { oops("NotAllowedError", "The address is not one."); }
    const m = init.media; s.media = mediaFor({ list: $.queries(m === undefined || m === null ? "" : isObj(m) ? m.mediaText : str(m)), changed: () => hand(this) });
  }
  get cssRules() { readable(this); fresh(this); return listOf(this); }
  get rules() { return this.cssRules; }
  get ownerRule() { return of(this).ownerRule ?? null; }
  insertRule(text, i = 0) {
    need(arguments, 1, "insertRule"); readable(this); fresh(this); const s = of(this); locked(s);
    const r = oneRule(text, ""), l = kidsOf(this), kind = r[0];
    if (kind === "nested") oops("SyntaxError", "The text is not a rule.");
    if (kind === "import" && s.made) oops("SyntaxError", "Sheets made by scripts can't import others.");
    i = spot(i, l);
    // Imports come before namespaces, and those before all the rest.
    const rank = (k) => k === "import" ? 1 : k === "namespace" ? 2 : k === "layers" ? 0 : 3, mine = rank(kind);
    const kinds = l.map((x) => rank(of(x).kind));
    if (mine === 2 && kinds.includes(3)) oops("InvalidStateError", "Namespaces have to come first.");
    if (mine && (kinds.slice(0, i).some((k) => k > mine) || kinds.slice(i).some((k) => k && k < mine))) oops("HierarchyRequestError", "The rule can't stand there.");
    if (mine === 0 && kinds.slice(i).includes(1) && kinds.slice(0, i).includes(1)) oops("HierarchyRequestError", "The rule can't stand there.");
    const made = ruleFrom(r, this, null);
    l.splice(i, 0, made); s.edited = true;
    if (s.given) $.sheetPut(keyOf(this), i, textOf(made)); else hand(this);
    return i;
  }
  deleteRule(i) {
    need(arguments, 1, "deleteRule"); readable(this); fresh(this); const s = of(this), l = kidsOf(this); locked(s); i >>>= 0;
    if (i >= l.length) oops("IndexSizeError", "The index is past the end.");
    if (of(l[i]).kind === "namespace" && l.some((r) => !/^(import|namespace|layers)$/.test(of(r).kind))) oops("InvalidStateError", "Others may need this namespace.");
    loosen(l.splice(i, 1)[0]); s.edited = true;
    if (s.given) $.sheetDrop(keyOf(this), i); else hand(this);
  }
  addRule(q = "undefined", body = "undefined", i = undefined) { this.insertRule(`${q}{${body}}`, i ?? this.cssRules.length); return -1; }
  removeRule(i = 0) { this.deleteRule(i); }
  replaceSync(text) { need(arguments, 1, "replaceSync"); const s = of(this); if (!s.made) oops("NotAllowedError", "Only sheets made by scripts can be replaced."); locked(s); replaceAll_(this, str(text)); }
  replace(text) {
    try { need(arguments, 1, "replace"); const s = of(this); if (!s.made) oops("NotAllowedError", "Only sheets made by scripts can be replaced."); locked(s); text = str(text); s.busy = true; } catch (e) { return Promise.reject(e); }
    return Promise.resolve().then(() => { of(this).busy = false; replaceAll_(this, text); return this; });
  }
}
const locked = (s) => { if (s.busy) oops("NotAllowedError", "The sheet is being replaced."); };
const replaceAll_ = (sheet, text) => { const s = of(sheet); for (const r of s.kids ?? []) loosen(r); s.raw = $.outline(text, "").filter((r) => readable_(r) && r[0] !== "import"); s.kids = null; hand(sheet); };
const keyOf = (sheet) => of(sheet).e ?? of(sheet).key;
const readable = (sheet) => { const s = of(sheet); if (s.shut === undefined) s.shut = !!s.href && !!s.e && $.sheetText(s.href) !== null && ruledOut(s); if (s.shut) oops("SecurityError", "The stylesheet can't be read."); };
const ruledOut = (s) => { try { const from = $.sheetOrigin(s.href); return from !== null && from !== location.origin && !s.e.hasAttribute("crossorigin") && !/^(data|blob):/.test(s.href); } catch { return false; } };
/** Reads the text of an element's sheet when it is first needed. */
const fresh = (sheet) => { const s = of(sheet); if (!s.kids && !s.raw) { const text = s.e ? s.e.localName === "link" ? $.sheetText(s.href) ?? "" : s.source : ""; s.raw = $.outline(text, ""); } };
/** Gives the engine what has become of a whole sheet. */
const hand = (sheet) => {
  const s = of(sheet);
  if (s.ownerRule) return;
  if (s.e && of(s.e).sheet !== sheet) return;
  fresh(sheet); s.given = true;
  $.sheetSet(keyOf(sheet), kidsOf(sheet).map(textOf), !!s.off, s.e ? "" : of(s.media).list.join(", "), s.base ?? "");
};
/** Notes that a rule has changed, and all those around it with it. */
const changed = (r) => {
  let top = r; while (of(top).up) top = of(top).up;
  const sheet = of(top).sheet; if (!sheet) return;
  const s = of(sheet), i = kidsOf(sheet).indexOf(top); s.edited = true;
  if (!s.given || i < 0) hand(sheet); else if (!s.ownerRule) { const k = keyOf(sheet); $.sheetDrop(k, i); $.sheetPut(k, i, textOf(top)); }
};
const ownText = (e) => { let t = ""; for (let c = e.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 || c.nodeType === 4) t += c.data; return t; };
const sheetOf = (e) => {
  if (!e.isConnected || e.localName === "link" && !/(^|\s)stylesheet(\s|$)/i.test(e.rel) || ruled && (e.localName === "link" ? of(e).refused : !$.guard("style", e))) return null;
  const link = e.localName === "link", type = e.getAttribute("type");
  if (!link && type && lower(type) !== "text/css") return null;
  if (link && (e.hasAttribute("disabled") || $.sheetText(e.href) === null)) return null;
  const s = of(e), source = link ? e.href : ownText(e);
  // Other text makes another sheet.
  if (!s.sheet || of(s.sheet).source !== source) {
    if (s.sheet) for (const r of of(s.sheet).kids ?? []) loosen(r);
    const sheet = s.sheet = Object.create(CSSStyleSheet.prototype);
    Object.assign(of(sheet), { isSheet: true, sheet, e, source, href: link ? e.href : null });
  }
  return s.sheet;
};
class StyleSheetList { constructor() { illegal(); } get length() { return itemsOf(this).length; } item(i) { need(arguments, 1, "item"); return itemsOf(this)[i >>> 0] ?? null; } }
$.hide(StyleSheetList.prototype, Symbol.iterator, Array.prototype.values, 5);
const sheetList = (root) => live(StyleSheetList.prototype, () => $.call($.queryAll, root, "style, link").map(sheetOf).filter((x) => x), false);

/** The sheets a tree has adopted, a list that acts at once on whatever is done to it. */
const adoptedBy = (root) => {
  const s = of(root);
  if (s.adopted) return s.adopted;
  const tell = () => $.adopt(s.adoptedRaw.map((x) => of(x).key), root === document ? undefined : root);
  const check = (v) => { if (!isObj(v) || !own.has(v) || !of(v).isSheet) throw new TypeError("Only stylesheets can be adopted."); if (!of(v).made) oops("NotAllowedError", "Only sheets made by scripts can be adopted."); if (docOf(root) !== document) oops("NotAllowedError", "The sheet belongs to another document."); if (!of(v).given) hand(v); return v; };
  s.adoptedRaw = [];
  s.adopted = new Proxy(s.adoptedRaw, {
    set(o, k, v) { if (indexOf(k) >= 0) check(v); const ok = Reflect.set(o, k, v); tell(); return ok; },
    defineProperty(o, k, d) { if (indexOf(k) >= 0 && "value" in d) check(d.value); const ok = Reflect.defineProperty(o, k, d); tell(); return ok; },
    deleteProperty(o, k) { const ok = Reflect.deleteProperty(o, k); tell(); return ok; },
  });
  s.adoptSome = (l) => { l = [...l]; l.forEach(check); s.adoptedRaw.length = 0; s.adoptedRaw.push(...l); tell(); };
  return s.adopted;
};
const adoptSheets = (root, l) => { if (!isObj(l) || !(Symbol.iterator in l)) throw new TypeError("Only a list of stylesheets can be adopted."); adoptedBy(root); of(root).adoptSome(l); };

expose(MediaList, CSSStyleDeclaration, CSSStyleProperties, CSSPageDescriptors, CSSFontFaceDescriptors, CSSPositionTryDescriptors, StyleSheet, CSSStyleSheet, CSSRuleList, CSSRule, CSSGroupingRule, CSSConditionRule, CSSStyleRule, CSSNestedDeclarations, CSSMediaRule, CSSSupportsRule, CSSContainerRule, CSSLayerBlockRule, CSSLayerStatementRule, CSSScopeRule, CSSStartingStyleRule, CSSImportRule, CSSNamespaceRule, CSSFontFaceRule, CSSPageRule, CSSMarginRule, CSSKeyframeRule, CSSKeyframesRule, CSSPropertyRule, CSSCounterStyleRule, CSSFontPaletteValuesRule, CSSViewTransitionRule, CSSPositionTryRule, CSSFontFeatureValuesMap, CSSFontFeatureValuesRule, StyleSheetList);
constants(CSSRule, { STYLE_RULE: 1, CHARSET_RULE: 2, IMPORT_RULE: 3, MEDIA_RULE: 4, FONT_FACE_RULE: 5, PAGE_RULE: 6, KEYFRAMES_RULE: 7, KEYFRAME_RULE: 8, MARGIN_RULE: 9, NAMESPACE_RULE: 10, COUNTER_STYLE_RULE: 11, SUPPORTS_RULE: 12, FONT_FEATURE_VALUES_RULE: 14 });

const CSS = {
  escape(s) { need(arguments, 1, "escape"); return str(s).replace(/[\0-\x1f\x7f]|^-?\d|^-$|[^\x80-\uffff\w-]/g, (c, i) => c === "\0" ? "\ufffd" : c.length === 2 ? `-\\${c.charCodeAt(1).toString(16)} ` : /[\x01-\x1f\x7f\d]/.test(c) ? `\\${c.charCodeAt(0).toString(16)} ` : "\\" + c); },
  supports(a, b = undefined) { need(arguments, 1, "supports"); if (arguments.length < 2) return $.holds(str(a)); return $.supports(str(a), str(b)); },
  registerProperty(d) {
    need(arguments, 1, "registerProperty");
    if (!isObj(d) || d.name === undefined || d.inherits === undefined) throw new TypeError("A property needs a name, and to say whether it inherits.");
    const why = $.register(str(d.name), d.syntax === undefined ? "*" : str(d.syntax), !!d.inherits, d.initialValue === undefined ? undefined : str(d.initialValue));
    if (why === "again") oops("InvalidModificationError", "The property is registered already.");
    if (why) oops("SyntaxError", why);
  },
  px: (v) => ({ value: v, unit: "px", toString: () => v + "px" }),
};
Object.defineProperty(CSS, Symbol.toStringTag, { value: "CSS", configurable: true });

