// Styles

/** Shorthands, and what they stand for. */
const four = (p) => ["top", "right", "bottom", "left"].map((s) => p.replace("*", s));
const shorthands = {
  margin: four("margin-*"), padding: four("padding-*"), "border-width": four("border-*-width"), "border-style": four("border-*-style"), "border-color": four("border-*-color"), inset: ["top", "right", "bottom", "left"],
  "border-radius": ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"], overflow: ["overflow-x", "overflow-y"], gap: ["row-gap", "column-gap"],
};
const cssNames = "accent-color align-content align-items align-self animation animation-composition animation-delay animation-direction animation-duration animation-fill-mode animation-iteration-count animation-name animation-play-state animation-timeline animation-timing-function appearance aspect-ratio backdrop-filter backface-visibility background background-attachment background-blend-mode background-clip background-color background-image background-origin background-position background-position-x background-position-y background-repeat background-size block-size border border-block border-block-color border-block-end border-block-end-color border-block-end-style border-block-end-width border-block-start border-block-start-color border-block-start-style border-block-start-width border-bottom border-bottom-color border-bottom-left-radius border-bottom-right-radius border-bottom-style border-bottom-width border-collapse border-color border-end-end-radius border-end-start-radius border-image border-image-outset border-image-repeat border-image-slice border-image-source border-image-width border-inline border-inline-color border-inline-end border-inline-end-color border-inline-end-style border-inline-end-width border-inline-start border-inline-start-color border-inline-start-style border-inline-start-width border-left border-left-color border-left-style border-left-width border-radius border-right border-right-color border-right-style border-right-width border-spacing border-start-end-radius border-start-start-radius border-style border-top border-top-color border-top-left-radius border-top-right-radius border-top-style border-top-width border-width bottom box-shadow box-sizing break-after break-before break-inside caption-side caret-color clear clip clip-path clip-rule color color-rendering color-scheme column-count column-fill column-gap column-rule column-rule-color column-rule-style column-rule-width column-span column-width columns contain contain-intrinsic-size container container-name container-type content content-visibility counter-increment counter-reset counter-set cursor direction display dominant-baseline empty-cells fill fill-opacity fill-rule filter flex flex-basis flex-direction flex-flow flex-grow flex-shrink flex-wrap float font font-family font-feature-settings font-kerning font-optical-sizing font-size font-size-adjust font-stretch font-style font-synthesis font-variant font-variant-caps font-variant-east-asian font-variant-ligatures font-variant-numeric font-variant-position font-variation-settings font-weight gap grid grid-area grid-auto-columns grid-auto-flow grid-auto-rows grid-column grid-column-end grid-column-start grid-row grid-row-end grid-row-start grid-template grid-template-areas grid-template-columns grid-template-rows height hyphenate-character hyphens image-rendering inline-size inset inset-block inset-block-end inset-block-start inset-inline inset-inline-end inset-inline-start isolation justify-content justify-items justify-self left letter-spacing line-break line-height list-style list-style-image list-style-position list-style-type margin margin-block margin-block-end margin-block-start margin-bottom margin-inline margin-inline-end margin-inline-start margin-left margin-right margin-top mask mask-clip mask-composite mask-image mask-mode mask-origin mask-position mask-repeat mask-size max-block-size max-height max-inline-size max-width min-block-size min-height min-inline-size min-width mix-blend-mode object-fit object-position object-view-box offset offset-path opacity order orphans outline outline-color outline-offset outline-style outline-width overflow overflow-anchor overflow-wrap overflow-x overflow-y overscroll-behavior overscroll-behavior-x overscroll-behavior-y padding padding-block padding-block-end padding-block-start padding-bottom padding-inline padding-inline-end padding-inline-start padding-left padding-right padding-top page-break-after paint-order perspective perspective-origin place-content place-items place-self pointer-events position print-color-adjust quotes resize right rotate row-gap ruby-position scale scroll-behavior scroll-margin scroll-margin-bottom scroll-margin-left scroll-margin-right scroll-margin-top scroll-padding scroll-padding-bottom scroll-padding-left scroll-padding-right scroll-padding-top scroll-snap-align scroll-snap-type scrollbar-color scrollbar-gutter scrollbar-width shape-outside shape-rendering stop-color stop-opacity stroke stroke-dasharray stroke-dashoffset stroke-linecap stroke-linejoin stroke-miterlimit stroke-opacity stroke-width tab-size table-layout text-align text-align-last text-anchor text-decoration text-decoration-color text-decoration-line text-decoration-style text-decoration-thickness text-emphasis text-emphasis-color text-emphasis-position text-emphasis-style text-indent text-orientation text-overflow text-rendering text-shadow text-transform text-underline-offset text-underline-position text-wrap text-wrap-mode top touch-action transform transform-box transform-origin transform-style transition transition-behavior transition-delay transition-duration transition-property transition-timing-function translate unicode-bidi user-select vector-effect vertical-align view-transition-name visibility white-space widows width will-change word-break word-spacing word-wrap writing-mode z-index zoom".split(" ");
const known = new Set(cssNames);
/** The declarations of a block: name, value, importance. */
const declared = (text) => {
  const l = $.decls(text), out = new Map();
  const put = (k, v, i) => { const old = out.get(k); if (old && old[1] && !i) return; out.delete(k); out.set(k, [v, i]); };
  for (let i = 0; i < l.length; i += 3) spread(l[i], l[i + 1], (k, v) => { if ($.knows(k, v)) put(k, v, l[i + 2]); });
  return out;
};
const pieces = (v) => v.match(/(?:[^\s()]|\((?:[^()]|\([^()]*\))*\))+/g) ?? [];
const spread = (k, v, put) => {
  const parts = shorthands[k];
  if (!parts || /var\(/.test(v)) { put(k, v); return; }
  if (k === "border-radius" && v.includes("/")) { put(k, v); return; }
  const p = pieces(v), n = parts.length;
  if (p.length === 0 || p.length > n) return;
  parts.forEach((name, i) => put(name, n === 2 ? p[i] ?? p[0] : p[i] ?? p[i - 2] ?? p[0]));
};
const joined = (l) => l[1] === l[3] ? (l[0] === l[2] ? (l[0] === l[1] ? l.slice(0, 1) : l.slice(0, 2)) : l.slice(0, 3)) : l;
const written = (map) => {
  const out = [], done = new Set();
  for (const [k, [v, i]] of map) {
    if (done.has(k)) continue;
    let made = false;
    for (const s of ["margin", "padding", "inset", "border-width", "border-style", "border-color", "border-radius", "overflow", "gap"]) {
      const parts = shorthands[s];
      if (!parts.includes(k) || parts.some((p) => !map.has(p) || map.get(p)[1] !== i)) continue;
      const l = parts.map((p) => map.get(p)[0]);
      out.push(`${s}: ${(l.length === 4 ? joined(l) : l[0] === l[1] ? [l[0]] : l).join(" ")}${i ? " !important" : ""};`);
      for (const p of parts) done.add(p);
      made = true;
      break;
    }
    if (!made) out.push(`${k}: ${v}${i ? " !important" : ""};`);
  }
  return out.join(" ");
};
class CSSStyleDeclaration {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return blockOf(this).size; }
  item(i) { return [...blockOf(this).keys()][i >>> 0] ?? ""; }
  get cssText() { return of(this).fixed ? "" : written(blockOf(this)); }
  set cssText(v) { setBlock(this, declared(str(v))); }
  getPropertyValue(k) {
    k = str(k); if (!k.startsWith("--")) k = lower(k);
    const s = of(this);
    if (s.fixed) return s.part ? $.call($.pseudo, s.e, k, s.part) : $.call($.style, s.e, k);
    const b = blockOf(this), v = b.get(k);
    if (v) return v[0];
    const parts = shorthands[k];
    if (!parts || parts.some((p) => !b.has(p))) return "";
    const l = parts.map((p) => b.get(p)[0]);
    return (l.length === 4 ? joined(l) : l[0] === l[1] ? [l[0]] : l).join(" ");
  }
  getPropertyPriority(k) { k = lower(str(k)); const b = blockOf(this); const parts = shorthands[k]; return (b.get(k)?.[1] || parts && parts.every((p) => b.get(p)?.[1])) ? "important" : ""; }
  setProperty(k, v, priority = "") {
    k = str(k); if (!k.startsWith("--")) k = lower(k);
    if (of(this).fixed) oops("NoModificationAllowedError", "These styles are computed, and can't be changed.");
    v = v === null ? "" : str(v).trim();
    if (v === "") { this.removeProperty(k); return; }
    if (priority !== "" && priority !== null && lower(str(priority)) !== "important") return;
    if (!k.startsWith("--") && !known.has(k) && !k.startsWith("-")) return;
    const l = $.decls(`${k}:${v}`);
    if (l.length !== 3 || l[2]) return;
    const b = new Map(blockOf(this));
    let any = false;
    spread(k, l[1], (name, x) => { if ($.knows(name, x)) { b.set(name, [x, !!priority]); any = true; } });
    if (any) setBlock(this, b);
  }
  removeProperty(k) {
    k = str(k); if (!k.startsWith("--")) k = lower(k);
    if (of(this).fixed) oops("NoModificationAllowedError", "These styles are computed, and can't be changed.");
    const old = this.getPropertyValue(k), b = new Map(blockOf(this));
    let any = b.delete(k);
    for (const p of shorthands[k] ?? []) if (b.delete(p)) any = true;
    if (any) setBlock(this, b);
    return old;
  }
  get parentRule() { return of(this).rule ?? null; }
  get cssFloat() { return this.getPropertyValue("float"); }
  set cssFloat(v) { this.setProperty("float", v); }
}
const blockOf = (d) => {
  const s = of(d);
  if (s.fixed) return new Map(cssNames.map((k) => [k, ["", false]]));
  const text = s.rule ? s.text : ruled && !$.guard("dress", s.e) ? "" : $.call($.aGet, s.e, "style") ?? "";
  if (s.from !== text || !s.map) { s.from = text; s.map = declared(text); }
  return s.map;
};
const setBlock = (d, map) => {
  const s = of(d), text = written(map);
  if (s.fixed) oops("NoModificationAllowedError", "These styles are computed, and can't be changed.");
  s.map = map; s.from = text;
  if (s.rule) { s.text = text; of(s.rule).body = text; saveSheet(of(s.rule).sheet); } else { if (ruled) $.guard("wrote", s.e, text); putAttr(s.e, "style", text); }
};
for (const k of cssNames) {
  const d = { get() { return this.getPropertyValue(k); }, set(v) { this.setProperty(k, v); }, enumerable: true, configurable: true };
  Object.defineProperty(CSSStyleDeclaration.prototype, camel(k), d);
  if (k.includes("-")) Object.defineProperty(CSSStyleDeclaration.prototype, k, d);
}
for (const k of ["transform", "transition", "animation", "user-select", "appearance", "box-shadow", "border-radius", "transform-origin", "transition-duration", "animation-name", "flex", "filter", "box-sizing", "mask", "clip-path", "perspective", "backface-visibility"]) for (const c of ["webkit", "Webkit"]) Object.defineProperty(CSSStyleDeclaration.prototype, camel(`${c}-${k}`), { get() { return this.getPropertyValue(k); }, set(v) { this.setProperty(k, v); }, enumerable: true, configurable: true });
const styleTraps = { get(o, k) { const i = indexOf(k); return i >= 0 ? o.item(i) || undefined : Reflect.get(o, k, o); }, set(o, k, v) { return Reflect.set(o, k, v, o); }, has(o, k) { const i = indexOf(k); return i >= 0 ? i < o.length : k in o; } };
const styleFor = (init) => { const d = new CSSStyleDeclaration(own); Object.assign(of(d), init); const p = new Proxy(d, styleTraps); own.set(p, of(d)); return p; };
const inlineStyle = { get style() { return of(this).style ??= styleFor({ e: this }); }, set style(v) { this.style.cssText = v; } };

// Stylesheets as objects

class StyleSheet { get type() { return "text/css"; } get href() { return of(this).href ?? null; } get ownerNode() { return of(this).e ?? null; } get parentStyleSheet() { return null; } get title() { return of(this).e?.title || null; } get media() { return of(this).media ??= Object.assign([], { mediaText: of(this).e?.getAttribute("media") ?? "" }); } get disabled() { return !!of(this).off; } set disabled(v) { of(this).off = !!v; saveSheet(this); } }
class CSSStyleSheet extends StyleSheet {
  constructor() { super(); of(this).list = []; of(this).made = true; }
  get cssRules() { return rulesOf(this); }
  get rules() { return this.cssRules; }
  get ownerRule() { return null; }
  insertRule(text, i = 0) { need(arguments, 1, "insertRule"); const l = rulesOf(this), r = $.rules(str(text)); if (r.length !== 1) oops("SyntaxError", "The text is not one rule."); i >>>= 0; if (i > l.length) oops("IndexSizeError", "The index is past the end."); l.splice(i, 0, rule(this, r[0])); saveSheet(this); return i; }
  deleteRule(i) { const l = rulesOf(this); if (i >>> 0 >= l.length) oops("IndexSizeError", "The index is past the end."); l.splice(i, 1); saveSheet(this); }
  addRule(q, body, i = undefined) { this.insertRule(`${q}{${body}}`, i ?? rulesOf(this).length); return -1; }
  removeRule(i = 0) { this.deleteRule(i); }
  replaceSync(text) { of(this).list = $.rules(str(text)).map((r) => rule(this, r)); saveSheet(this); }
  replace(text) { this.replaceSync(text); return Promise.resolve(this); }
}
class CSSRule { get cssText() { const s = of(this); return s.body === undefined ? s.text : `${s.head} { ${s.body}${s.body ? " " : ""}}`; } get parentStyleSheet() { return of(this).sheet; } get parentRule() { return null; } get type() { const h = of(this).head; return h[0] !== "@" ? 1 : { "@media": 4, "@font-face": 5, "@import": 3, "@keyframes": 7, "@supports": 12 }[/^@[\w-]+/.exec(h)[0]] ?? 0; } }
class CSSStyleRule extends CSSRule { get selectorText() { return of(this).head; } set selectorText(v) { of(this).head = str(v); saveSheet(of(this).sheet); } get style() { const s = of(this); return s.style ??= styleFor({ rule: this, text: s.body }); } set style(v) { this.style.cssText = v; } }
class CSSGroupingRule extends CSSRule { get cssRules() { const s = of(this); return s.inner ??= Object.assign($.rules(s.body).map((r) => rule(s.sheet, r)), { item(i) { return this[i] ?? null; } }); } }
class CSSMediaRule extends CSSGroupingRule { get conditionText() { return of(this).head.slice(6).trim(); } get media() { return { mediaText: this.conditionText }; } }
class CSSKeyframesRule extends CSSRule { get name() { return of(this).head.replace(/^@[\w-]+\s*/, ""); } }
class CSSFontFaceRule extends CSSRule { }
const rule = (sheet, text) => {
  const i = text.indexOf("{"), head = (i < 0 ? text : text.slice(0, i)).trim();
  const C = head[0] !== "@" ? CSSStyleRule : /^@media/.test(head) ? CSSMediaRule : /^@(supports|layer|container)/.test(head) && i >= 0 ? CSSGroupingRule : /^@(-webkit-)?keyframes/.test(head) ? CSSKeyframesRule : /^@font-face/.test(head) ? CSSFontFaceRule : CSSRule;
  const r = Object.create(C.prototype);
  Object.assign(of(r), { sheet, head, text, body: i < 0 ? undefined : C === CSSStyleRule ? written(declared(text.slice(i + 1, text.lastIndexOf("}")))) : text.slice(i + 1, text.lastIndexOf("}")).trim() });
  return r;
};
const rulesOf = (sheet) => {
  const s = of(sheet);
  if (!s.list || s.e && !s.made && s.from !== $.version() && s.source !== s.e.textContent) { s.source = s.e.localName === "link" ? $.sheetText(s.href) : s.e.textContent; if (s.source === null) oops("SecurityError", "The stylesheet can't be read."); s.list = $.rules(s.source).map((r) => rule(sheet, r)); }
  s.list.item = function (i) { return this[i] ?? null; };
  return s.list;
};
const saveSheet = (sheet) => { const s = of(sheet), text = s.off ? " " : (s.list ?? rulesOf(sheet)).map((r) => r.cssText).join("\n") || " "; if (s.e) $.call($.setRules, s.e, text); else adopted(); };
let adoptedList = [];
/** Hands over the sheets that have no element. Each sheet's text is made once, however many roots share it. */
const adopted = () => { const done = new Map(), text = (s) => { let t = done.get(s); if (t === undefined) done.set(s, t = of(s).off ? "" : (of(s).list ?? rulesOf(s)).map((r) => r.cssText).join("\n")); return t; }; $.adopt(adoptedList.map(text).join("\n")); for (const r of adoptedRoots) $.adopt(of(r).adopted.map(text).join("\n"), r); };
const sheetOf = (e) => { if (!e.isConnected || e.localName === "link" && !/(^|\s)stylesheet(\s|$)/i.test(e.rel) || ruled && (e.localName === "link" ? of(e).refused : !$.guard("style", e))) return null; const s = of(e); if (!s.sheet) { s.sheet = Object.create(CSSStyleSheet.prototype); of(s.sheet).e = e; } if (e.localName === "link") of(s.sheet).href = e.href; return s.sheet; };
class StyleSheetList { get length() { return itemsOf(this).length; } item(i) { return itemsOf(this)[i] ?? null; } }
$.hide(StyleSheetList.prototype, Symbol.iterator, Array.prototype.values, 5);
const sheetList = (root) => live(StyleSheetList.prototype, () => $.call($.queryAll, root, "style, link").map(sheetOf).filter((x) => x), false);
expose(CSSStyleDeclaration, StyleSheet, CSSStyleSheet, CSSRule, CSSStyleRule, CSSGroupingRule, CSSMediaRule, CSSKeyframesRule, CSSFontFaceRule, StyleSheetList);
constants(CSSRule, { STYLE_RULE: 1, CHARSET_RULE: 2, IMPORT_RULE: 3, MEDIA_RULE: 4, FONT_FACE_RULE: 5, PAGE_RULE: 6, KEYFRAMES_RULE: 7, KEYFRAME_RULE: 8, NAMESPACE_RULE: 10, SUPPORTS_RULE: 12 });

// HTML elements

/** How far down (1) or across (0) an element is from what it counts from, as if nothing in between were scrolled. */
const offsetOf = (e, way) => {
  const d = docOf(e); if (e === d.body) return 0;
  const p = e.offsetParent, from = p && p !== d.body ? $.call($.rects, p)[way] + $.call($.metrics, p)[way ? 0 : 1] : startOf(d)[way];
  let n = $.call($.rects, e)[way] - from;
  for (let q = above(e); q && !isRoot(q) && q !== d.body; q = q === p ? null : above(q)) n += $.call($.scrolled, q)[way];
  return Math.round(n);
};
/** Where a document in a frame begins on the page, scrolling included. */
const startOf = (d) => { if (d === document) return [0, 0]; const [x, y] = originOf(d), s = $.scroll(), v = of(d).view, f = v && of(v).frameOf, t = f ? $.call($.scrolled, f) : [0, 0]; return [x + s[0] - t[0], y + s[1] - t[1]]; };
class HTMLElement extends Element {
  constructor() {
    const d = byClass.get(new.target);
    if (!d || new.target === HTMLElement) throw new TypeError("Illegal constructor");
    let proto = new.target.prototype;
    if (!isObj(proto)) proto = HTMLElement.prototype;
    if (d.made.length) {
      const e = d.made[d.made.length - 1];
      if (e === null) throw new TypeError("This element is already made");
      d.made[d.made.length - 1] = null;
      return Object.setPrototypeOf(e, proto);
    }
    const e = Object.setPrototypeOf($.nMake(1, d.local, HTML, false, d.doc() ?? document), proto);
    of(e).custom = d;
    $.call($.flag, e, "defined", true);
    if (d.formed) { faces.add(e); $.call($.flag, e, "formed", true); }
    if (d.local !== d.name) of(e).is = d.name;
    return e;
  }
  get dataset() { return dataOf(this); }
  get innerText() { return $.call($.metrics, this)[6] ? shownText(this) : this.textContent; }
  set innerText(v) { const f = document.createDocumentFragment(); str(v === null ? "" : v).split(/\r\n|\r|\n/).forEach((line, i) => { if (i) f.append(document.createElement("br")); if (line) f.append(line); }); replaceAll(this, f); }
  get outerText() { return this.innerText; }
  get offsetParent() { const m = $.call($.metrics, this); return this === document.body || this === document.documentElement || !m[6] || $.call($.style, this, "position") === "fixed" ? null : m[7]; }
  get offsetTop() { return offsetOf(this, 1); }
  get offsetLeft() { return offsetOf(this, 0); }
  get offsetWidth() { return Math.round($.call($.rects, this)[2]); }
  get offsetHeight() { return Math.round($.call($.rects, this)[3]); }
  get hidden() { return this.hasAttribute("hidden"); }
  set hidden(v) { this.toggleAttribute("hidden", !!v); }
  get tabIndex() { const v = parseInt(this.getAttribute("tabindex")); return Number.isNaN(v) ? (canFocus(this) ? 0 : -1) : v; }
  set tabIndex(v) { this.setAttribute("tabindex", v | 0); }
  get contentEditable() { const v = this.getAttribute("contenteditable"); return v === null ? "inherit" : v === "" ? "true" : lower(v); }
  set contentEditable(v) { v = lower(str(v)); if (v === "inherit") this.removeAttribute("contenteditable"); else if (v === "true" || v === "false" || v === "plaintext-only") this.setAttribute("contenteditable", v); else oops("SyntaxError", "Not a value for contentEditable."); }
  get isContentEditable() { for (let e = this; e?.getAttribute; e = e.parentElement) { const v = e.getAttribute("contenteditable"); if (v !== null) return lower(v) !== "false"; } return document.designMode === "on"; }
  get draggable() { const v = this.getAttribute("draggable"); return v === "true" || v !== "false" && (this.localName === "img" || this.localName === "a" && this.hasAttribute("href")); }
  set draggable(v) { this.setAttribute("draggable", !!v); }
  get spellcheck() { return this.getAttribute("spellcheck") !== "false"; }
  set spellcheck(v) { this.setAttribute("spellcheck", !!v); }
  get translate() { return this.getAttribute("translate") !== "no"; }
  set translate(v) { this.setAttribute("translate", v ? "yes" : "no"); }
  click() { if (this.disabled) return; dispatch(this, new PointerEvent("click", { bubbles: true, cancelable: true, composed: true, view: window })); }
  focus(o = undefined) { setFocus(this, o); }
  blur() { if (focused === this) setFocus(null); }
  attachInternals() {
    const s = of(this);
    if (isOf(this) !== null && !customName(this.localName)) oops("NotSupportedError", "Only autonomous custom elements have internals.");
    const d = definitionFor(this);
    if (!d || d.local !== d.name) oops("NotSupportedError", "This is not a custom element.");
    if (d.bans.includes("internals")) oops("NotSupportedError", "This element does without internals.");
    if (s.internals) oops("NotSupportedError", "The internals have been taken already.");
    if (!s.custom && !s.early) oops("NotSupportedError", "The element has not been made yet.");
    return s.internals = new ElementInternals(own, this);
  }
  get popover() { const v = this.getAttribute("popover"); return v === null ? null : v === "" || lower(v) === "auto" ? "auto" : lower(v) === "hint" ? "hint" : "manual"; }
  set popover(v) { if (v === null || v === undefined) this.removeAttribute("popover"); else this.setAttribute("popover", v); }
  showPopover() {
    const kind = this.popover;
    if (kind === null) oops("NotSupportedError", "The element is not a popover.");
    if (!this.isConnected) oops("InvalidStateError", "The popover is not in a document.");
    if (popped.includes(this)) return;
    if (!fire(this, "beforetoggle", { cancelable: true, oldState: "closed", newState: "open" }, ToggleEvent)) return;
    if (kind === "auto") for (const p of popped.slice().reverse()) if (p.popover === "auto" && !p.contains(this)) p.hidePopover();
    popped.push(this); $.call($.flag, this, "top", true);
    const f = $.call($.query, this, "[autofocus]"); if (f) setFocus(f);
    queueTask(() => fire(this, "toggle", { oldState: "closed", newState: "open" }, ToggleEvent));
  }
  hidePopover() {
    if (this.popover === null && !popped.includes(this)) oops("NotSupportedError", "The element is not a popover.");
    const i = popped.indexOf(this); if (i < 0) return;
    fire(this, "beforetoggle", { oldState: "open", newState: "closed" }, ToggleEvent);
    popped.splice(i, 1); $.call($.flag, this, "top", false);
    queueTask(() => fire(this, "toggle", { oldState: "open", newState: "closed" }, ToggleEvent));
  }
  togglePopover(force = undefined) { const on = popped.includes(this); if (isObj(force)) force = force.force; if (on && force !== true) this.hidePopover(); else if (!on && force !== false) this.showPopover(); return popped.includes(this); }
}
mix(HTMLElement, inlineStyle);
const popped = [];
handlers(HTMLElement.prototype, globalEvents);
/** The names that `:state()` looks for. */
class CustomStateSet {
  constructor(key, e) { if (key !== own) throw new TypeError("Illegal constructor"); Object.assign(of(this), { e, set: new Set() }); }
  get size() { return of(this).set.size; }
  has(v) { return of(this).set.has(str(v)); }
  add(v) { const s = of(this); s.set.add(str(v)); $.call($.setStates, s.e, [...s.set].join("\0")); return this; }
  delete(v) { const s = of(this), had = s.set.delete(str(v)); $.call($.setStates, s.e, [...s.set].join("\0")); return had; }
  clear() { const s = of(this); s.set.clear(); $.call($.setStates, s.e, ""); }
  forEach(f, self = undefined) { for (const v of of(this).set) Reflect.apply(f, self, [v, v, this]); }
  keys() { return of(this).set.values(); } entries() { return of(this).set.entries(); }
}
$.hide(CustomStateSet.prototype, "values", CustomStateSet.prototype.keys, 5); $.hide(CustomStateSet.prototype, Symbol.iterator, CustomStateSet.prototype.keys, 5);
/** The element behind internals, which has to be one for forms. */
const faceOf = (i) => { const e = of(i).e; if (!definitionFor(e)?.formed) oops("NotSupportedError", "The element is not associated with forms."); return e; };
const validityNames = ["valueMissing", "typeMismatch", "patternMismatch", "tooLong", "tooShort", "rangeUnderflow", "rangeOverflow", "stepMismatch", "badInput", "customError"];
class ElementInternals {
  constructor(key, e) { if (key !== own) throw new TypeError("Illegal constructor"); of(this).e = e; }
  get shadowRoot() { const r = of(of(this).e).shadow; return r && (of(r).forInternals || of(r).declared) ? r : null; }
  get form() { return formOf(faceOf(this)); }
  setFormValue(v, state = undefined) { need(arguments, 1, "setFormValue"); const s = of(faceOf(this)); s.formValue = v instanceof FormData ? Object.assign(Object.create(FormData.prototype), {}) && ((c) => { for (const p of v) c.append(...p); return c; })(new FormData()) : v === null || v === undefined || v instanceof Blob ? v : str(v); }
  setValidity(flags = {}, message = "", anchor = undefined) {
    need(arguments, 1, "setValidity");
    const e = faceOf(this), on = {};
    let any = false;
    for (const k of validityNames) if (flags?.[k]) { on[k] = true; any = true; }
    message = str(message);
    if (any && message === "") throw new TypeError("What is wrong needs a message.");
    if (anchor !== undefined && !(anchor instanceof HTMLElement)) throw new TypeError("The anchor is not an element.");
    Object.assign(of(e), { flags: on, custom_: any ? message.replace(/\r\n?/g, "\n") : "" });
    $.call($.flag, e, "invalid", any);
    if (anchor !== undefined && (anchor === e || !holds(e, anchor) && !deep(e).includes(anchor))) oops("NotFoundError", "The anchor is not in the element.");
  }
  get validity() { return validityOf(this); }
  get validationMessage() { return of(faceOf(this)).custom_ ?? ""; }
  get willValidate() { const e = faceOf(this); return !disabledNow(e) && !e.hasAttribute("readonly") && !e.closest("datalist"); }
  checkValidity() { return checkFace(faceOf(this)); }
  reportValidity() { return checkFace(faceOf(this)); }
  get labels() { return labelsOf(faceOf(this)); }
  get states() { return of(this).states ??= new CustomStateSet(own, of(this).e); }
}
const checkFace = (e) => { const i = of(e).internals; if (!i || !i.willValidate || validityOf(i).valid) return true; fire(e, "invalid", { cancelable: true }); return false; };
const validityOf = (i) => { const e = faceOf(i), r = of(i).validity ??= Object.create(ValidityState.prototype), on = of(e).flags ?? {}; for (const k of validityNames) r[k] = !!on[k]; r.valid = !Object.keys(on).length; return r; };
const labelsOf = (e) => nodeList(e.id || e.closest("label") ? [...$.call($.queryAll, e.getRootNode(), "label")].filter((l) => l.control === e) : []);
/** The text of an element as it looks, roughly. */
const shownText = (e) => {
  let out = "";
  const walk = (n) => {
    if (n.nodeType === 3) { const pre = /pre/.test($.call($.style, n.parentElement, "white-space")); out += pre ? n.data : n.data.replace(/[ \t\n\r]+/g, (m, i) => /[\s]$/.test(out) || out === "" ? "" : " "); return; }
    if (n.nodeType !== 1) return;
    if (n.localName === "br") { out += "\n"; return; }
    const d = $.call($.style, n, "display");
    if (d === "none" || d === "" || $.call($.style, n, "visibility") !== "visible") return;
    const block = d !== "contents" && !d.startsWith("inline") && d !== "table-cell";
    const line = () => { out = out.replace(/ +$/, ""); if (out && !out.endsWith("\n")) out += "\n"; };
    if (block && n !== e) line();
    if (n.localName === "p" && n !== e && out && !out.endsWith("\n\n")) out += "\n";
    for (const k of $.call($.nKids, n, false)) walk(k);
    if (d === "table-cell" && n.nextElementSibling) out += "\t";
    if (block && n !== e) line();
    if (n.localName === "p" && n !== e && !out.endsWith("\n\n")) out += "\n";
  };
  walk(e);
  return out.replace(/^\n+|\n+$/g, "").replace(/ +$/, "");
};
expose(HTMLElement, ElementInternals);

/** Members that only mirror an attribute: `name`, or `name=attribute`, by type. */
const reflect = (c, kinds) => {
  const each = (list, make) => { for (const w of (list ?? "").split(" ")) if (w) { const [k, a = lower(k), other] = w.split("="); Object.defineProperty(c.prototype, k, { ...make(a, other), enumerable: true, configurable: true }); } };
  each(kinds.text, (a) => ({ get() { return $.call($.aGet, this, a) ?? ""; }, set(v) { this.setAttribute(a, v); } }));
  each(kinds.flag, (a) => ({ get() { return $.call($.aGet, this, a) !== null; }, set(v) { if (v) this.setAttribute(a, ""); else this.removeAttribute(a); } }));
  each(kinds.link, (a) => ({ get() { const v = $.call($.aGet, this, a); return v === null ? "" : $.url(v, baseOf(this.ownerDocument), this.ownerDocument.characterSet)?.[0] ?? v; }, set(v) { this.setAttribute(a, v); } }));
  each(kinds.number, (a, other = "0") => ({ get() { const m = /^\s*([-+]?\d+)/.exec($.call($.aGet, this, a) ?? ""); const n = m ? +m[1] : NaN; return Number.isNaN(n) || n > 2147483647 || n < -2147483648 || +other > 0 && n < 1 ? +other : n; }, set(v) { this.setAttribute(a, v | 0); } }));
  each(kinds.tokens, (a) => ({ get() { return tokens(this, a); }, set(v) { this.setAttribute(a, v); } }));
};
reflect(HTMLElement, { text: "title lang dir accessKey enterKeyHint inputMode popover autocapitalize", flag: "autofocus inert" });
for (const p of "role ariaAtomic ariaAutoComplete ariaBrailleLabel ariaBrailleRoleDescription ariaBusy ariaChecked ariaColCount ariaColIndex ariaColIndexText ariaColSpan ariaCurrent ariaDescription ariaDisabled ariaExpanded ariaHasPopup ariaHidden ariaInvalid ariaKeyShortcuts ariaLabel ariaLevel ariaLive ariaModal ariaMultiLine ariaMultiSelectable ariaOrientation ariaPlaceholder ariaPosInSet ariaPressed ariaReadOnly ariaRelevant ariaRequired ariaRoleDescription ariaRowCount ariaRowIndex ariaRowIndexText ariaRowSpan ariaSelected ariaSetSize ariaSort ariaValueMax ariaValueMin ariaValueNow ariaValueText".split(" ")) {
  const a = p === "role" ? p : "aria-" + lower(p.slice(4));
  Object.defineProperty(Element.prototype, p, { get() { return $.call($.aGet, this, a); }, set(v) { if (v === null || v === undefined) this.removeAttribute(a); else this.setAttribute(a, v); }, enumerable: true, configurable: true });
  Object.defineProperty(ElementInternals.prototype, p, { get() { return of(this).aria?.[p] ?? null; }, set(v) { (of(this).aria ??= {})[p] = v === null || v === undefined ? null : str(v); }, enumerable: true, configurable: true });
}
/** Whether `e` may be named from `from`: it has to be in the same tree or in one around it. */
const inReach = (from, e) => holds($.call($.nRoot, e), from);
for (const p of "ariaActiveDescendantElement ariaControlsElements ariaDescribedByElements ariaDetailsElements ariaErrorMessageElements ariaFlowToElements ariaLabelledByElements ariaOwnsElements".split(" ")) {
  const many = p.endsWith("s"), a = "aria-" + lower(p.slice(4).replace(/Elements?$/, ""));
  const list = (v) => { const l = [...v]; for (const e of l) if (!(e instanceof Element)) throw new TypeError("The list holds something other than elements"); return l; };
  const one = (v) => { if (!(v instanceof Element)) throw new TypeError("The value is not an Element"); return [v]; };
  const steady = (s, l) => { const k = (s.lists ??= {})[p]; return k && k.length === l.length && k.every((x, i) => x === l[i]) ? k : s.lists[p] = Object.freeze(l); };
  Object.defineProperty(Element.prototype, p, { get() {
    const s = of(this), text = $.call($.aGet, this, a), named = s.refs?.[a];
    if (text === null) return null;
    const root = this.getRootNode(), l = named ? named.filter((e) => inReach(this, e)) : (many ? text.split(/[\t\n\f\r ]+/) : [text]).map((id) => id ? $.call($.byId, root, id) : null).filter((e) => e);
    return many ? steady(s, l) : l[0] ?? null;
  }, set(v) { if (v === null || v === undefined) { this.removeAttribute(a); return; } const l = many ? list(v) : one(v); this.setAttribute(a, ""); (of(this).refs ??= {})[a] = l; }, enumerable: true, configurable: true });
  Object.defineProperty(ElementInternals.prototype, p, { get() { const s = of(this), l = s.aria?.[p]; if (!l) return null; const seen = l.filter((e) => inReach(s.e, e)); return many ? steady(s, seen) : seen[0] ?? null; }, set(v) { (of(this).aria ??= {})[p] = v === null || v === undefined ? null : many ? list(v) : one(v); }, enumerable: true, configurable: true });
}
expose(ElementInternals, CustomStateSet);

/** `href` taken apart, for links. */
const linkParts = {
  get href() { const v = $.call($.aGet, this, "href"); return v === null ? "" : $.url(v, baseOf(this.ownerDocument), this.ownerDocument.characterSet)?.[0] ?? v; }, set href(v) { this.setAttribute("href", v); },
  get origin() { return partsOf(this)?.[10] ?? ""; },
  toString() { return this.href; },
};
const partsOf = (e) => { const v = $.call($.aGet, e, "href"); return v === null ? null : $.url(v, baseOf(e.ownerDocument), e.ownerDocument.characterSet); };
for (const k of ["protocol", "username", "password", "host", "hostname", "port", "pathname", "search", "hash"]) Object.defineProperty(linkParts, k, { get() { const p = partsOf(this); return p ? new URL(p[0])[k] : k === "protocol" ? ":" : ""; }, set(v) { const p = partsOf(this); if (!p) return; const u = new URL(p[0]); u[k] = v; this.setAttribute("href", u.href); }, enumerable: true, configurable: true });

const tags = {};
/** Declares the interface of some tags. */
const element = (names, c, kinds = {}) => { for (const n of names.split(" ")) if (n) tags[n] = c.prototype; reflect(c, kinds); expose(c); return c; };
element("", class HTMLUnknownElement extends HTMLElement { });
element("html", class HTMLHtmlElement extends HTMLElement { }, { text: "version" });
element("head", class HTMLHeadElement extends HTMLElement { });
element("title", class HTMLTitleElement extends HTMLElement { get text() { let s = ""; for (const k of this.childNodes) if (k.nodeType === 3) s += k.data; return s; } set text(v) { this.textContent = v; } });
element("base", class HTMLBaseElement extends HTMLElement { }, { link: "href", text: "target" });
element("link", class HTMLLinkElement extends HTMLElement { get sheet() { return sheetOf(this); } }, { link: "href", text: "rel media hreflang type as crossOrigin integrity referrerPolicy charset", flag: "disabled", tokens: "relList=rel sizes" });
element("meta", class HTMLMetaElement extends HTMLElement { }, { text: "name content httpEquiv=http-equiv media scheme" });
element("style", class HTMLStyleElement extends HTMLElement { get sheet() { return sheetOf(this); } get disabled() { return !!of(this).sheet && of(of(this).sheet).off; } set disabled(v) { const s = this.sheet; if (s) s.disabled = v; } }, { text: "media type" });
element("body", class HTMLBodyElement extends HTMLElement { }, { text: "text link vLink aLink bgColor background" });
for (const type of windowEvents) Object.defineProperty(HTMLBodyElement.prototype, "on" + type, { get() { return handlerOf(window, type); }, set(f) { window["on" + type] = f; }, enumerable: true, configurable: true });
element("h1 h2 h3 h4 h5 h6", class HTMLHeadingElement extends HTMLElement { }, { text: "align" });
element("p", class HTMLParagraphElement extends HTMLElement { }, { text: "align" });
element("hr", class HTMLHRElement extends HTMLElement { }, { text: "align color size width" });
element("pre listing xmp", class HTMLPreElement extends HTMLElement { }, { number: "width" });
element("blockquote q", class HTMLQuoteElement extends HTMLElement { }, { link: "cite" });
element("ol", class HTMLOListElement extends HTMLElement { }, { flag: "reversed compact", number: "start=start=1", text: "type" });
element("ul", class HTMLUListElement extends HTMLElement { }, { flag: "compact", text: "type" });
element("menu", class HTMLMenuElement extends HTMLElement { }, { flag: "compact" });
element("li", class HTMLLIElement extends HTMLElement { }, { number: "value", text: "type" });
element("dl", class HTMLDListElement extends HTMLElement { }, { flag: "compact" });
element("div", class HTMLDivElement extends HTMLElement { }, { text: "align" });
element("a", class HTMLAnchorElement extends HTMLElement { get text() { return this.textContent; } set text(v) { this.textContent = v; } }, { text: "target download rel hreflang type referrerPolicy ping name rev charset coords shape", tokens: "relList=rel" });
element("area", class HTMLAreaElement extends HTMLElement { }, { text: "alt coords shape target download ping rel referrerPolicy", tokens: "relList=rel" });
mix(HTMLAnchorElement, linkParts); mix(HTMLAreaElement, linkParts);
element("data", class HTMLDataElement extends HTMLElement { }, { text: "value" });
element("time", class HTMLTimeElement extends HTMLElement { }, { text: "dateTime" });
element("span", class HTMLSpanElement extends HTMLElement { });
element("br", class HTMLBRElement extends HTMLElement { }, { text: "clear" });
element("ins del", class HTMLModElement extends HTMLElement { }, { link: "cite", text: "dateTime" });
element("font", class HTMLFontElement extends HTMLElement { }, { text: "color face size" });
element("picture", class HTMLPictureElement extends HTMLElement { });
element("source", class HTMLSourceElement extends HTMLElement { }, { link: "src", text: "type srcset sizes media", number: "width height" });
element("map", class HTMLMapElement extends HTMLElement { get areas() { return collection(() => $.call($.queryAll, this, "area")); } }, { text: "name" });
element("embed", class HTMLEmbedElement extends HTMLElement { }, { link: "src", text: "type width height align name" });
element("object", class HTMLObjectElement extends HTMLElement { get contentDocument() { return null; } get contentWindow() { return null; } get form() { return formOf(this); } }, { link: "data codeBase", text: "type name useMap width height align archive border code codeType standby", flag: "declare", number: "hspace vspace" });
element("param", class HTMLParamElement extends HTMLElement { }, { text: "name value type valueType" });
element("frame", class HTMLFrameElement extends HTMLElement { }, { link: "src", text: "name scrolling" });
element("frameset", class HTMLFrameSetElement extends HTMLElement { }, { text: "cols rows" });
element("dir", class HTMLDirectoryElement extends HTMLElement { }, { flag: "compact" });
element("marquee", class HTMLMarqueeElement extends HTMLElement { start() { } stop() { } }, { text: "behavior bgColor direction height width" });
element("iframe", class HTMLIFrameElement extends HTMLElement {
  get contentWindow() { return frameOf(this)?.window ?? null; }
  get contentDocument() { const f = frameOf(this); return f && !f.away ? f.document : null; }
  getSVGDocument() { return null; }
}, { link: "src", text: "srcdoc name width height allow referrerPolicy loading align scrolling frameBorder marginHeight marginWidth", flag: "allowFullscreen", tokens: "sandbox" });
element("canvas", class HTMLCanvasElement extends HTMLElement {
  get width() { return sizeOf(this, "width", 300); } set width(v) { this.setAttribute("width", v >>> 0); of(this).paint?.reset(); }
  get height() { return sizeOf(this, "height", 150); } set height(v) { this.setAttribute("height", v >>> 0); of(this).paint?.reset(); }
  getContext(kind) { if (str(kind) !== "2d") return null; return of(this).paint ??= canvasContext(this); }
  toDataURL() { return $.call($.canvasUrl, this); }
  toBlob(f) { const d = this.toDataURL(); queueTask(() => guard(f, undefined, new Blob([base64Bytes(d.slice(d.indexOf(",") + 1))], { type: "image/png" }))); }
});
const sizeOf = (e, k, other) => { const m = /^\s*\+?(\d+)/.exec(e.getAttribute(k) ?? ""); return m ? +m[1] : other; };
element("img", class HTMLImageElement extends HTMLElement {
  get width() { return $.call($.metrics, this)[6] ? Math.round($.call($.rects, this)[2]) : sizeOf(this, "width", this.naturalWidth); } set width(v) { this.setAttribute("width", v >>> 0); }
  get height() { return $.call($.metrics, this)[6] ? Math.round($.call($.rects, this)[3]) : sizeOf(this, "height", this.naturalHeight); } set height(v) { this.setAttribute("height", v >>> 0); }
  get naturalWidth() { return $.pictureSize(this.currentSrc)?.[0] ?? 0; }
  get naturalHeight() { return $.pictureSize(this.currentSrc)?.[1] ?? 0; }
  get complete() { return !pictures.has(this) || !this.currentSrc; }
  get currentSrc() { const v = this.getAttribute("src") ?? /^\s*(\S+)/.exec(this.getAttribute("srcset") ?? "")?.[1]; return v ? $.url(v, baseOf(this.ownerDocument), this.ownerDocument.characterSet)?.[0] ?? "" : ""; }
  get x() { return Math.round($.call($.rects, this)[0]); } get y() { return Math.round($.call($.rects, this)[1]); }
  decode() { return this.complete ? (this.naturalWidth ? Promise.resolve() : Promise.reject(new DOMException("The picture can't be decoded.", "EncodingError"))) : new Promise((ok, no) => { this.addEventListener("load", () => ok()); this.addEventListener("error", () => no(new DOMException("The picture can't be decoded.", "EncodingError"))); }); }
}, { link: "src lowsrc longDesc", text: "alt srcset sizes crossOrigin useMap referrerPolicy decoding loading fetchPriority name align border", flag: "isMap", number: "hspace vspace" });
const Image = function Image(w, h) { const e = document.createElement("img"); if (w !== undefined) e.width = w; if (h !== undefined) e.height = h; return e; };
Image.prototype = HTMLImageElement.prototype; $.hide(window, "Image", Image, 5);

const mediaMembers = { text: "preload crossOrigin", flag: "autoplay loop controls defaultMuted=muted", link: "src" };
class HTMLMediaElement extends HTMLElement {
  get paused() { return of(this).playing !== true; } get ended() { return false; } get currentTime() { return of(this).at ?? 0; } set currentTime(v) { of(this).at = +v; } get duration() { return NaN; } get readyState() { return 0; } get networkState() { return 3; } get error() { return null; }
  get volume() { return of(this).volume ?? 1; } set volume(v) { of(this).volume = +v; } get muted() { return of(this).muted ?? this.defaultMuted; } set muted(v) { of(this).muted = !!v; } get playbackRate() { return of(this).rate ?? 1; } set playbackRate(v) { of(this).rate = +v; }
  get currentSrc() { return this.src; } get buffered() { return { length: 0 }; } get seekable() { return { length: 0 }; } get played() { return { length: 0 }; } get textTracks() { return []; }
  play() { return Promise.reject(new DOMException("Float can't play sound or video yet.", "NotSupportedError")); }
  pause() { } load() { } canPlayType() { return ""; }
}
element("", HTMLMediaElement, mediaMembers);
element("audio", class HTMLAudioElement extends HTMLMediaElement { });
element("video", class HTMLVideoElement extends HTMLMediaElement { get videoWidth() { return 0; } get videoHeight() { return 0; } }, { number: "width height", link: "poster", flag: "playsInline" });
const Audio = function Audio(src) { const e = document.createElement("audio"); if (src !== undefined) e.src = src; return e; };
Audio.prototype = HTMLAudioElement.prototype; $.hide(window, "Audio", Audio, 5);
element("track", class HTMLTrackElement extends HTMLElement { }, { link: "src", text: "kind srclang label", flag: "default" });
element("script", class HTMLScriptElement extends HTMLElement {
  get text() { let s = ""; for (const k of $.call($.nKids, this, false)) if (k.nodeType === 3 || k.nodeType === 4) s += k.data; return s; } set text(v) { this.textContent = v; }
  get async() { return this.hasAttribute("async") || of(this).loose === true; } set async(v) { of(this).loose = false; this.toggleAttribute("async", !!v); }
  static supports(type) { return type === "classic" || type === "module" || type === "importmap"; }
}, { link: "src", text: "type charset crossOrigin integrity referrerPolicy event htmlFor=for", flag: "defer noModule" });
element("template", class HTMLTemplateElement extends HTMLElement {
  get content() { return $.call($.nContent, this); }
  get shadowRootMode() { const v = lower(this.getAttribute("shadowrootmode") ?? ""); return v === "open" || v === "closed" ? v : ""; } set shadowRootMode(v) { this.setAttribute("shadowrootmode", v); }
  get shadowRootSlotAssignment() { return lower(this.getAttribute("shadowrootslotassignment") ?? "") === "manual" ? "manual" : "named"; } set shadowRootSlotAssignment(v) { this.setAttribute("shadowrootslotassignment", v); }
}, { flag: "shadowRootDelegatesFocus shadowRootClonable shadowRootSerializable" });
element("slot", class HTMLSlotElement extends HTMLElement {
  assignedNodes(o = undefined) { return o?.flatten ? flatSlot(this) : [...$.call($.inSlot, this)]; }
  assignedElements(o = undefined) { return this.assignedNodes(o).filter((n) => n.nodeType === 1); }
  assign(...l) {
    for (const n of l) if (!$.isNode(n) || n.nodeType !== 1 && n.nodeType !== 3 && n.nodeType !== 4) throw new TypeError("Only elements and text can go in a slot");
    $.call($.giveSlot, this, ...new Set(l)); slotsMove(this, false);
  }
}, { text: "name" });
const flatSlot = (e) => { if (!own.get($.call($.nRoot, e))?.host) return []; const l = $.call($.inSlot, e); return (l.length ? l : [...$.call($.nKids, e, false)].filter((n) => n.nodeType === 1 || n.nodeType === 3 || n.nodeType === 4)).flatMap((n) => n.nodeType === 1 && n.localName === "slot" && own.get($.call($.nRoot, n))?.host ? flatSlot(n) : [n]); };
element("details", class HTMLDetailsElement extends HTMLElement { }, { flag: "open", text: "name" });
element("dialog", class HTMLDialogElement extends HTMLElement {
  get returnValue() { return of(this).result ?? ""; } set returnValue(v) { of(this).result = str(v); }
  show() { if (!this.hasAttribute("open")) this.setAttribute("open", ""); }
  requestClose(v = undefined) { if (this.hasAttribute("open") && fire(this, "cancel", { cancelable: true })) this.close(v); }
  get closedBy() { const v = lower(this.getAttribute("closedby") ?? ""); return /^(any|closerequest|none)$/.test(v) ? v : "none"; } set closedBy(v) { this.setAttribute("closedby", v); }
  showModal() { if (this.hasAttribute("open")) oops("InvalidStateError", "The dialog is already open."); if (!this.isConnected) oops("InvalidStateError", "The dialog is not in a document."); if (!fire(this, "beforetoggle", { cancelable: true, oldState: "closed", newState: "open" }, ToggleEvent)) return; this.setAttribute("open", ""); $.call($.flag, this, "top", true); const f = $.call($.query, this, "[autofocus], button, input, a[href], select, textarea"); if (f) setFocus(f); }
  close(v = undefined) { if (!this.hasAttribute("open")) return; this.removeAttribute("open"); $.call($.flag, this, "top", false); if (v !== undefined) this.returnValue = v; queueTask(() => fire(this, "close")); }
}, { flag: "open" });

// Tables

const cut = (l, i, what) => { if (i < -1 || i >= l.length) oops("IndexSizeError", "There is no such row or cell."); if (i === -1) i = l.length - 1; if (l[i]) l[i].remove(); };
const rowsIn = (e) => $.call($.nKids, e, true).filter((k) => k.localName === "tr");
element("table", class HTMLTableElement extends HTMLElement {
  get caption() { return firstOf(this, "caption"); } set caption(e) { this.deleteCaption(); if (e) this.prepend(e); }
  get tHead() { return firstOf(this, "thead"); } set tHead(e) { this.deleteTHead(); if (e) { const at = $.call($.nKids, this, true).find((k) => k.localName !== "caption" && k.localName !== "colgroup"); insert(this, e, at ?? null); } }
  get tFoot() { return firstOf(this, "tfoot"); } set tFoot(e) { this.deleteTFoot(); if (e) this.append(e); }
  get tBodies() { return collection(() => $.call($.nKids, this, true).filter((k) => k.localName === "tbody")); }
  get rows() { return of(this).rows ??= collection(() => { const k = $.call($.nKids, this, true), of_ = (n) => k.filter((e) => e.localName === n).flatMap(rowsIn); return [...of_("thead"), ...k.flatMap((e) => e.localName === "tr" ? [e] : e.localName === "tbody" ? rowsIn(e) : []), ...of_("tfoot")]; }); }
  createCaption() { if (!this.caption) this.caption = document.createElement("caption"); return this.caption; } deleteCaption() { this.caption?.remove(); }
  createTHead() { if (!this.tHead) this.tHead = document.createElement("thead"); return this.tHead; } deleteTHead() { this.tHead?.remove(); }
  createTFoot() { if (!this.tFoot) this.tFoot = document.createElement("tfoot"); return this.tFoot; } deleteTFoot() { this.tFoot?.remove(); }
  createTBody() { const b = document.createElement("tbody"), l = [...this.tBodies].pop(); insert(this, b, l ? l.nextSibling : null); return b; }
  insertRow(i = -1) { const r = document.createElement("tr"), l = [...this.rows]; if (i < -1 || i > l.length) oops("IndexSizeError", "There is no such row."); if (l.length === 0) { (this.tBodies[0] ?? this.createTBody()).append(r); } else if (i === -1 || i === l.length) l[l.length - 1].parentNode.append(r); else insert(l[i].parentNode, r, l[i]); return r; }
  deleteRow(i) { cut([...this.rows], i); }
}, { text: "align bgColor border cellPadding cellSpacing frame rules summary width" });
const firstOf = (e, n) => $.call($.nKids, e, true).find((k) => k.localName === n) ?? null;
element("caption", class HTMLTableCaptionElement extends HTMLElement { }, { text: "align" });
element("col colgroup", class HTMLTableColElement extends HTMLElement { }, { number: "span=span=1", text: "align width vAlign" });
element("thead tbody tfoot", class HTMLTableSectionElement extends HTMLElement {
  get rows() { return collection(() => rowsIn(this)); }
  insertRow(i = -1) { const r = document.createElement("tr"), l = rowsIn(this); if (i < -1 || i > l.length) oops("IndexSizeError", "There is no such row."); insert(this, r, i === -1 ? null : l[i] ?? null); return r; }
  deleteRow(i) { cut(rowsIn(this), i); }
}, { text: "align vAlign" });
const cellsIn = (e) => $.call($.nKids, e, true).filter((k) => k.localName === "td" || k.localName === "th");
element("tr", class HTMLTableRowElement extends HTMLElement {
  get cells() { return collection(() => cellsIn(this)); }
  get rowIndex() { const t = this.closest("table"); return t ? [...t.rows].indexOf(this) : -1; }
  get sectionRowIndex() { const p = this.parentElement; return p?.rows ? [...p.rows].indexOf(this) : -1; }
  insertCell(i = -1) { const c = document.createElement("td"), l = cellsIn(this); if (i < -1 || i > l.length) oops("IndexSizeError", "There is no such cell."); insert(this, c, i === -1 ? null : l[i] ?? null); return c; }
  deleteCell(i) { cut(cellsIn(this), i); }
}, { text: "align bgColor vAlign" });
element("td th", class HTMLTableCellElement extends HTMLElement { get cellIndex() { const p = this.parentElement; return p?.localName === "tr" ? cellsIn(p).indexOf(this) : -1; } }, { number: "colSpan=colspan=1 rowSpan=rowspan=1", text: "headers scope abbr align axis bgColor height width vAlign", flag: "noWrap" });

// Forms

const formOf = (e) => { const id = e.getAttribute?.("form"); if (id !== null && id !== undefined && e.isConnected) { const f = e.getRootNode().getElementById?.(id); return f?.localName === "form" ? f : null; } return e.parentElement?.closest("form") ?? null; };
const listed = "button, fieldset, input, object, output, select, textarea";
const isListed = (e) => /^(button|fieldset|input|object|output|select|textarea)$/.test(e.localName) || own.get(e)?.custom?.formed;
const controlsOf = (form) => $.call($.queryAll, form.isConnected ? document : form.getRootNode(), "*").filter((e) => isListed(e) && formOf(e) === form);
const disabledNow = (e) => { if (e.hasAttribute("disabled")) return true; for (let p = e.parentElement; p; p = p.parentElement) if (p.localName === "fieldset" && p.hasAttribute("disabled")) { const l = firstOf(p, "legend"); if (!l?.contains(e)) return true; } return false; };
class HTMLFormControlsCollection extends HTMLCollection { namedItem(n) { n = str(n); const l = itemsOf(this).filter((e) => e.id === n || e.getAttribute("name") === n); if (l.length < 2) return l[0] ?? null; const r = Object.create(RadioNodeList.prototype); of(r).items = l; return new Proxy(r, liveTraps); } }
expose(HTMLFormControlsCollection);
element("form", class HTMLFormElement extends HTMLElement {
  get elements() { return of(this).controls ??= collection(() => controlsOf(this).filter((e) => e.type !== "image"), HTMLFormControlsCollection.prototype); }
  get length() { return this.elements.length; }
  get action() { const v = this.getAttribute("action"); return v ? $.url(v, baseOf(this.ownerDocument), this.ownerDocument.characterSet)?.[0] ?? v : document.URL; } set action(v) { this.setAttribute("action", v); }
  get method() { const v = lower(this.getAttribute("method") ?? ""); return v === "post" || v === "dialog" ? v : "get"; } set method(v) { this.setAttribute("method", v); }
  get enctype() { const v = lower(this.getAttribute("enctype") ?? ""); return v === "multipart/form-data" || v === "text/plain" ? v : "application/x-www-form-urlencoded"; } set enctype(v) { this.setAttribute("enctype", v); }
  get encoding() { return this.enctype; } set encoding(v) { this.enctype = v; }
  submit() { sendForm(this, null); }
  requestSubmit(by = null) { if (by !== null && formOf(by) !== this) oops("NotFoundError", "The button is not in this form."); submitForm(this, by); }
  reset() { resetForm(this); }
  checkValidity() { return controlsOf(this).filter((e) => e.checkValidity && !e.checkValidity()).length === 0; }
  reportValidity() { return this.checkValidity(); }
}, { tokens: "relList=rel", text: "rel name target acceptCharset=accept-charset autocomplete", flag: "noValidate" });
const formTraps = { get(o, k) { if (typeof k === "string" && !(k in o)) { const i = indexOf(k); if (i >= 0) return o.elements[i]; return o.elements.namedItem(k) ?? undefined; } return Reflect.get(o, k, o); } };
$.hide(HTMLFormElement.prototype, Symbol.iterator, function () { return [...this.elements][Symbol.iterator](); }, 5);

const validity = (e) => {
  const s = of(e), v = e.value ?? "", type = e.localName === "input" ? e.type : e.localName, off = !e.willValidate;
  const has = (n) => e.getAttribute(n), num = (n) => parseFloat(has(n));
  const typed = v !== "" && !off;
  const texty = /^(text|search|url|tel|email|password|textarea)$/.test(type), number = /^(number|range)$/.test(type);
  const r = {
    valueMissing: !off && e.hasAttribute("required") && (type === "checkbox" ? !e.checked : type === "radio" ? !radiosOf(e).some((x) => x.checked) : type === "file" ? e.files.length === 0 : v === ""),
    typeMismatch: typed && (type === "email" ? !/^[\w.!#$%&'*+\/=?^`{|}~-]+@[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?(?:\.[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?)*$/i.test(v) : type === "url" ? !URL.canParse(v) : false),
    patternMismatch: typed && texty && has("pattern") !== null && (() => { try { return !new RegExp(`^(?:${has("pattern")})$`, "v").test(v); } catch { return false; } })(),
    tooLong: typed && texty && !!s.edited && num("maxlength") >= 0 && v.length > num("maxlength"), tooShort: typed && texty && !!s.edited && num("minlength") >= 0 && v.length < num("minlength"),
    rangeUnderflow: typed && number && +v < num("min"), rangeOverflow: typed && number && +v > num("max"),
    stepMismatch: typed && type === "number" && has("step") !== "any" && (() => { const step = num("step") > 0 ? num("step") : 1, off_ = (+v - (num("min") || 0)) / step; return Math.abs(off_ - Math.round(off_)) > 1e-7; })(),
    badInput: false, customError: !!s.custom_,
  };
  r.valid = !Object.values(r).some((x) => x);
  return Object.assign(Object.create(ValidityState.prototype), r);
};
class ValidityState { }
expose(ValidityState);
const control = {
  get form() { return formOf(this); },
  get labels() { return nodeList(this.id || this.closest("label") ? $.call($.queryAll, this.getRootNode(), "label").filter((l) => l.control === this) : []); },
  get validity() { return validity(this); },
  get validationMessage() { const s = of(this), v = validity(this); return v.valid ? "" : s.custom_ || (v.valueMissing ? "Please fill out this field." : v.typeMismatch ? "Please enter a valid value." : v.patternMismatch ? "Please match the requested format." : "The value is not allowed."); },
  get willValidate() { return !disabledNow(this) && !(this.hasAttribute("readonly") && this.localName !== "select") && !/^(hidden|reset|button|output|fieldset)$/.test(this.type); },
  checkValidity() { if (!this.willValidate || validity(this).valid) return true; fire(this, "invalid", { cancelable: true }); return false; },
  reportValidity() { return this.checkValidity(); },
  setCustomValidity(m) { of(this).custom_ = m = str(m); $.call($.flag, this, "invalid", m !== ""); },
};
const selection = {
  get selectionStart() { return caret(this)[0]; }, set selectionStart(v) { const c = caret(this); this.setSelectionRange(v, Math.max(v, c[1])); },
  get selectionEnd() { return caret(this)[1]; }, set selectionEnd(v) { this.setSelectionRange(Math.min(caret(this)[0], v), v); },
  get selectionDirection() { return of(this).direction ?? "none"; }, set selectionDirection(v) { of(this).direction = v; },
  setSelectionRange(a, b, direction = "none") { const n = this.value.length; b = Math.min(b >>> 0, n); of(this).caret = [Math.min(a >>> 0, b), b]; of(this).direction = direction; showCaret(this); },
  setRangeText(t, a = undefined, b = undefined, mode = "preserve") { const c = caret(this), v = this.value; a = a ?? c[0]; b = b ?? c[1]; this.value = v.slice(0, a) + t + v.slice(b); if (mode === "select") this.setSelectionRange(a, a + t.length); else if (mode === "end") this.setSelectionRange(a + t.length, a + t.length); else this.setSelectionRange(c[0], c[1]); },
  select() { this.setSelectionRange(0, this.value.length); fire(this, "select", { bubbles: true }); },
};
const caret = (e) => { const n = e.value.length, c = of(e).caret ?? [n, n]; return [Math.min(c[0], n), Math.min(c[1], n)]; };
const showCaret = (e) => { if (focused === e) $.caret(e, ...caret(e)); };
const inputTypes = new Set("hidden text search tel url email password date month week time datetime-local number range color checkbox radio file submit image reset button".split(" "));
const cleaned = (e, v) => { switch (e.type) { case "text": case "search": case "tel": case "password": return v.replace(/[\r\n]/g, ""); case "url": case "email": return v.replace(/[\r\n]/g, "").trim(); case "number": return /^-?(\d+(\.\d+)?|\.\d+)(e[-+]?\d+)?$/i.test(v) ? v : ""; case "range": { let n = parseFloat(v); const lo = parseFloat(e.min) || 0, hi = e.max === "" || Number.isNaN(parseFloat(e.max)) ? 100 : parseFloat(e.max); if (Number.isNaN(n)) n = lo + (hi - lo) / 2; return str(Math.min(Math.max(n, lo), Math.max(hi, lo))); } case "color": return /^#[0-9a-f]{6}$/i.test(v) ? lower(v) : "#000000"; case "date": return /^\d{4,}-\d\d-\d\d$/.test(v) ? v : ""; case "month": return /^\d{4,}-\d\d$/.test(v) ? v : ""; case "time": return /^\d\d:\d\d(:\d\d(\.\d{1,3})?)?$/.test(v) ? v : ""; default: return v; } };
const valueMode = (t) => /^(checkbox|radio)$/.test(t) ? "on" : /^(hidden|submit|image|reset|button)$/.test(t) ? "plain" : t === "file" ? "file" : "value";
element("input", class HTMLInputElement extends HTMLElement {
  get type() { const t = lower($.call($.aGet, this, "type") ?? "text"); return inputTypes.has(t) ? t : "text"; } set type(v) { this.setAttribute("type", v); }
  get value() { switch (valueMode(this.type)) { case "on": return this.getAttribute("value") ?? "on"; case "plain": return this.getAttribute("value") ?? ""; case "file": return this.files.length ? "C:\\fakepath\\" + this.files[0].name : ""; } return cleaned(this, $.call($.value, this)); }
  set value(v) { v = v === null ? "" : str(v); switch (valueMode(this.type)) { case "on": case "plain": this.setAttribute("value", v); return; case "file": if (v !== "") oops("InvalidStateError", "A file field can only be emptied."); of(this).files = undefined; return; } const old = this.value; v = cleaned(this, v); $.call($.setValue, this, v); if (old !== v) { of(this).caret = undefined; showCaret(this); } }
  get defaultValue() { return this.getAttribute("value") ?? ""; } set defaultValue(v) { this.setAttribute("value", v); }
  get checked() { return $.call($.checked, this); } set checked(v) { $.call($.setChecked, this, !!v); of(this).mixed = of(this).mixed; if (v && this.type === "radio") quietRadios(this); }
  get indeterminate() { return !!of(this).mixed; } set indeterminate(v) { of(this).mixed = !!v; $.call($.flag, this, "mixed", !!v); }
  get valueAsNumber() { const t = this.type; return t === "number" || t === "range" ? parseFloat(this.value) : /^(date|month|time|datetime-local)$/.test(t) && this.value ? (t === "time" ? Date.parse("1970-01-01T" + this.value + "Z") : Date.parse(this.value + (t === "datetime-local" ? "Z" : ""))) : NaN; } set valueAsNumber(v) { const t = this.type; this.value = Number.isNaN(v) ? "" : t === "date" ? new Date(v).toISOString().slice(0, 10) : str(v); }
  get valueAsDate() { return this.type === "date" && this.value ? new Date(this.value) : null; } set valueAsDate(d) { this.value = d ? d.toISOString().slice(0, 10) : ""; }
  get files() { return this.type === "file" ? of(this).files ??= Object.assign(Object.create(FileList.prototype), { length: 0 }) : null; } set files(v) { of(this).files = v; }
  get list() { const id = this.getAttribute("list"); return id ? this.getRootNode().getElementById?.(id) ?? null : null; }
  get width() { return Math.round($.call($.rects, this)[2]); } set width(v) { this.setAttribute("width", v); } get height() { return Math.round($.call($.rects, this)[3]); } set height(v) { this.setAttribute("height", v); }
  stepUp(n = 1) { stepBy(this, n); } stepDown(n = 1) { stepBy(this, -n); }
  showPicker() { }
}, { text: "accept alt autocomplete dirName formEnctype formMethod formTarget max min name pattern placeholder step align useMap", link: "src formAction", flag: "defaultChecked=checked disabled multiple readOnly required formNoValidate", number: "size=size=20 maxLength=maxlength=-1 minLength=minlength=-1" });
const stepBy = (e, n) => { const step = parseFloat(e.step) > 0 ? parseFloat(e.step) : 1; let v = (parseFloat(e.value) || 0) + n * step; if (e.min !== "" && v < +e.min) v = +e.min; if (e.max !== "" && v > +e.max) v = +e.max; e.value = str(+v.toFixed(10)); };
const radiosOf = (e) => e.name ? $.call($.queryAll, e.getRootNode(), "input").filter((x) => x.type === "radio" && x.name === e.name && formOf(x) === formOf(e)) : [e];
const quietRadios = (e) => { for (const x of radiosOf(e)) if (x !== e && $.call($.checked, x)) $.call($.setChecked, x, false); };
element("textarea", class HTMLTextAreaElement extends HTMLElement {
  get type() { return "textarea"; }
  get value() { return $.call($.value, this).replace(/\r\n?/g, "\n"); } set value(v) { $.call($.setValue, this, v === null ? "" : str(v)); of(this).caret = undefined; showCaret(this); }
  get defaultValue() { return this.textContent; } set defaultValue(v) { this.textContent = v; }
  get textLength() { return this.value.length; }
}, { text: "autocomplete dirName name placeholder wrap", flag: "disabled readOnly required", number: "cols=cols=20 rows=rows=2 maxLength=maxlength=-1 minLength=minlength=-1" });
element("button", class HTMLButtonElement extends HTMLElement { get type() { const t = lower(this.getAttribute("type") ?? ""); return t === "reset" || t === "button" ? t : "submit"; } set type(v) { this.setAttribute("type", v); } }, { text: "name value formEnctype formMethod formTarget", link: "formAction", flag: "disabled formNoValidate" });
const optionsOf = (e) => $.call($.queryAll, e, "option");
/** Makes sure that a single choice has exactly one option chosen. */
const settleSelect = (e) => { if (e.multiple) return; const l = optionsOf(e), on = l.filter((o) => $.call($.checked, o)); if (on.length > 1) for (const o of on.slice(0, -1)) $.call($.setChecked, o, false); };
element("select", class HTMLSelectElement extends HTMLElement {
  get type() { return this.multiple ? "select-multiple" : "select-one"; }
  get options() { const s = of(this); if (!s.options) { s.options = collection(() => optionsOf(this), HTMLOptionsCollection.prototype); const inner = s.options; own.set(inner, own.get(inner) ?? {}); } optionLists.set(s.options, this); return s.options; }
  get length() { return optionsOf(this).length; } set length(n) { const l = optionsOf(this); for (let i = l.length - 1; i >= n; i--) l[i].remove(); for (let i = l.length; i < n; i++) this.append(document.createElement("option")); }
  item(i) { return optionsOf(this)[i >>> 0] ?? null; } namedItem(n) { return optionsOf(this).find((o) => o.id === n || o.getAttribute("name") === n) ?? null; }
  add(e, before = null) { if (typeof before === "number") before = optionsOf(this)[before] ?? null; insert(before?.parentNode ?? this, e, before); }
  remove(i = undefined) { if (i === undefined) remove(this); else optionsOf(this)[i]?.remove(); }
  get selectedOptions() { return collection(() => optionsOf(this).filter((o) => o.selected)); }
  get selectedIndex() { settleSelect(this); const l = optionsOf(this), i = l.findIndex((o) => $.call($.checked, o)); return i >= 0 || this.multiple || this.size > 1 || of(this).none ? i : l.findIndex((o) => !o.disabled); }
  set selectedIndex(i) { of(this).none = i < 0; optionsOf(this).forEach((o, k) => $.call($.setChecked, o, k === i)); }
  get value() { const o = optionsOf(this)[this.selectedIndex]; return o ? o.value : ""; }
  set value(v) { v = str(v); const l = optionsOf(this); this.selectedIndex = l.findIndex((o) => o.value === v); }
}, { text: "name autocomplete", flag: "disabled multiple required", number: "size" });
const optionLists = new WeakMap();
element("option", class HTMLOptionElement extends HTMLElement {
  get value() { return this.getAttribute("value") ?? this.text; } set value(v) { this.setAttribute("value", v); }
  get text() { return this.textContent.replace(/[\t\n\f\r ]+/g, " ").trim(); } set text(v) { this.textContent = v; }
  get label() { return this.getAttribute("label") || this.text; } set label(v) { this.setAttribute("label", v); }
  get selected() { const s = this.closest("select"); return s && !s.multiple ? optionsOf(s)[s.selectedIndex] === this : $.call($.checked, this); }
  set selected(v) { const s = this.closest("select"); if (s && !s.multiple) { if (v) for (const o of optionsOf(s)) if (o !== this) $.call($.setChecked, o, false); of(s).none = false; } $.call($.setChecked, this, !!v); }
  get index() { const s = this.closest("select"); return s ? optionsOf(s).indexOf(this) : 0; }
  get form() { const s = this.closest("select"); return s ? formOf(s) : null; }
}, { flag: "defaultSelected=selected disabled" });
const Option = function Option(text = "", value = undefined, defaultSelected = false, selected = false) { const e = document.createElement("option"); if (text !== "") e.append(str(text)); if (value !== undefined) e.setAttribute("value", value); if (defaultSelected) e.setAttribute("selected", ""); $.call($.setChecked, e, !!selected); return e; };
Option.prototype = HTMLOptionElement.prototype; $.hide(window, "Option", Option, 5);
element("optgroup", class HTMLOptGroupElement extends HTMLElement { }, { text: "label", flag: "disabled" });
element("datalist", class HTMLDataListElement extends HTMLElement { get options() { return collection(() => optionsOf(this)); } });
element("fieldset", class HTMLFieldSetElement extends HTMLElement { get type() { return "fieldset"; } get elements() { return of(this).controls ??= collection(() => [...$.call($.queryAll, this, "*")].filter(isListed), HTMLFormControlsCollection.prototype); } }, { text: "name", flag: "disabled" });
element("legend", class HTMLLegendElement extends HTMLElement { get form() { const f = this.parentElement; return f?.localName === "fieldset" ? formOf(f) : null; } }, { text: "align" });
element("label", class HTMLLabelElement extends HTMLElement { get control() { const id = this.getAttribute("for"); const ok = (e) => e && (/^(button|input|meter|output|progress|select|textarea)$/.test(e.localName) && e.type !== "hidden" || own.get(e)?.custom?.formed) ? e : null; return id !== null ? ok(this.getRootNode().getElementById?.(id)) : $.call($.queryAll, this, "button, input, meter, output, progress, select, textarea").find(ok) ?? null; } get form() { return this.control ? formOf(this.control) : null; } }, { text: "htmlFor=for" });
element("output", class HTMLOutputElement extends HTMLElement { get type() { return "output"; } get value() { return this.textContent; } set value(v) { of(this).other ??= this.textContent; this.textContent = v; } get defaultValue() { return of(this).other ?? this.textContent; } set defaultValue(v) { if (of(this).other === undefined) this.textContent = v; else of(this).other = str(v); } }, { text: "name", tokens: "htmlFor=for" });
element("progress", class HTMLProgressElement extends HTMLElement { get max() { const v = parseFloat(this.getAttribute("max")); return v > 0 ? v : 1; } set max(v) { this.setAttribute("max", v); } get value() { const v = parseFloat(this.getAttribute("value")); return Math.min(Math.max(v || 0, 0), this.max); } set value(v) { this.setAttribute("value", v); } get position() { return this.hasAttribute("value") ? this.value / this.max : -1; } });
element("meter", class HTMLMeterElement extends HTMLElement { });
for (const [k, other] of [["min", () => 0], ["max", (e) => Math.max(1, e.min)], ["value", () => 0], ["low", (e) => e.min], ["high", (e) => e.max], ["optimum", (e) => (e.min + e.max) / 2]]) Object.defineProperty(HTMLMeterElement.prototype, k, { get() { const v = parseFloat(this.getAttribute(k)); return Number.isNaN(v) ? other(this) : k === "value" ? Math.min(Math.max(v, this.min), this.max) : v; }, set(v) { this.setAttribute(k, v); }, enumerable: true, configurable: true });
for (const c of [HTMLInputElement, HTMLTextAreaElement, HTMLButtonElement, HTMLSelectElement, HTMLOutputElement, HTMLFieldSetElement, HTMLObjectElement]) mix(c, control);
mix(HTMLInputElement, selection); mix(HTMLTextAreaElement, selection);
for (const c of [HTMLProgressElement, HTMLMeterElement]) Object.defineProperty(c.prototype, "labels", Object.getOwnPropertyDescriptor(control, "labels"));

/** The names and values a form sends. */
const crumbUrl = (d) => d !== document && /^https?:/.test(of(d).url ?? "") ? of(d).url : undefined;
const dirOf = (e) => e.matches(":dir(rtl)") ? "rtl" : "ltr";
const entriesOf = (form, by) => {
  const out = [];
  for (const e of controlsOf(form)) {
    if (disabledNow(e) || e.closest("datalist")) continue;
    const name = e.getAttribute("name") ?? "", t = e.type;
    if (own.get(e)?.custom?.formed) { const v = own.get(e).formValue; if (v instanceof FormData) for (const p of v) out.push(p); else if (name && v !== undefined && v !== null) out.push([name, v]); continue; }
    if (/^(submit|reset|button)$/.test(t) && e !== by || t === "image" && e !== by || (t === "checkbox" || t === "radio") && !e.checked) continue;
    if (t === "image") { const p = name ? name + "." : ""; const [x, y] = own.get(e).hitAt ?? [0, 0]; out.push([p + "x", String(x)], [p + "y", String(y)]); continue; }
    if (!name || e.localName === "object" || e.localName === "output" || e.localName === "fieldset") continue;
    if (e.localName === "select") { for (const o of optionsOf(e)) if (o.selected && !o.disabled) out.push([name, o.value]); } else if (t === "file") { if (e.files.length === 0) out.push([name, new File([], "", { type: "application/octet-stream" })]); for (const f of e.files) out.push([name, f]); } else if (t === "hidden" && name === "_charset_") out.push([name, "UTF-8"]);
    else { out.push([name, e.value]); const dir = e.getAttribute("dirname"); if (dir && (e.localName === "textarea" || /^(hidden|text|search|tel|url|email|password|submit|reset|button)$/.test(t))) out.push([dir, dirOf(e)]); }
  }
  return out;
};
const submitForm = (form, by) => {
  if (!form.isConnected) return;
  const free = form.hasAttribute("novalidate") || by?.hasAttribute("formnovalidate");
  if (!free) { const bad = controlsOf(form).filter((e) => e.checkValidity && !e.checkValidity()); if (bad.length) { setFocus(bad[0]); return; } }
  if (fire(form, "submit", { bubbles: true, cancelable: true, submitter: by }, SubmitEvent)) sendForm(form, by);
};
const formPart = (charset, v) => { let out = ""; for (const b of new Uint8Array($.charset("encode", charset, v.replace(/\r\n?|\n/g, "\r\n")))) { const c = String.fromCharCode(b); out += c === " " ? "+" : b < 128 && /[\w*.\-]/.test(c) ? c : "%" + b.toString(16).toUpperCase().padStart(2, "0"); } return out; };
const sendForm = (form, by) => {
  const pick = (a, own_) => by?.hasAttribute("form" + a) ? by.getAttribute("form" + a) : own_;
  const method = lower(pick("method", form.getAttribute("method") ?? "get"));
  if (method === "dialog") { form.closest("dialog")?.close(by?.getAttribute("value") ?? undefined); return; }
  const data = formEntries(form, by ?? undefined); if (data === null) return; const list = data.map(([k, v]) => [crlf(k), typeof v === "string" ? crlf(v) : v.name]);
  const action = $.url(pick("action", form.getAttribute("action")) || document.URL, baseOf(document), document.characterSet);
  if (!action || !mayLoad(docOf(form), "form-action", action[0], form)) return;
  const charset = form.acceptCharset.trim().split(/[\s,]+/).map((l) => $.charset("named", l)).find((n) => n) ?? docOf(form).characterSet, text = /^UTF-/.test(charset) ? new URLSearchParams(list).toString() : list.map(([k, v]) => `${formPart(charset, k)}=${formPart(charset, v)}`).join("&"), type = lower(pick("enctype", form.enctype));
  const target = pick("target", form.getAttribute("target")) ?? $.call($.query, docOf(form), "base[target]")?.getAttribute("target") ?? "";
  if (method !== "post") { const u = new URL(action[0]); u.search = text; navigate(form, target, u.href); return; }
  if (type === "multipart/form-data") { const [body, mark] = multipart(data); navigate(form, target, action[0], "POST", body, `multipart/form-data; boundary=${mark}`); return; }
  navigate(form, target, action[0], "POST", type === "text/plain" ? list.map(([k, v]) => `${k}=${v}\r\n`).join("") : text, type === "text/plain" ? type : "application/x-www-form-urlencoded");
};
const resetForm = (form) => defs.n ? reacting(() => resetNow(form)) : resetNow(form);
const resetNow = (form) => {
  if (!fire(form, "reset", { bubbles: true, cancelable: true })) return;
  for (const e of controlsOf(form)) { if (own.get(e)?.custom?.formed) react(e, "formResetCallback"); else if (e.localName === "select") for (const o of optionsOf(e)) $.call($.setChecked, o, undefined); else if (e.localName === "output") { if (of(e).other !== undefined) { e.textContent = of(e).other; of(e).other = undefined; } } else { $.call($.setValue, e, undefined); $.call($.setChecked, e, undefined); of(e).files = undefined; } of(e).edited = false; }
};

// What clicking does

const activates = (e) => { switch (e.localName) { case "a": case "area": return e.hasAttribute("href"); case "button": case "label": case "summary": return true; case "input": return e.type !== "hidden"; } return false; };
/** Changes a box right away; the answer undoes that. */
const before = (e) => {
  if (e.localName !== "input" || disabledNow(e)) return null;
  if (e.type === "checkbox") { const was = e.checked, mixed = e.indeterminate; e.checked = !was; e.indeterminate = false; return () => { e.checked = was; e.indeterminate = mixed; }; }
  if (e.type === "radio") { const was = radiosOf(e).find((x) => x.checked); if (was === e) return null; e.checked = true; return () => { e.checked = false; if (was) was.checked = true; }; }
  return null;
};
const activate = (e, ev, changed) => {
  switch (e.localName) {
    case "a": case "area": follow(e, ev); return;
    case "summary": { const d = e.parentElement; if (d?.localName === "details" && firstOf(d, "summary") === e) d.toggleAttribute("open"); return; }
    case "label": { const c = e.control; if (c && !c.contains(ev.target) && !(ev.target !== e && ev.target.closest?.("a[href], button, input, select, textarea") && e.contains(ev.target))) { if (/^(text|search|email|password|tel|url|number|textarea|select-one)$/.test(c.type)) setFocus(c); else { if (own.get(c)?.custom) setFocus(c); c.click(); } } return; }
    case "button": case "input": {
      if (disabledNow(e)) return;
      if (changed) { fire(e, "input", { bubbles: true, composed: true }); fire(e, "change", { bubbles: true }); return; }
      const f = formOf(e);
      if (e.type === "submit" || e.type === "image") { if (f) submitForm(f, e); } else if (e.type === "reset") { if (f) resetForm(f); }
      const pop = e.getAttribute("popovertarget");
      if (pop) document.getElementById(pop)?.togglePopover();
    }
  }
};
const follow = (a, ev) => {
  const p = partsOf(a);
  if (!p) return;
  if (p[1] === "javascript:") { navigate(a, a.getAttribute("target") ?? "", p[0]); return; }
  if (a.hasAttribute("download")) { $.go("download:" + p[0], "GET", "", "", false, true); return; }
  if (ev.ctrlKey || ev.metaKey) { $.go(p[0], "GET", "", "", false, true); return; }
  navigate(a, a.getAttribute("target") ?? $.call($.query, docOf(a), "base[target]")?.getAttribute("target") ?? "", p[0], "GET", "", "", /(^|\s)noreferrer(\s|$)/i.test(a.getAttribute("rel") ?? "") ? "no-referrer" : policyOf(a));
};

// Focus

let focused = null;
const canFocus = (e) => { if (disabledNow(e)) return false; switch (e.localName) { case "a": case "area": return e.hasAttribute("href"); case "input": return e.type !== "hidden"; case "button": case "select": case "textarea": case "iframe": return true; case "summary": return e.parentElement?.localName === "details"; } return e.hasAttribute("tabindex") || e.getAttribute("contenteditable") !== null && e.isContentEditable; };
const boxed = (e) => $.call($.metrics, e)[6];
/** What Tab goes through, starting from the children of a tree: slots, shadow trees and frames each have an order of their own. */
const tabScope = (kids, keep = null) => {
  const found = [];
  const walk = (e) => {
    if (e.nodeType !== 1) return;
    const r = own.get(e)?.shadow, slot = !r && e.localName === "slot" && own.get($.call($.nRoot, e))?.host, d = e.localName === "iframe" ? own.get(e)?.frame?.document : null, self = canFocus(e) && boxed(e);
    if (self || r || slot || d) {
      let t = e.hasAttribute("tabindex") ? e.tabIndex : self ? Math.max(0, e.tabIndex) : 0;
      if (t < 0 && keep && (e === keep || holds(r, keep))) t = 0;
      if (t >= 0) found.push([e, t || Infinity, found.length, r ? $.call($.nKids, r, false) : slot ? ((l) => l.length ? l : $.call($.nKids, e, false))($.call($.inSlot, e)) : d ? $.call($.nKids, d, false) : null, self && !d && !(r && of(r).delegates)]);
    }
    if (!r && !slot && !d) for (const k of $.call($.nKids, e, false)) walk(k);
  };
  for (const k of kids) walk(k);
  return found.sort((a, b) => a[1] - b[1] || a[2] - b[2]).flatMap(([e, , , inner, self]) => [...(self ? [e] : []), ...(inner ? tabScope([...inner], keep) : [])]);
};
/** What gets the focus in place of a host that passes it on. */
const delegateOf = (host, r = own.get(host)?.shadow) => {
  const seek = (n) => { for (const e of $.call($.nKids, n, false)) { if (e.nodeType !== 1) continue; if (own.get(e)?.shadow && of(own.get(e).shadow).delegates) { const d = delegateOf(e); if (d) return d; } else if (canFocus(e) && boxed(e)) return e; const d = seek(e); if (d) return d; } return null; };
  return ((a) => a && canFocus(a) ? a : null)($.call($.query, r, "[autofocus]")) ?? seek(r);
};
const setFocus = (e, o = undefined) => {
  const root = e && own.get(e)?.shadow;
  if (root && of(root).delegates) { if (focused && holds(root, focused)) return; e = delegateOf(e); if (!e) return; }
  if (e !== null && (!e.isConnected || !canFocus(e) || $.call($.style, e, "display") === "none")) return;
  if (e === focused) return;
  const old = focused;
  focused = null;
  $.focus(null);
  if (old) { if (own.get(old)?.typed) { of(old).typed = false; fire(old, "change", { bubbles: true }); } fire(old, "blur", { relatedTarget: e, composed: true }, FocusEvent); fire(old, "focusout", { relatedTarget: e, bubbles: true, composed: true }, FocusEvent); }
  if (e === null || focused !== null) return;
  focused = e;
  $.focus(e);
  if (e.setSelectionRange && valueMode(e.type) === "value") showCaret(e);
  if (!o?.preventScroll) { const r = rectOf(e); if (r.top < 0 || r.bottom > innerHeight) reveal(e, "nearest"); }
  fire(e, "focus", { relatedTarget: old, composed: true }, FocusEvent);
  fire(e, "focusin", { relatedTarget: old, bubbles: true, composed: true }, FocusEvent);
};

// Geometry

class DOMPointReadOnly {
  constructor(x = 0, y = 0, z = 0, w = 1) { Object.assign(this, { x: +x, y: +y, z: +z, w: +w }); }
  static fromPoint(p = {}) { return new this(p.x ?? 0, p.y ?? 0, p.z ?? 0, p.w ?? 1); }
  matrixTransform(m) { const t = DOMMatrix.fromMatrix(m).toFloat64Array(), v = [this.x, this.y, this.z, this.w]; return new DOMPoint(...[0, 1, 2, 3].map((r) => v.reduce((sum, n, c) => sum + n * t[c * 4 + r], 0))); }
  toJSON() { return { x: this.x, y: this.y, z: this.z, w: this.w }; }
}
class DOMPoint extends DOMPointReadOnly { }
class DOMQuad {
  constructor(...p) { const s = of(this); s.points = [0, 1, 2, 3].map((i) => DOMPoint.fromPoint(p[i] ?? {})); }
  static fromRect(r = {}) { const x = +(r.x ?? 0), y = +(r.y ?? 0), w = +(r.width ?? 0), h = +(r.height ?? 0); return new DOMQuad({ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }); }
  static fromQuad(q = {}) { return new DOMQuad(q.p1, q.p2, q.p3, q.p4); }
  get p1() { return of(this).points[0]; } get p2() { return of(this).points[1]; } get p3() { return of(this).points[2]; } get p4() { return of(this).points[3]; }
  getBounds() { const p = of(this).points, x = p.map((q) => q.x), y = p.map((q) => q.y), a = Math.min(...x), b = Math.min(...y); return new DOMRect(a, b, Math.max(...x) - a, Math.max(...y) - b); }
  toJSON() { const { p1, p2, p3, p4 } = this; return { p1, p2, p3, p4 }; }
}
const flat = { a: 0, b: 1, c: 4, d: 5, e: 12, f: 13 };
/** The sixteen numbers of each matrix, column by column. */
const cells = new WeakMap();
const still = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const times = (p, q) => { const out = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let sum = 0; for (let k = 0; k < 4; k++) sum += p[k * 4 + r] * q[c * 4 + k]; out.push(sum); } return out; };
const readMatrix = (v) => {
  if (v === undefined || v === "" || v === "none") return [...still];
  if (typeof v === "string") {
    const m = /^\s*matrix(3d)?\(([^)]*)\)\s*$/.exec(v);
    if (!m) { const box = document.createElement("div"); box.style.transform = v; if (!box.style.transform) throw new DOMException("That is not a transform.", "SyntaxError"); let out = [...still]; for (const [, name, args] of v.matchAll(/(\w+)\(([^)]*)\)/g)) { const n = args.split(",").map((x) => parseFloat(x) * (/turn/.test(x) ? 360 : /\drad/.test(x) ? 180 / Math.PI : 1)); let t = new DOMMatrix(); if (/^translate/.test(name)) t = name === "translateY" ? t.translate(0, n[0]) : name === "translateZ" ? t.translate(0, 0, n[0]) : t.translate(...n); else if (/^scale/.test(name)) t = name === "scaleY" ? t.scale(1, n[0]) : name === "scaleX" ? t.scale(n[0], 1) : t.scale(...n); else if (/^rotate/.test(name)) t = t.rotate(n[0]); else if (name === "skewX") t = t.skewX(n[0]); else if (name === "skewY") t = t.skewY(n[0]); out = times(out, cells.get(t)); } return out; }
    v = m[2].split(",").map(Number);
  }
  const n = [...v].map(Number);
  if (n.length === 16) return n;
  if (n.length !== 6) throw new TypeError("A matrix has 6 or 16 numbers.");
  const out = [...still]; Object.values(flat).forEach((at, i) => { out[at] = n[i]; }); return out;
};
class DOMMatrixReadOnly {
  constructor(v) { cells.set(this, readMatrix(v)); }
  static fromMatrix(o = {}) { if (cells.has(o)) return new this(cells.get(o)); const n = [...still]; for (const k in flat) if (o[k] !== undefined) n[flat[k]] = +o[k]; for (let i = 0; i < 16; i++) { const k = `m${(i >> 2) + 1}${(i & 3) + 1}`; if (o[k] !== undefined) n[i] = +o[k]; } return new this(n); }
  static fromFloat32Array(v) { return new this(v); } static fromFloat64Array(v) { return new this(v); }
  get is2D() { const n = cells.get(this); return [2, 3, 6, 7, 8, 9, 11, 14].every((i) => n[i] === 0) && n[10] === 1 && n[15] === 1; }
  get isIdentity() { return cells.get(this).every((n, i) => n === still[i]); }
  multiply(o) { return new DOMMatrix(times(cells.get(this), cells.get(DOMMatrix.fromMatrix(o)))); }
  translate(x = 0, y = 0, z = 0) { return this.multiply({ m41: x, m42: y, m43: z }); }
  scale(x = 1, y = x, z = 1, ox = 0, oy = 0, oz = 0) { return this.translate(ox, oy, oz).multiply({ m11: x, m22: y, m33: z }).translate(-ox, -oy, -oz); }
  scale3d(k = 1, ox = 0, oy = 0, oz = 0) { return this.scale(k, k, k, ox, oy, oz); } scaleNonUniform(x = 1, y = 1) { return this.scale(x, y); }
  rotate(x = 0, y, z) { if (y === undefined && z === undefined) { z = x; x = 0; } return this.rotateAxisAngle(0, 0, 1, z ?? 0).rotateAxisAngle(0, 1, 0, y ?? 0).rotateAxisAngle(1, 0, 0, x); }
  rotateFromVector(x = 0, y = 0) { return this.rotate(Math.atan2(y, x) * 180 / Math.PI); }
  rotateAxisAngle(x = 0, y = 0, z = 0, angle = 0) {
    const len = Math.hypot(x, y, z); if (!len || !angle) return new DOMMatrix(cells.get(this));
    x /= len; y /= len; z /= len; const s = Math.sin(angle * Math.PI / 180), c = Math.cos(angle * Math.PI / 180), k = 1 - c;
    return this.multiply({ m11: x * x * k + c, m12: x * y * k + z * s, m13: x * z * k - y * s, m21: x * y * k - z * s, m22: y * y * k + c, m23: y * z * k + x * s, m31: x * z * k + y * s, m32: y * z * k - x * s, m33: z * z * k + c });
  }
  skewX(a = 0) { return this.multiply({ c: Math.tan(a * Math.PI / 180) }); } skewY(a = 0) { return this.multiply({ b: Math.tan(a * Math.PI / 180) }); }
  flipX() { return this.multiply({ a: -1 }); } flipY() { return this.multiply({ d: -1 }); }
  inverse() {
    const a = [0, 1, 2, 3].map((r) => [...[0, 1, 2, 3].map((c) => cells.get(this)[c * 4 + r]), ...[0, 1, 2, 3].map((c) => +(c === r))]);
    for (let i = 0; i < 4; i++) {
      let p = i; for (let r = i; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
      if (!a[p][i]) return new DOMMatrix(Array(16).fill(NaN));
      [a[i], a[p]] = [a[p], a[i]]; const d = a[i][i]; a[i] = a[i].map((v) => v / d);
      for (let r = 0; r < 4; r++) if (r !== i) { const k = a[r][i]; a[r] = a[r].map((v, c) => v - k * a[i][c]); }
    }
    return new DOMMatrix(Array.from({ length: 16 }, (_, i) => a[i & 3][4 + (i >> 2)]));
  }
  transformPoint(p = {}) { return DOMPoint.fromPoint(p).matrixTransform(this); }
  toFloat64Array() { return new Float64Array(cells.get(this)); } toFloat32Array() { return new Float32Array(cells.get(this)); }
  toString() { const n = cells.get(this); return this.is2D ? `matrix(${Object.values(flat).map((i) => n[i]).join(", ")})` : `matrix3d(${n.join(", ")})`; }
  toJSON() { const out = {}; for (const k in flat) out[k] = this[k]; for (let i = 0; i < 16; i++) { const k = `m${(i >> 2) + 1}${(i & 3) + 1}`; out[k] = this[k]; } out.is2D = this.is2D; out.isIdentity = this.isIdentity; return out; }
}
class DOMMatrix extends DOMMatrixReadOnly {
  setMatrixValue(v) { cells.set(this, readMatrix(v)); return this; }
  invertSelf() { cells.set(this, cells.get(this.inverse())); return this; }
  preMultiplySelf(o) { cells.set(this, cells.get(DOMMatrix.fromMatrix(o).multiply(this))); return this; }
}
for (const n of ["multiply", "translate", "scale", "scale3d", "rotate", "rotateFromVector", "rotateAxisAngle", "skewX", "skewY"]) Object.defineProperty(DOMMatrix.prototype, `${n}Self`, { value(...a) { cells.set(this, cells.get(this[n](...a))); return this; }, writable: true, configurable: true, enumerable: true });
for (let i = 0; i < 16; i++) for (const k of [`m${(i >> 2) + 1}${(i & 3) + 1}`, ...Object.keys(flat).filter((f) => flat[f] === i)]) { const get = function () { return cells.get(this)[i]; }; Object.defineProperty(DOMMatrixReadOnly.prototype, k, { get, enumerable: true, configurable: true }); Object.defineProperty(DOMMatrix.prototype, k, { get, set(v) { cells.get(this)[i] = +v; }, enumerable: true, configurable: true }); }
expose(DOMPointReadOnly, DOMPoint, DOMMatrixReadOnly, DOMMatrix, DOMQuad);
$.hide(window, "WebKitCSSMatrix", DOMMatrix, 5); $.hide(window, "SVGMatrix", DOMMatrix, 5); $.hide(window, "SVGPoint", DOMPoint, 5);

// SVG

class SVGElement extends Element {
  get dataset() { return dataOf(this); }
  get className() { const e = this; return { get baseVal() { return e.getAttribute("class") ?? ""; }, set baseVal(v) { e.setAttribute("class", v); }, get animVal() { return this.baseVal; }, toString() { return this.baseVal; } }; } set className(v) { }
  get ownerSVGElement() { return this.parentElement?.closest("svg") ?? null; } get viewportElement() { return this.ownerSVGElement; }
  get tabIndex() { return parseInt(this.getAttribute("tabindex")) || -1; } set tabIndex(v) { this.setAttribute("tabindex", v); }
  focus() { } blur() { }
}
mix(SVGElement, inlineStyle); handlers(SVGElement.prototype, globalEvents);
/** The numbers behind `x`, `width` and the like, as SVG wraps them. */
const measured = (e, name) => { const get = () => parseFloat(e.getAttribute(name)) || 0; const one = { get value() { return get(); }, set value(v) { e.setAttribute(name, v); }, get valueInSpecifiedUnits() { return get(); }, get valueAsString() { return e.getAttribute(name) ?? "0"; }, unitType: 1 }; return { baseVal: one, animVal: one }; };
const measures = (c, names) => { for (const n of names.split(" ")) Object.defineProperty(c.prototype, n, { get() { return measured(this, n); }, enumerable: true, configurable: true }); };
class SVGGraphicsElement extends SVGElement {
  getBBox() { const [x, y, w, h] = $.call($.vectorBox, this); return new DOMRect(x, y, w, h); }
  getScreenCTM() { const r = rectOf(this.ownerSVGElement ?? this); const v = (this.ownerSVGElement ?? this).getAttribute("viewBox")?.trim().split(/[\s,]+/).map(Number); const k = v?.length === 4 && v[2] > 0 && v[3] > 0 ? Math.min(r.width / v[2], r.height / v[3]) : 1; return new DOMMatrix([k, 0, 0, k, r.x - (v?.[0] || 0) * k, r.y - (v?.[1] || 0) * k]); }
  getCTM() { const m = this.getScreenCTM(), r = rectOf(this.ownerSVGElement ?? this); return new DOMMatrix([m.a, m.b, m.c, m.d, m.e - r.x, m.f - r.y]); }
}
class SVGSVGElement extends SVGGraphicsElement {
  createSVGPoint() { return new DOMPoint(); } createSVGMatrix() { return new DOMMatrix(); }
  getElementById(id) { return $.call($.byId, this, str(id)); }
  get viewBox() { const v = (this.getAttribute("viewBox") ?? "0 0 0 0").trim().split(/[\s,]+/).map(Number); const r = new DOMRect(...v); return { baseVal: r, animVal: r }; }
}
class SVGGeometryElement extends SVGGraphicsElement { getTotalLength() { return $.call($.vectorAt, this, -1)[0]; } getPointAtLength(n) { const [x, y] = $.call($.vectorAt, this, Math.max(+n || 0, 0)); return new DOMPoint(x, y); } }
expose(SVGElement, SVGGraphicsElement, SVGSVGElement, SVGGeometryElement);
measures(SVGSVGElement, "x y width height");
/** The classes that add nothing of their own but a name, by the tags they stand for. */
const shapes = {};
const shapeClasses = (up, list) => { for (const name of list.split(" ")) { const c = class extends up { }; Object.defineProperty(c, "name", { value: `SVG${name[0].toUpperCase()}${name.slice(1)}Element` }); expose(c); shapes[`svg:${name}`] = c.prototype; } };
shapeClasses(SVGGeometryElement, "path rect circle ellipse line polyline polygon");
shapeClasses(SVGGraphicsElement, "a defs foreignObject g image switch symbol text use");
shapeClasses(SVGElement, "animate animateMotion animateTransform clipPath desc filter linearGradient marker mask metadata pattern radialGradient script set stop style title view");
measures(shapes["svg:rect"].constructor, "x y width height rx ry"); measures(shapes["svg:circle"].constructor, "cx cy r"); measures(shapes["svg:ellipse"].constructor, "cx cy rx ry"); measures(shapes["svg:line"].constructor, "x1 y1 x2 y2"); measures(shapes["svg:image"].constructor, "x y width height"); measures(shapes["svg:use"].constructor, "x y width height");
shapes["svg:tspan"] = shapes["svg:text"];
const plainTags = "abbr acronym address article aside b basefont bdi bdo bgsound big center cite code dd dfn dt em figcaption figure footer header hgroup i kbd main mark nav nobr noembed noframes noscript plaintext rb rp rt rtc ruby s samp search section small strike strong sub summary sup tt u var wbr";
for (const n of plainTags.split(" ")) tags[n] = HTMLElement.prototype;
$.protos({ ...tags, image: HTMLUnknownElement.prototype, "#htmlelement": HTMLElement.prototype, "#html": HTMLUnknownElement.prototype, "#element": Element.prototype, "#math": Element.prototype, "#svg": SVGElement.prototype, "svg:svg": SVGSVGElement.prototype, ...shapes, "#text": Text.prototype, "#comment": Comment.prototype, "#pi": ProcessingInstruction.prototype, "#fragment": DocumentFragment.prototype, "#doctype": DocumentType.prototype });

// Ranges and walkers

/** Whether a page has ever made a range; until then nothing has to be kept up. */
let ranged = false;
/** Where a range starts and ends. Each node knows, weakly, the ranges that have an end in it. */
class Ends {
  constructor() { this.ref = new WeakRef(this); this.a = this.b = null; this.startAt = this.endAt = 0; }
  get start() { return this.a; } set start(n) { const old = this.a; this.a = n; this.move(old, n); }
  get end() { return this.b; } set end(n) { const old = this.b; this.b = n; this.move(old, n); }
  move(old, n) { if (old === n) return; (of(n).ends ??= new Set()).add(this.ref); if (old && this.a !== old && this.b !== old) of(old).ends?.delete(this.ref); }
}
const endsIn = (n) => { const all = own.get(n)?.ends; if (!all || !all.size) return []; const out = []; for (const w of all) { const s = w.deref(); if (s) out.push(s); else all.delete(w); } return out; };
const childIndex = (n) => { let i = 0; for (let k = n.previousSibling; k; k = k.previousSibling) i++; return i; };
const lengthOf = (n) => n.nodeType === 10 ? 0 : n.nodeType === 3 || n.nodeType === 4 || n.nodeType === 7 || n.nodeType === 8 ? n.length : $.call($.nKids, n, false).length;
/** Where one point lies to another: -1 before, 0 the same, 1 after. */
const comparePoints = (a, i, b, j) => {
  if (a === b) return i < j ? -1 : i > j ? 1 : 0;
  const p = $.call($.nOrder, a, b);
  if (p & 2) return -comparePoints(b, j, a, i);
  if (p & 16) { let k = b; while (k.parentNode !== a) k = k.parentNode; if (childIndex(k) < i) return 1; }
  return -1;
};
const rangeInserted = (parent, before, n) => { const all = endsIn(parent); if (!all.length) return; const i = before ? childIndex(before) : -1; if (i < 0) return; for (const s of all) for (const k of ["startAt", "endAt"]) if ((k === "startAt" ? s.start : s.end) === parent && s[k] > i) s[k] += n; };
const rangeRemoved = (n, parent) => {
  let i = -1;
  const walk = (x) => { for (const s of endsIn(x)) { if (i < 0) i = childIndex(n); if (s.start === x) { s.start = parent; s.startAt = i; } if (s.end === x) { s.end = parent; s.endAt = i; } } for (let k = $.call($.nFirst, x); k; k = $.call($.nNext, k)) walk(k); };
  for (const s of endsIn(parent)) { if (i < 0) i = childIndex(n); if (s.start === parent && s.startAt > i) s.startAt--; if (s.end === parent && s.endAt > i) s.endAt--; }
  walk(n);
};
const rangeData = (n, at, count, more) => { for (const s of endsIn(n)) for (const k of ["startAt", "endAt"]) if ((k === "startAt" ? s.start : s.end) === n) { const o = s[k]; if (o > at && o <= at + count) s[k] = at; else if (o > at + count) s[k] = o + more - count; } };
const rangeSplit = (n, at, made, p, i) => { for (const s of endsIn(n)) for (const k of ["start", "end"]) if (s[k] === n && s[k + "At"] > at) { s[k] = made; s[k + "At"] -= at; } if (p) for (const s of endsIn(p)) for (const k of ["start", "end"]) if (s[k] === p && s[k + "At"] === i + 1) s[k + "At"]++; };
/** Joins the ends in a text that is about to go into the one before it, which had `length` units. */
const rangeJoin = (from, to, length) => { const p = $.call($.nParent, from), i = childIndex(from); for (const s of endsIn(from)) for (const k of ["start", "end"]) if (s[k] === from) { s[k] = to; s[k + "At"] += length; } for (const s of endsIn(p)) for (const k of ["start", "end"]) if (s[k] === p && s[k + "At"] === i) { s[k] = to; s[k + "At"] = length; } };
class AbstractRange { get startContainer() { return of(this).start; } get startOffset() { return of(this).startAt; } get endContainer() { return of(this).end; } get endOffset() { return of(this).endAt; } get collapsed() { const s = of(this); return s.start === s.end && s.startAt === s.endAt; } }
class StaticRange extends AbstractRange { constructor(o) { super(); Object.assign(of(this), { start: o.startContainer, startAt: o.startOffset, end: o.endContainer, endAt: o.endOffset }); } }
class Range extends AbstractRange {
  constructor() { super(); ranged = true; const s = new Ends(); own.set(this, s); s.start = s.end = document; }
  get commonAncestorContainer() { const s = of(this); let n = s.start; while (!$.call($.nContains, n, s.end)) n = n.parentNode; return n; }
  setStart(n, i) { boundary(this, "start", nodeArg(n), i >>> 0); } setEnd(n, i) { boundary(this, "end", nodeArg(n), i >>> 0); }
  setStartBefore(n) { this.setStart(parentNeeded(n), childIndex(n)); } setStartAfter(n) { this.setStart(parentNeeded(n), childIndex(n) + 1); }
  setEndBefore(n) { this.setEnd(parentNeeded(n), childIndex(n)); } setEndAfter(n) { this.setEnd(parentNeeded(n), childIndex(n) + 1); }
  collapse(start = false) { const s = of(this); if (start) { s.end = s.start; s.endAt = s.startAt; } else { s.start = s.end; s.startAt = s.endAt; } }
  selectNode(n) { const p = parentNeeded(nodeArg(n)), i = childIndex(n); this.setStart(p, i); this.setEnd(p, i + 1); }
  selectNodeContents(n) { nodeArg(n); if (n.nodeType === 10) oops("InvalidNodeTypeError", "A doctype has no contents."); Object.assign(of(this), { start: n, startAt: 0, end: n, endAt: lengthOf(n) }); }
  compareBoundaryPoints(how, r) { need(arguments, 2, "compareBoundaryPoints"); how = how & 0xffff; if (!(r instanceof Range)) throw new TypeError("The argument is not a Range"); const a = of(this), b = of(r); if (how !== 0 && how !== 1 && how !== 2 && how !== 3) oops("NotSupportedError", "There is no such comparison."); if (a.start.getRootNode() !== b.start.getRootNode()) oops("WrongDocumentError", "The ranges are in different trees."); return how === 0 ? comparePoints(a.start, a.startAt, b.start, b.startAt) : how === 1 ? comparePoints(a.end, a.endAt, b.start, b.startAt) : how === 2 ? comparePoints(a.end, a.endAt, b.end, b.endAt) : comparePoints(a.start, a.startAt, b.end, b.endAt); }
  comparePoint(n, i) { nodeArg(n); i >>>= 0; const s = of(this); if (n.getRootNode() !== s.start.getRootNode()) oops("WrongDocumentError", "The node is in another tree."); if (n.nodeType === 10) oops("InvalidNodeTypeError", "A doctype has no points."); if (i > lengthOf(n)) oops("IndexSizeError", "The offset is past the end."); return comparePoints(n, i, s.start, s.startAt) < 0 ? -1 : comparePoints(n, i, s.end, s.endAt) > 0 ? 1 : 0; }
  isPointInRange(n, i) { nodeArg(n); i >>>= 0; if (n.getRootNode() !== of(this).start.getRootNode()) return false; return this.comparePoint(n, i) === 0; }
  intersectsNode(n) { nodeArg(n); const s = of(this); if (n.getRootNode() !== s.start.getRootNode()) return false; const p = n.parentNode; if (!p) return true; const i = childIndex(n); return comparePoints(p, i, s.end, s.endAt) < 0 && comparePoints(p, i + 1, s.start, s.startAt) > 0; }
  deleteContents() { cutRange(this, false); } extractContents() { return cutRange(this, true); }
  cloneContents() { return copyRange(of(this)); }
  insertNode(n) { nodeArg(n); const s = of(this); let at = s.start, p; if (at.nodeType === 7 || at.nodeType === 8 || (at.nodeType === 3 || at.nodeType === 4) && !at.parentNode || at === n) oops("HierarchyRequestError", "Nothing can be inserted here."); let next; if (at.nodeType === 3 || at.nodeType === 4) { p = at.parentNode; check(p, n, at, false); next = at.splitText(s.startAt); } else { p = at; next = $.call($.nKids, at, false)[s.startAt] ?? null; check(p, n, next, false); } if (n === next) next = next.nextSibling; if (n.parentNode) remove(n); const i = next ? childIndex(next) : lengthOf(p), many = n.nodeType === 11 ? lengthOf(n) : 1, closed = this.collapsed; insert(p, n, next); if (closed) this.setEnd(p, i + many); }
  surroundContents(n) { const s = of(this); const c = this.commonAncestorContainer; for (const [k] of [[s.start], [s.end]]) for (let a = k; a !== c; a = a.parentNode) if (a.nodeType !== 3 && a.nodeType !== 4) oops("InvalidStateError", "The range splits an element."); if (n.nodeType === 9 || n.nodeType === 10 || n.nodeType === 11) oops("InvalidNodeTypeError", "This node can't surround anything."); const f = this.extractContents(); while (n.firstChild) n.firstChild.remove(); this.insertNode(n); n.append(f); this.selectNode(n); }
  cloneRange() { const r = new Range(); const s = of(this); Object.assign(of(r), { start: s.start, startAt: s.startAt, end: s.end, endAt: s.endAt }); return r; }
  detach() { }
  toString() { const s = of(this); if (s.start === s.end && (s.start.nodeType === 3 || s.start.nodeType === 4)) return s.start.data.slice(s.startAt, s.endAt); let out = s.start.nodeType === 3 || s.start.nodeType === 4 ? s.start.data.slice(s.startAt) : ""; const w = document.createTreeWalker(this.commonAncestorContainer, 12); for (let n = w.nextNode(); n; n = w.nextNode()) if (n !== s.start && n !== s.end && comparePoints(n, 0, s.start, s.startAt) >= 0 && comparePoints(n, n.length, s.end, s.endAt) <= 0) out += n.data; return s.end.nodeType === 3 || s.end.nodeType === 4 ? out + s.end.data.slice(0, s.endAt) : out; }
  createContextualFragment(text) { let c = of(this).start; if (c.nodeType !== 1) c = c.parentElement; if (!c || c.localName === "html") c = document.createElement("body"); return $.call($.nParse, c, str(text)); }
  getBoundingClientRect() { const s = of(this), e = s.start.nodeType === 1 ? s.start : s.start.parentElement; return e ? rectOf(e) : new DOMRect(); }
  getClientRects() { return [this.getBoundingClientRect()]; }
}
constants(Range, { START_TO_START: 0, START_TO_END: 1, END_TO_END: 2, END_TO_START: 3 });
const parentNeeded = (n) => { nodeArg(n); if (!n.parentNode) oops("InvalidNodeTypeError", "The node has no parent."); return n.parentNode; };
const boundary = (r, which, n, i) => {
  if (n.nodeType === 10) oops("InvalidNodeTypeError", "A doctype has no points.");
  if (i > lengthOf(n)) oops("IndexSizeError", "The offset is past the end.");
  const s = of(r), other = which === "start" ? "end" : "start";
  s[which] = n; s[which + "At"] = i;
  if (n.getRootNode() !== s[other].getRootNode() || (which === "start" ? comparePoints(n, i, s.end, s.endAt) > 0 : comparePoints(n, i, s.start, s.startAt) < 0)) { s[other] = n; s[other + "At"] = i; }
};
const copyRange = (s) => {
  const f = s.start.ownerDocument?.createDocumentFragment() ?? document.createDocumentFragment();
  if (s.start === s.end && s.startAt === s.endAt) return f;
  const text = (n) => n.nodeType === 3 || n.nodeType === 4 || n.nodeType === 7 || n.nodeType === 8;
  if (s.start === s.end && text(s.start)) { const c = copy(s.start, false); c.data = s.start.data.slice(s.startAt, s.endAt); f.append(c); return f; }
  let c = s.start; while (!$.call($.nContains, c, s.end)) c = c.parentNode;
  for (const k of $.call($.nKids, c, false)) {
    const i = childIndex(k);
    if (comparePoints(c, i + 1, s.start, s.startAt) <= 0 || comparePoints(c, i, s.end, s.endAt) >= 0) continue;
    const first = $.call($.nContains, k, s.start), last = $.call($.nContains, k, s.end);
    if (!first && !last) { if (k.nodeType === 10) oops("HierarchyRequestError", "A doctype can't be copied."); f.append(copy(k, true)); continue; }
    const n = copy(k, false);
    if (text(k)) n.data = k.data.slice(first ? s.startAt : 0, last ? s.endAt : undefined);
    else n.append(copyRange({ start: first ? s.start : k, startAt: first ? s.startAt : 0, end: last ? s.end : k, endAt: last ? s.endAt : lengthOf(k) }));
    f.append(n);
  }
  return f;
};
const cutRange = (r, keep) => {
  const l = of(r), s = { start: l.start, startAt: l.startAt, end: l.end, endAt: l.endAt }, f = keep ? document.createDocumentFragment() : null;
  if (s.start === s.end && s.startAt === s.endAt) return f;
  const text = (n) => n.nodeType === 3 || n.nodeType === 4 || n.nodeType === 7 || n.nodeType === 8;
  if (s.start === s.end && text(s.start)) { if (keep) { const c = copy(s.start, false); c.data = s.start.data.slice(s.startAt, s.endAt); f.append(c); } replaceData(s.start, s.startAt, s.endAt - s.startAt, ""); return f; }
  const whole_ = [], c = r.commonAncestorContainer;
  const walk = (n, into) => {
    for (const k of $.call($.nKids, n, false)) {
      const i = childIndex(k);
      if (comparePoints(n, i + 1, s.start, s.startAt) <= 0 || comparePoints(n, i, s.end, s.endAt) >= 0) continue;
      const first = $.call($.nContains, k, s.start), last = $.call($.nContains, k, s.end);
      if (!first && !last) { if (k.nodeType === 10) oops("HierarchyRequestError", "A doctype can't be moved."); whole_.push([k, into]); continue; }
      if (text(k)) { const a = first ? s.startAt : 0, b = last ? s.endAt : k.length; if (keep) { const x = copy(k, false); x.data = k.data.slice(a, b); whole_.push([x, into]); } whole_.push([k, a, b - a]); continue; }
      let x = null; if (keep) { x = copy(k, false); whole_.push([x, into]); }
      walk(k, x);
    }
  };
  walk(c, f);
  let to = s.start, at = s.startAt;
  if (!$.call($.nContains, s.start, s.end)) { let k = s.start; while (!$.call($.nContains, k.parentNode, s.end)) k = k.parentNode; to = k.parentNode; at = childIndex(k) + 1; }
  for (const w of whole_) { if (w.length === 3) replaceData(w[0], w[1], w[2], ""); else if (keep) insert(w[1], w[0], null); else remove(w[0]); }
  Object.assign(of(r), { start: to, startAt: Math.min(at, lengthOf(to)), end: to, endAt: Math.min(at, lengthOf(to)) });
  return f;
};
class Selection {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get rangeCount() { return of(this).r ? 1 : 0; }
  getRangeAt(i) { if (i !== 0 || !of(this).r) oops("IndexSizeError", "There is no such range."); return of(this).r; }
  addRange(r) { if (!of(this).r) { of(this).r = r; selectionMoved(); } } removeRange(r) { if (of(this).r === r) of(this).r = null; } removeAllRanges() { of(this).r = null; selectionMoved(); } empty() { this.removeAllRanges(); }
  get anchorNode() { return of(this).r?.startContainer ?? null; } get anchorOffset() { return of(this).r?.startOffset ?? 0; } get focusNode() { return of(this).r?.endContainer ?? null; } get focusOffset() { return of(this).r?.endOffset ?? 0; }
  get isCollapsed() { return of(this).r?.collapsed ?? true; } get type() { return !of(this).r ? "None" : of(this).r.collapsed ? "Caret" : "Range"; } get direction() { return "none"; }
  collapse(n, i = 0) { if (n === null) { this.removeAllRanges(); return; } const r = new Range(); r.setStart(n, i); r.collapse(true); of(this).r = r; selectionMoved(); } setPosition(n, i) { this.collapse(n, i); }
  collapseToStart() { const r = of(this).r; if (!r) oops("InvalidStateError", "Nothing is selected."); this.collapse(r.startContainer, r.startOffset); } collapseToEnd() { const r = of(this).r; if (!r) oops("InvalidStateError", "Nothing is selected."); this.collapse(r.endContainer, r.endOffset); }
  extend(n, i = 0) { const r = of(this).r; if (!r) oops("InvalidStateError", "Nothing is selected."); if (comparePoints(n, i, r.startContainer, r.startOffset) < 0) r.setStart(n, i); else r.setEnd(n, i); selectionMoved(); }
  setBaseAndExtent(a, i, b, j) { const r = new Range(); if (comparePoints(a, i, b, j) <= 0) { r.setStart(a, i); r.setEnd(b, j); } else { r.setStart(b, j); r.setEnd(a, i); } of(this).r = r; selectionMoved(); }
  selectAllChildren(n) { const r = new Range(); r.selectNodeContents(n); of(this).r = r; selectionMoved(); }
  deleteFromDocument() { of(this).r?.deleteContents(); } containsNode(n) { return of(this).r?.intersectsNode(n) ?? false; }
  toString() { return of(this).r?.toString() ?? ""; }
}
const theSelection = new Selection(own);
const selectionMoved = () => queueTask(() => fire(document, "selectionchange"));
class NodeFilter { }
constants(NodeFilter, { FILTER_ACCEPT: 1, FILTER_REJECT: 2, FILTER_SKIP: 3, SHOW_ALL: 0xffffffff, SHOW_ELEMENT: 1, SHOW_ATTRIBUTE: 2, SHOW_TEXT: 4, SHOW_CDATA_SECTION: 8, SHOW_ENTITY_REFERENCE: 16, SHOW_ENTITY: 32, SHOW_PROCESSING_INSTRUCTION: 64, SHOW_COMMENT: 128, SHOW_DOCUMENT: 256, SHOW_DOCUMENT_TYPE: 512, SHOW_DOCUMENT_FRAGMENT: 1024, SHOW_NOTATION: 2048 });
const judge = (s, n) => { if (s.busy) oops("InvalidStateError", "The filter is already running."); if (!(s.show >>> (n.nodeType - 1) & 1)) return 3; if (s.filter === null) return 1; s.busy = true; try { return typeof s.filter === "function" ? s.filter(n) : s.filter.acceptNode(n); } finally { s.busy = false; } };
class TreeWalker {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get root() { return of(this).root; } get whatToShow() { return of(this).show; } get filter() { return of(this).filter; } get currentNode() { return of(this).at; } set currentNode(n) { of(this).at = nodeArg(n); }
  parentNode() { const s = of(this); for (let n = s.at; n && n !== s.root;) { n = n.parentNode; if (n && judge(s, n) === 1) return s.at = n; } return null; }
  firstChild() { return stepIn(of(this), "firstChild", "nextSibling"); } lastChild() { return stepIn(of(this), "lastChild", "previousSibling"); }
  nextSibling() { return stepAside(of(this), "nextSibling", "firstChild"); } previousSibling() { return stepAside(of(this), "previousSibling", "lastChild"); }
  previousNode() { const s = of(this); let n = s.at; while (n !== s.root) { let k = n.previousSibling; while (k) { n = k; let r = judge(s, n); while (r !== 2 && n.lastChild) { n = n.lastChild; r = judge(s, n); } if (r === 1) return s.at = n; k = n.previousSibling; } if (n === s.root || !n.parentNode) return null; n = n.parentNode; if (judge(s, n) === 1) return s.at = n; } return null; }
  nextNode() { const s = of(this); let n = s.at, r = 1; for (;;) { while (r !== 2 && n.firstChild) { n = n.firstChild; r = judge(s, n); if (r === 1) return s.at = n; } let k = null; for (let t = n; t; t = t.parentNode) { if (t === s.root) return null; k = t.nextSibling; if (k) break; } if (!k) return null; n = k; r = judge(s, n); if (r === 1) return s.at = n; } }
}
const stepIn = (s, first, next) => { let n = s.at[first]; while (n) { const r = judge(s, n); if (r === 1) return s.at = n; if (r === 3 && n[first]) { n = n[first]; continue; } while (n) { if (n[next]) { n = n[next]; break; } const p = n.parentNode; if (!p || p === s.root || p === s.at) return null; n = p; } } return null; };
const stepAside = (s, next, first) => { let n = s.at; if (n === s.root) return null; for (;;) { let k = n[next]; while (k) { n = k; const r = judge(s, n); if (r === 1) return s.at = n; k = r === 2 || !n[first] ? n[next] : n[first]; } n = n.parentNode; if (!n || n === s.root || judge(s, n) === 1) return null; } };
class NodeIterator {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get root() { return of(this).root; } get whatToShow() { return of(this).show; } get filter() { return of(this).filter; } get referenceNode() { return of(this).at; } get pointerBeforeReferenceNode() { return of(this).before; }
  nextNode() { const s = of(this); let n = s.at, b = s.before; for (;;) { if (!b) { let k = n.firstChild; if (!k) for (let t = n; t && t !== s.root; t = t.parentNode) if (t.nextSibling) { k = t.nextSibling; break; } if (!k) return null; n = k; } else b = false; if (judge(s, n) === 1) { s.at = n; s.before = false; return n; } } }
  previousNode() { const s = of(this); let n = s.at, b = s.before; for (;;) { if (b) { if (n === s.root) return null; let k = n.previousSibling; if (k) { while (k.lastChild) k = k.lastChild; } else k = n.parentNode; if (!k) return null; n = k; } else b = true; if (judge(s, n) === 1) { s.at = n; s.before = true; return n; } } }
  detach() { }
}
expose(AbstractRange, StaticRange, Range, Selection, NodeFilter, TreeWalker, NodeIterator);

// Documents

const baseOf = (doc) => { const b = ruled ? $.call($.queryAll, doc, "base[href]").find((e) => !of(e).barred) : $.call($.query, doc, "base[href]"), at = doc === document ? $.pageUrl() : of(doc).url === "about:srcdoc" || of(doc).url === "about:blank" && of(doc).view ? baseOf(docOf(of(of(doc).view).frameOf)) : of(doc).url ?? "about:blank"; return b ? $.url($.call($.aGet, b, "href"), at)?.[0] ?? at : at; };
class Document extends Node {
  static parseHTMLUnsafe(text) { need(arguments, 1, "parseHTMLUnsafe"); const d = $.parseDoc(str(text), undefined, true); rootTemplates(); of(d).url = "about:blank"; return d; }
  constructor() { const d = Object.setPrototypeOf($.nMake(9, "", "", false, null), new.target.prototype); of(d).xml = true; $.call($.flag, d, "xml", true); return d; }
  get implementation() { return of(this).implementation ??= (() => { const i = Object.create(DOMImplementation.prototype); of(i).doc = this; return i; })(); }
  get URL() { return this === document ? $.pageUrl() : of(this).url ?? "about:blank"; } get documentURI() { return this.URL; }
  get compatMode() { return (this === document ? $.quirks() : $.call($.nData, this) === "BackCompat") ? "BackCompat" : "CSS1Compat"; } get characterSet() { return of(this).charset ??= this === document ? $.charset("page") : "UTF-8"; } get charset() { return this.characterSet; } get inputEncoding() { return this.characterSet; } get contentType() { return of(this).kind ?? (isXml(this) ? $.call($.nData, this) || "application/xml" : "text/html"); }
  get doctype() { return $.call($.nKids, this, false).find((n) => n.nodeType === 10) ?? null; } get documentElement() { return $.call($.eFirst, this); }
  get head() { const h = this.documentElement; return h?.localName === "html" ? firstOf(h, "head") : null; }
  get body() { const h = this.documentElement; return h?.localName === "html" ? $.call($.nKids, h, true).find((e) => e.localName === "body" || e.localName === "frameset") ?? null : null; }
  set body(e) { if (!(e instanceof HTMLElement) || e.localName !== "body" && e.localName !== "frameset") oops("HierarchyRequestError", "This is not a body."); const old = this.body; if (old) { if (old !== e) old.replaceWith(e); } else if (this.documentElement) this.documentElement.append(e); else oops("HierarchyRequestError", "The document has no element."); }
  get title() { const t = $.call($.query, this, "title"); return t ? t.textContent.replace(/[\t\n\f\r ]+/g, " ").trim() : ""; }
  set title(v) { let t = $.call($.query, this, "title"); if (!t) { if (!this.head) return; t = this.createElement("title"); this.head.append(t); } t.textContent = v; }
  get dir() { return this.documentElement?.dir ?? ""; } set dir(v) { if (this.documentElement) this.documentElement.dir = v; }
  get lastModified() { const d = new Date(), p = (n) => str(n).padStart(2, "0"); return `${p(d.getMonth() + 1)}/${p(d.getDate())}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; }
  get cookie() { if (nobody) forbid(); if (!of(this).view && this !== document) return ""; return $.cookie(undefined, crumbUrl(this)); } set cookie(v) { if (nobody) forbid(); if (of(this).view || this === document) $.cookie(str(v), crumbUrl(this)); }
  get referrer() { return of(this).referrer ?? (this === document ? $.manners()[1] : ""); } get domain() { return location.hostname; } set domain(v) { }
  get readyState() { return this === document ? stage : of(this).stage ?? "complete"; } get hidden() { return false; } get visibilityState() { return "visible"; } get defaultView() { return this === document ? window : of(this).view ?? null; }
  get currentScript() { return this === document ? running : null; } get activeElement() { return (focused && seenFrom(this, focused)) ?? this.body ?? this.documentElement; } get scrollingElement() { return this.compatMode === "BackCompat" ? this.body : this.documentElement; }
  get styleSheets() { return of(this).sheets ??= sheetList(this); }
  get adoptedStyleSheets() { return adoptedList; } set adoptedStyleSheets(l) { adoptedList = [...l]; adopted(); }
  get location() { return this === document ? location : null; } set location(v) { location.href = v; }
  get designMode() { return of(this).design ?? "off"; } set designMode(v) { of(this).design = lower(str(v)) === "on" ? "on" : "off"; }
  get forms() { return of(this).forms ??= collection(() => $.call($.queryAll, this, "form")); } get images() { return of(this).images ??= collection(() => $.call($.queryAll, this, "img")); } get links() { return of(this).links ??= collection(() => $.call($.queryAll, this, "a[href], area[href]")); } get scripts() { return of(this).scripts ??= collection(() => $.call($.queryAll, this, "script")); } get embeds() { return collection(() => $.call($.queryAll, this, "embed")); } get plugins() { return this.embeds; } get anchors() { return collection(() => $.call($.queryAll, this, "a[name]")); }
  get all() { return collection(() => $.call($.queryAll, this, "*")); }
  get fonts() { return fontSet; } get timeline() { return { currentTime: performance.now() }; } get fullscreenElement() { return null; } get fullscreenEnabled() { return false; } get pictureInPictureEnabled() { return false; } get featurePolicy() { return { allowsFeature() { return false; } }; }
  getElementById(id) { need(arguments, 1, "getElementById"); return $.call($.byId, this, str(id)); }
  getElementsByName(n) { n = str(n); return live(NodeList.prototype, () => $.call($.queryAll, this, "[name]").filter((e) => e.namespaceURI === HTML && e.getAttribute("name") === n), false); }
  getElementsByTagName(n) { n = str(n); return collection(() => $.call($.byTag, this, n)); }
  getElementsByTagNameNS(s, n) { n = str(n); s = s === null ? "" : str(s); return collection(() => $.call($.byTag, this, n, s)); }
  getElementsByClassName(n) { n = str(n); return collection(() => $.call($.byClass, this, n)); }
  createElement(n, o = undefined) {
    need(arguments, 1, "createElement");
    n = str(n);
    if (badName(n)) oops("InvalidCharacterError", `'${n}' is not a valid tag name.`);
    const xml = isXml(this) && this.contentType !== "application/xhtml+xml";
    if (!isXml(this)) n = lower(n);
    return makeElement(this, n, xml ? "" : HTML, isObj(o) && o.is !== undefined ? str(o.is) : null, null);
  }
  createElementNS(space, n, o = undefined) { need(arguments, 2, "createElementNS"); n = str(n); const [s, prefix, local] = qualify(space, n); return makeElement(this, local, s ?? "", isObj(o) && o.is !== undefined ? str(o.is) : null, prefix); }
  createTextNode(s) { need(arguments, 1, "createTextNode"); return $.nMake(3, str(s), "", false, this); }
  createCDATASection(s) { need(arguments, 1, "createCDATASection"); s = str(s); if (!isXml(this)) oops("NotSupportedError", "HTML has no CDATA sections."); if (s.includes("]]>")) oops("InvalidCharacterError", "The text ends the section."); return $.nMake(4, s, "", false, this); }
  createComment(s) { need(arguments, 1, "createComment"); return $.nMake(8, str(s), "", false, this); }
  createProcessingInstruction(n, s) { n = str(n); s = str(s); if (!xmlName.test(n) || s.includes("?>")) oops("InvalidCharacterError", "This is not a valid instruction."); return $.nMake(7, n, s, false, this); }
  createDocumentFragment() { return $.nMake(11, "", "", false, this); }
  createAttribute(n) { n = str(n); if (badAttr(n)) oops("InvalidCharacterError", `'${n}' is not a valid attribute name.`); if (!isXml(this)) n = lower(n); return attr(n, "", null, n, null); }
  createAttributeNS(space, n) { const [s, , local] = qualify(space, str(n), badAttr); return attr(str(n), "", s, local, null); }
  createEvent(name) { const C = { event: Event, events: Event, htmlevents: Event, svgevents: Event, customevent: CustomEvent, uievent: UIEvent, uievents: UIEvent, mouseevent: MouseEvent, mouseevents: MouseEvent, keyboardevent: KeyboardEvent, focusevent: FocusEvent, messageevent: MessageEvent, hashchangeevent: HashChangeEvent, storageevent: window.StorageEvent, compositionevent: window.CompositionEvent, dragevent: window.DragEvent, textevent: window.CompositionEvent, touchevent: window.TouchEvent, beforeunloadevent: Event }[lower(str(name))]; if (!C) oops("NotSupportedError", "There is no such event."); const e = new C(""); of(e).ready = false; return e; }
  createRange() { const r = new Range(); Object.assign(of(r), { start: this, end: this }); return r; }
  createTreeWalker(root, show = 0xffffffff, filter = null) { nodeArg(root); const w = new TreeWalker(own); Object.assign(of(w), { root, at: root, show: show >>> 0, filter }); return w; }
  createNodeIterator(root, show = 0xffffffff, filter = null) { nodeArg(root); const w = new NodeIterator(own); Object.assign(of(w), { root, at: root, before: true, show: show >>> 0, filter }); return w; }
  importNode(n, deep = false) { nodeArg(n); if (n.nodeType === 9 || of(n).host) oops("NotSupportedError", "This node can't be imported."); return copy(n, isObj(deep) ? !deep.selfOnly : !!deep, this); }
  adoptNode(n) { nodeArg(n); if (n.nodeType === 9) oops("NotSupportedError", "A document can't be adopted."); if (of(n).host) oops("HierarchyRequestError", "A shadow root can't be adopted."); if (n.nodeType === 2) return n; adopt(n, this); return n; }
  elementFromPoint(x, y) { return fromPoint(this, x, y); }
  elementsFromPoint(x, y) { const out = []; for (let e = this.elementFromPoint(x, y); e; e = e.parentElement) out.push(e); return out; }
  hasFocus() { return true; } getSelection() { return theSelection; }
  write(...list) { writeInto(this, list.map(str).join("")); }
  writeln(...list) { writeInto(this, list.map(str).join("") + "\n"); }
  open(...list) { if (list.length > 2) return viewOf(this).open(...list); return openDocument(this); } close() { closeDocument(this); }
  execCommand() { return false; } queryCommandSupported() { return false; } queryCommandEnabled() { return false; } queryCommandState() { return false; } queryCommandValue() { return ""; }
  startViewTransition(f) { const done = Promise.resolve().then(() => (typeof f === "function" ? f : f?.update)?.()); return { ready: done, finished: done, updateCallbackDone: done, skipTransition() { } }; }
  exitFullscreen() { return Promise.resolve(); } hasStorageAccess() { return Promise.resolve(true); } requestStorageAccess() { return Promise.resolve(); } getAnimations() { return motionsOn(this, true); } get timeline() { return timeline; }
}
mix(Document, parentNode);
getters(Document.prototype, { firstElementChild: $.eFirst, lastElementChild: $.eLast });
handlers(Document.prototype, [...globalEvents, "readystatechange", "visibilitychange", "fullscreenchange", "fullscreenerror", "pointerlockchange"]);
/** The element of a tree at a point of what its window shows. */
const fromPoint = (root, x, y) => { const [u, v] = originOf(docOf(root)); x = +x + u; y = +y + v; return x < 0 || y < 0 || x > innerWidth || y > innerHeight ? null : seenFrom(root, $.at(x, y)); };
/** Makes an element for a script, a custom one right away. */
const makeElement = (doc, n, space, is, prefix) => {
  const d = defs.n && space === HTML ? findDefinition(doc, n, is) : undefined;
  if (d && d.local === d.name) {
    try {
      const e = Reflect.construct(d.c, []);
      if (!$.isNode(e) || !(e instanceof HTMLElement)) throw new TypeError("The constructor answered something else");
      if (e.hasAttributes() || e.firstChild || e.parentNode || docOf(e) !== doc || $.call($.nLocal, e) !== n) oops("NotSupportedError", "The constructor changed the element.");
      if (prefix !== null) $.call($.nSetPrefix, e, prefix);
      return e;
    } catch (x) { report(x); const e = Object.setPrototypeOf($.nMake(1, prefix === null ? n : `${prefix}:${n}`, HTML, prefix !== null, doc), HTMLUnknownElement.prototype); of(e).failed = true; return e; }
  }
  const e = $.nMake(1, prefix === null ? n : `${prefix}:${n}`, space, prefix !== null, doc);
  if (is !== null || defs.n) of(e).is = is;
  if (d) { afterwards(e, () => upgrade(e)); told(e); }
  if (n === "script") of(e).loose = true;
  return e;
};
const pileAt = (root, x, y) => { const out = []; for (let e = fromPoint(root, x, y); e; e = above(e)) if ($.call($.nRoot, e) === root && !out.includes(e)) out.push(e); return out; };
class HTMLDocument extends Document { }
class XMLDocument extends Document { }
class DOMImplementation {
  createHTMLDocument(title = undefined) { const d = $.parseDoc("<!doctype html><html><head></head><body></body></html>"); if (title !== undefined) { const t = $.nMake(1, "title", HTML, false, d); d.head.append(t); t.textContent = title; } return d; }
  createDocument(space, n, doctype = null) { const d = Object.setPrototypeOf($.nMake(9, "", "", false, null), XMLDocument.prototype); of(d).xml = true; $.call($.flag, d, "xml", true); of(d).kind = space === HTML ? "application/xhtml+xml" : space === SVG ? "image/svg+xml" : "application/xml"; if (doctype) d.append(doctype); n = n === null ? "" : str(n); if (n !== "") d.append(d.createElementNS(space, n)); return d; }
  createDocumentType(n, a, b) { need(arguments, 3, "createDocumentType"); n = str(n); if (/[\s>\0]/.test(n)) oops("InvalidCharacterError", "This is not a valid name."); return $.nMake(10, n, str(a), str(b), of(this).doc ?? document); }
  hasFeature() { return true; }
}
class DOMParser { parseFromString(text, type) { type = str(type); const as = (d) => { of(d).url = document.URL; return d; }; if (type === "text/html") { return as($.parseDoc(str(text))); } if (!/^(text\/xml|application\/xml|application\/xhtml\+xml|image\/svg\+xml)$/.test(type)) throw new TypeError(`'${type}' is not a type this can parse`); return as(Object.setPrototypeOf($.parseDoc(str(text), type), Document.prototype)); } }
class XMLSerializer { serializeToString(n) { need(arguments, 1, "serializeToString"); return toXml(nodeArg(n)); } }
expose(Document, HTMLDocument, XMLDocument, DOMImplementation, DOMParser, XMLSerializer);
$.protos({ "#document": HTMLDocument.prototype, "#xmldocument": XMLDocument.prototype, "#cdata": CDATASection.prototype });
