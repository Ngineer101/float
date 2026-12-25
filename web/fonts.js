// Fonts that scripts bring along, or wait for

const faceParts = { style: "font-style", weight: "font-weight", stretch: "font-stretch", unicodeRange: "unicode-range", featureSettings: "font-feature-settings", variationSettings: "font-variation-settings", display: "font-display", ascentOverride: "ascent-override", descentOverride: "descent-override", lineGapOverride: "line-gap-override", sizeAdjust: "size-adjust" };
const facePlain = { style: "normal", weight: "normal", stretch: "normal", unicodeRange: "U+0-10FFFF", featureSettings: "normal", variationSettings: "normal", display: "auto", ascentOverride: "normal", descentOverride: "normal", lineGapOverride: "normal", sizeAdjust: "100%" };
/** One part of a face the way it is written back, or null. */
const facePart = (k, v) => { if (k !== "featureSettings" && k !== "variationSettings") return $.fonts("value", faceParts[k], v); if (/var\(|^\s*(inherit|initial|unset|revert|revert-layer)\s*$/i.test(v)) return null; const l = $.one(faceParts[k], v); return l.length ? l[1].replace(/ on\b/g, k === "featureSettings" ? "" : " on").replace(/ off\b/g, k === "featureSettings" ? " 0" : " off") : null; };
const familyText = (v) => { const plain = /^-?[a-z_][\w-]*( [a-z_-][\w-]*)*$/i.test(v) && !/^(inherit|initial|unset|default|revert|revert-layer|serif|sans-serif|cursive|fantasy|monospace|system-ui|math|ui-(serif|sans-serif|monospace|rounded))$/i.test(v); return plain || /^\s*("[^"]*"|'[^']*')\s*$/.test(v) ? v : JSON.stringify(v); };
const familyName = (v) => { v = v.trim(); return lower(/^["']/.test(v) ? v.slice(1, -1) : v); };
let fontsMade = 0;
/** The faces scripts made that something waits for or shows. */
const facesOut = new Set();
class FontFace {
  constructor(family, source, given = undefined) {
    need(arguments, 2, "FontFace");
    const s = of(this); s.parts = { ...facePlain }; s.status = "unloaded"; s.promise = Promise.withResolvers(); s.promise.promise.catch(() => { });
    s.family = familyText(str(family));
    const bytes = ArrayBuffer.isView(source) || source instanceof ArrayBuffer ? new Uint8Array(ArrayBuffer.isView(source) ? source.buffer.slice(source.byteOffset, source.byteOffset + source.byteLength) : source.slice(0)) : null, text = bytes ? "" : str(source);
    if (given !== undefined && given !== null && !isObj(given)) throw new TypeError("The parts of a FontFace are an object.");
    let wrong = "";
    for (const k in facePlain) { const v = k === "stretch" ? given?.width ?? given?.stretch : given?.[k]; if (v === undefined || k === "sizeAdjust" && v === undefined) continue; const t = facePart(k, str(v)); if (t === null) wrong ||= `'${v}' is not a ${k}.`; else s.parts[k] = t; }
    if (!bytes) { s.urls = $.fonts("src", text, document.baseURI); if (s.urls === null) wrong ||= `'${text}' is no source of a font.`; }
    if (wrong) { s.urls = []; for (const k in s.parts) s.parts[k] = ""; s.status = "error"; s.promise.reject(new DOMException(wrong, "SyntaxError")); return; }
    if (bytes) { const key = `font:${++fontsMade}`; s.urls = [key]; if ($.fonts("put", key, bytes)) { s.status = "loaded"; s.promise.resolve(this); } else { s.status = "error"; s.promise.reject(new DOMException("This is not a font.", "SyntaxError")); } }
  }
  get family() { const s = of(this); return s.rule ? familyText(s.rule.style.getPropertyValue("font-family").replace(/^"(.*)"$/, "$1")) : s.family; }
  set family(v) { const s = of(this); v = familyText(str(v)); if (s.rule) s.rule.style.setProperty("font-family", v); else { s.family = v; shareFaces(); } }
  get status() { return faceState(this); }
  get loaded() { faceState(this); return of(this).promise.promise; }
  load() { const s = of(this); if (faceState(this) === "unloaded") { s.going = true; facesOut.add(this); pushFace(this); tallyFonts(); } return s.promise.promise; }
}
for (const [name, k] of [...Object.keys(facePlain).map((k) => [k, k]), ["width", "stretch"]]) Object.defineProperty(FontFace.prototype, name, {
  get() { const s = of(this); if (!s.rule) return s.parts[k]; const v = k === "stretch" && s.rule.style.getPropertyValue("font-width") || s.rule.style.getPropertyValue(faceParts[k]) || k === "stretch" && s.rule.style.getPropertyValue("font-width"); return v ? facePart(k, v) ?? facePlain[k] : facePlain[k]; },
  set(v) { const s = of(this), t = facePart(k, str(v)); if (t === null) oops("SyntaxError", `'${v}' is not a ${name}.`); if (s.rule) s.rule.style.setProperty(faceParts[k], t); else { s.parts[k] = t; shareFaces(); } }, enumerable: true, configurable: true,
});
const urlsOf = (f) => { const s = of(f); if (!s.rule) return s.urls; const src = s.rule.style.getPropertyValue("src"); if (s.src !== src) { s.src = src; s.urls = src ? $.fonts("src", src, of(s.rule).sheet?.href ?? document.baseURI) ?? [] : []; } return s.urls; };
/** How far along a face is, telling those who wait for it when that has changed. */
const faceState = (f) => {
  const s = of(f); if (s.status === "loaded" || s.status === "error") return s.status;
  let to = "error"; for (const u of urlsOf(f)) { const n = $.fonts("state", u); if (n === 3) continue; to = n === 2 ? s.rule || s.going ? "loaded" : "unloaded" : n === 1 ? "loading" : s.going ? "loading" : "unloaded"; break; }
  if (to === "error" && !s.rule && !s.going && !addedFaces.has(f)) to = "unloaded";
  s.status = to;
  if (to === "loaded") { facesOut.delete(f); s.promise.resolve(f); } else if (to === "error") { facesOut.delete(f); s.promise.reject(new DOMException("The font could not be had.", "NetworkError")); }
  return to;
};
const pushFace = (f) => { for (const u of urlsOf(f)) { const n = $.fonts("state", u); if (n === 3) continue; if (n === 0) $.fonts("load", u); if ($.fonts("state", u) !== 3) return; } };
const faceText = (f) => { const s = of(f); let t = `font-family:${s.family};src:${s.urls.map((u) => u.startsWith("local:") ? `local(${JSON.stringify(u.slice(6))})` : `url(${JSON.stringify(u)})`).join(",")}`; for (const k in facePlain) if (s.parts[k] !== facePlain[k]) t += `;${faceParts[k]}:${s.parts[k]}`; return t; };
const shareFaces = () => { $.fonts("own", [...addedFaces].filter((f) => of(f).urls.length).map(faceText), document.baseURI); };
const addedFaces = new Set();
/** The faces of the page's stylesheets, in order. */
const sheetFaces = () => {
  const out = [], walk = (l) => { for (const r of l) { if (r instanceof CSSFontFaceRule) { const s = of(r); if (r.style.getPropertyValue("font-family") && r.style.getPropertyValue("src")) { if (!s.face) { s.face = Object.create(FontFace.prototype); const p = Promise.withResolvers(); p.promise.catch(() => { }); Object.assign(of(s.face), { rule: r, status: "unloaded", promise: p }); } out.push(s.face); } } else if (r instanceof CSSImportRule) { if (r.styleSheet) walk(sheetRules(r.styleSheet)); } else if (r instanceof CSSMediaRule ? matchMedia(r.media.mediaText).matches : r instanceof CSSSupportsRule ? $.holds(r.conditionText) : r instanceof CSSGroupingRule && !(r instanceof CSSStyleRule)) walk(r.cssRules); } };
  for (const x of [...document.styleSheets, ...document.adoptedStyleSheets]) if (!x.disabled && (!x.media.mediaText || matchMedia(x.media.mediaText).matches)) walk(sheetRules(x));
  return out;
};
const sheetRules = (x) => { try { return [...x.cssRules]; } catch { return []; } };
const allFaces = () => [...sheetFaces(), ...addedFaces];
const FontFaceSetLoadEvent = eventClass("FontFaceSetLoadEvent", Event, { fontfaces: () => Object.freeze([]) });
{ const get = Object.getOwnPropertyDescriptor(FontFaceSetLoadEvent.prototype, "fontfaces").get; Object.defineProperty(FontFaceSetLoadEvent.prototype, "fontfaces", { get() { const v = get.call(this), s = of(this); return s.faces_ ??= Object.freeze([...v]); }, enumerable: true, configurable: true }); }
let fontsBusy = false, fontsGoing = new Set(), fontsReady = Promise.withResolvers(), fontsOpen = true;
/** Compares the faces under way with those of last time, and tells the page. */
const tallyFonts = () => {
  for (const f of [...facesOut]) if (faceState(f) === "loading") pushFace(f);
  const all = fontsGoing.size || $.fonts("due").length || addedFaces.size ? allFaces() : [], now = new Set(all.filter((f) => faceState(f) === "loading"));
  for (const f of fontsGoing) if (!now.has(f)) fontsOver.push(f);
  fontsGoing = now;
  if (now.size && !fontsBusy) { fontsBusy = true; if (!fontsOpen) { fontsOpen = true; fontsReady = Promise.withResolvers(); } queueTask(() => { fire(fontSet, "loading", { fontfaces: Object.freeze([...now]) }, FontFaceSetLoadEvent); }); }
  if (!now.size && (fontsBusy || fontsOpen) && stage === "complete") queueTask(() => {
    if (fontsGoing.size) return;
    const over = fontsOver.splice(0), was = fontsBusy; fontsBusy = false;
    if (fontsOpen) { fontsOpen = false; fontsReady.resolve(fontSet); }
    if (!was) return;
    fire(fontSet, "loadingdone", { fontfaces: Object.freeze(over.filter((f) => faceState(f) === "loaded")) }, FontFaceSetLoadEvent);
    const lost = over.filter((f) => faceState(f) === "error"); if (lost.length) fire(fontSet, "loadingerror", { fontfaces: Object.freeze(lost) }, FontFaceSetLoadEvent);
  });
};
const fontsOver = [];
/** The faces that a font and a text come down to, or null when the font can't be read. */
const facesFor = (font, text) => {
  if (/var\(/i.test(font) || /^\s*(inherit|initial|unset|revert|revert-layer)\s*$/i.test(font)) oops("SyntaxError", `'${font}' is not a font.`);
  const s = fontBox().style; s.cssText = ""; s.font = font; if (!s.fontSize) oops("SyntaxError", `'${font}' is not a font.`);
  const weight = { bold: 700, normal: 400 }[s.fontWeight] ?? (+s.fontWeight || 400), lean = s.fontStyle !== "normal", names = s.fontFamily.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(familyName), all = allFaces(), out = [], codes = [...text].map((c) => c.codePointAt(0));
  for (const n of names) {
    const own = all.filter((f) => familyName(f.family) === n); if (!own.length) continue;
    const off = (f) => { const [a, b = a] = f.weight.split(" ").map((w) => ({ bold: 700, normal: 400 }[w] ?? (+w || 400))), miss = weight < a ? a - weight : weight > b ? weight - b : 0; return (/^(italic|oblique)/.test(f.style) === lean ? 0 : 1e5) + miss + (miss && (weight < 400 ? a > weight : weight > 500 ? b < weight : b < weight || a > 500) ? 1e3 : 0); };
    const best = Math.min(...own.map(off));
    for (const f of own) if (off(f) === best && f.unicodeRange.split(", ").some((r) => { const [a, b = a] = r.slice(2).split("-").map((x) => parseInt(x, 16)); return codes.some((c) => c >= a && c <= b); })) out.push(f);
  }
  return out;
};
class FontFaceSet extends EventTarget {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); super(); }
  get size() { return allFaces().length; }
  has(f) { return allFaces().includes(f); }
  add(f) { if (!(f instanceof FontFace)) throw new TypeError("Only a FontFace can be added."); if (addedFaces.has(f)) return this; if (of(f).rule) oops("InvalidModificationError", "This font is a stylesheet's."); addedFaces.add(f); shareFaces(); tallyFonts(); return this; }
  delete(f) { if (!addedFaces.delete(f)) return false; shareFaces(); tallyFonts(); return true; }
  clear() { addedFaces.clear(); shareFaces(); tallyFonts(); }
  keys() { return allFaces().values(); } values() { return allFaces().values(); } entries() { return allFaces().map((f) => [f, f]).values(); }
  forEach(f, on = undefined) { for (const x of allFaces()) f.call(on, x, x, this); }
  load(font, text = " ") { return new Promise((ok) => { need(arguments, 1, "load"); ok(Promise.all(facesFor(str(font), str(text)).map((f) => f.load()))); }); }
  check(font, text = " ") { need(arguments, 1, "check"); return facesFor(str(font), str(text)).every((f) => faceState(f) === "loaded"); }
  get ready() { if (!fontsOpen && $.fonts("due").length) tallyFonts(); return fontsReady.promise; }
  get status() { if ($.fonts("due").length) tallyFonts(); return fontsBusy ? "loading" : "loaded"; }
}
Object.defineProperty(FontFaceSet.prototype, Symbol.iterator, { value: FontFaceSet.prototype.values, writable: true, configurable: true });
handlers(FontFaceSet.prototype, ["loading", "loadingdone", "loadingerror"]);
const fontSet = new FontFaceSet(own);
expose(FontFace, FontFaceSet, FontFaceSetLoadEvent);
