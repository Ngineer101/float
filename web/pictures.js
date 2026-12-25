// The pictures of elements, and when they come

/** The elements that wait for a file, by its address, and the lazy ones the page has yet to come near. */
const pictures = new Map(), dozing = new Map();
const picOf = (e) => of(e).pic ??= { url: "", dense: 1, state: "none", turn: 0, due: false, next: null, asked: [] };
const isLive = (d) => d === document || !!of(d).view;
const usesSet = (e) => $.call($.aGet, e, "srcset") !== null || $.call($.nParent, e)?.localName === "picture";
const plainTrim = (v) => v.replace(/^[\t\n\f\r ]+|[\t\n\f\r ]+$/g, "");
const addressOf = (e, raw) => $.url(plainTrim(raw), baseOf(docOf(e)), docOf(e).characterSet)?.[0] ?? null;
/** Sends for the picture an element shows, as its attributes are now. */
const loadImage = (e) => {
  if (!isLive(docOf(e))) return;
  if (e.localName === "input") { const u = e.src; if (u) { pictures.set(e, u); if ($.pictureSize(u)) queueTask(() => settlePicture(u, true)); else if (mayShow(e, u)) $.want(u, e); } else pictures.delete(e); return; }
  const p = picOf(e), n = ++p.turn, src = $.call($.aGet, e, "src");
  if (!usesSet(e) && src) {
    const u = addressOf(e, src);
    if (u && $.pictureSize(u) && mayShow(e, u)) { pictures.delete(e); dozing.delete(e); Object.assign(p, { due: false, next: null, url: u, dense: 1, state: "whole" }); tellAsked(p, false); queueTask(() => { if (p.turn === n) fire(e, "load"); }); return; }
  }
  p.due = true; if (!src && !usesSet(e)) p.state = "none"; tellAsked(p, false);
  queueMicrotask(() => { if (p.turn === n) beginPicture(e, p, n); });
};
const mayShow = (e, u) => { if (!rules()) return true; const ok = $.guard("want", docOf(e), "img-src", u, e, !!of(e).was); of(e).was = true; breached(); return ok; };
const beginPicture = (e, p, n) => {
  pictures.delete(e); dozing.delete(e); p.due = false; p.next = null; tellAsked(p, false);
  const [raw, dense, lazy] = $.call($.chosen, e), src = $.call($.aGet, e, "src"), lost = (url) => queueTask(() => { if (p.turn !== n) return; p.next = null; p.url = url; p.state = "broken"; tellAsked(p, false); fire(e, "error"); });
  if (raw.trim() === "") { if (lazy && !e.isConnected) { dozing.set(e, ""); return; } p.url = ""; p.state = "none"; if (src !== null) lost(""); else tellAsked(p, false); return; }
  const u = addressOf(e, raw); p.next = { url: u, dense };
  if (u === null) { if (p.state !== "whole") p.url = plainTrim(raw); lost(plainTrim(raw)); return; }
  if (!mayShow(e, u)) { lost(u); return; }
  if ($.pictureSize(u)) { queueTask(() => { if (p.turn === n) pictureDone(e, p, u, true); }); return; }
  if (p.state !== "whole") { p.url = lazy ? "" : u; p.state = "none"; }
  if (lazy) { dozing.set(e, u); return; }
  pictures.set(e, u); $.want(u, e);
};
const pictureDone = (e, p, url, ok) => { p.url = url; p.dense = p.next?.dense ?? 1; p.next = null; p.state = ok ? "whole" : "broken"; tellAsked(p, ok); fire(e, ok ? "load" : "error"); };
const tellAsked = (p, ok) => { for (const f of p.asked.splice(0)) f(ok); };
/** Tells every element showing a picture how it went. */
const settlePicture = (url, ok) => { for (const l of [pictures, dozing]) for (const [e, u] of [...l]) if (u === url) { l.delete(e); if (e.localName === "input") fire(e, ok ? "load" : "error"); else pictureDone(e, picOf(e), u, ok); } };
/** Has the pictures after a `<source>` look again at which file to show. */
const chooseAgain = (up, from) => { for (const k of $.call($.nKids, up, true)) if (k === from) from = null; else if (!from && k.localName === "img") loadImage(k); };
/** A window of another size may suit other files, which take over once they are here. */
const choosePictures = () => {
  for (const e of $.everywhere("img[srcset], picture > img")) {
    const p = of(e).pic; if (!p || p.due || dozing.has(e)) continue;
    const [raw, dense] = $.call($.chosen, e); if (raw.trim() === "") continue;
    const u = addressOf(e, raw), had = p.next ?? p; if (u === null || u === had.url && dense === had.dense) continue;
    const n = ++p.turn; p.next = { url: u, dense };
    if (u === p.url && p.state === "whole") { pictures.delete(e); p.next = null; p.dense = dense; continue; }
    if ($.pictureSize(u)) queueTask(() => { if (p.turn === n) pictureDone(e, p, u, true); }); else { pictures.set(e, u); $.want(u, e); }
  }
};
/** The size a picture has by itself, on the page's scale. */
const pictureSizeOf = (e, i) => {
  const p = of(e).pic; if (!p || p.state !== "whole") return 0;
  const s = $.pictureSize(p.url); if (!s) return 0;
  const [w, h, ratio] = s, wide = w > 0 ? w / p.dense : h > 0 && ratio > 0 ? h * ratio / p.dense : 300, tall = h > 0 ? h / p.dense : ratio > 0 ? wide / ratio : 150;
  return Math.floor([wide, tall][i] + 1e-6);
};
const innerSize = (e, i) => { const px = (k) => parseFloat($.call($.style, e, k)) || 0, m = $.call($.metrics, e); return Math.round(m[2 + i] - (i ? px("padding-top") + px("padding-bottom") : px("padding-left") + px("padding-right"))); };
const wordOfMode = (v) => { v = lower(v ?? ""); return /^(no-referrer|no-referrer-when-downgrade|same-origin|origin|strict-origin|origin-when-cross-origin|strict-origin-when-cross-origin|unsafe-url)$/.test(v) ? v : ""; };
const imageChanged = (e, name, old, value) => {
  if (name === "src" || name === "srcset" || name === "sizes") loadImage(e);
  else if (name === "loading") { if (dozing.has(e)) loadImage(e); }
  else if (name === "crossorigin") { const k = (v) => v === null ? 0 : lower(v) === "use-credentials" ? 2 : 1; if (k(old) !== k(value)) loadImage(e); }
  else if (name === "referrerpolicy" && wordOfMode(old) !== wordOfMode(value)) loadImage(e);
};
const decodePicture = (e) => new Promise((ok, no) => {
  const fail = () => no(new DOMException("The picture can't be decoded.", "EncodingError"));
  queueMicrotask(() => {
    if (!isLive(docOf(e))) return fail();
    const p = picOf(e); if (!p.turn) loadImage(e);
    const on = (fine) => queueTask(fine ? ok : fail);
    if (!p.due && !p.next && !dozing.has(e)) return on(p.state === "whole");
    p.asked.push(on);
  });
});
