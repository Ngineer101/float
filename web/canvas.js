// Drawing

/** The ways to blend, in the order the native side numbers them. */
const blendings = "source-over source-in source-out source-atop destination-over destination-in destination-out destination-atop lighter copy xor multiply screen overlay darken lighten color-dodge color-burn hard-light soft-light difference exclusion hue saturation color luminosity - clear".split(" ");
const upright = [1, 0, 0, 1, 0, 0];
/** Two transforms in one, `n` coming first. */
const joinTurns = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
const undoTurn = (m) => { const d = m[0] * m[3] - m[1] * m[2]; return d && Number.isFinite(d) ? [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d] : null; };
const allFinite = (...n) => n.every(Number.isFinite);
/** Reads the two-dimensional matrix that a page hands over, whose parts may go by two names each. */
const flatMatrix = (o = {}) => {
  if (o === null || typeof o !== "object" && typeof o !== "function") { if (o === null) o = {}; else throw new TypeError("This is not a matrix."); }
  if (cells.has(o)) { const n = cells.get(o); return [n[0], n[1], n[4], n[5], n[12], n[13]]; }
  return [["a", "m11", 1], ["b", "m12", 0], ["c", "m21", 0], ["d", "m22", 1], ["e", "m41", 0], ["f", "m42", 0]].map(([k, l, or]) => {
    const x = o[k] === undefined ? undefined : +o[k], y = o[l] === undefined ? undefined : +o[l];
    if (x !== undefined && y !== undefined && x !== y && !(Number.isNaN(x) && Number.isNaN(y))) throw new TypeError(`The matrix's ${k} and ${l} differ.`); return x ?? y ?? or;
  });
};

// Paths. A road is a list of numbers: 0 moves, 1 draws a line, 2 a curve, and 3 closes.

const newRoad = () => ({ p: [], x: 0, y: 0, sx: 0, sy: 0 });
const roadOf = (o) => of(o).road, turnNow = (o) => of(o).now?.m ?? upright;
const roadMove = (r, m, x, y) => { x = +x; y = +y; const a = m[0] * x + m[2] * y + m[4], b = m[1] * x + m[3] * y + m[5]; r.p.push(0, a, b); r.x = r.sx = a; r.y = r.sy = b; };
const roadLine = (r, m, x, y) => { if (!r.p.length) { roadMove(r, m, x, y); return; } const a = m[0] * x + m[2] * y + m[4], b = m[1] * x + m[3] * y + m[5]; r.p.push(1, a, b); r.x = a; r.y = b; };
const roadCurve = (r, m, a, b, c, d, x, y) => {
  if (!r.p.length) roadMove(r, m, a, b);
  const at = (u, v) => [m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]], end = at(x, y); r.p.push(2, ...at(a, b), ...at(c, d), ...end); [r.x, r.y] = end;
};
const roadClose = (r) => { if (!r.p.length) return; r.p.push(3); r.x = r.sx; r.y = r.sy; };
const roadBox = (r, m, x, y, w, h) => { roadMove(r, m, x, y); roadLine(r, m, x + w, y); roadLine(r, m, x + w, y + h); roadLine(r, m, x, y + h); roadClose(r); };
/** Part of an ellipse, turned by `t`, drawn with a curve for each quarter. */
const roadArc = (r, m, x, y, rx, ry, t, from, to, back) => {
  const full = 2 * Math.PI; let span = to - from;
  if (back) span = -span;
  span = span >= full ? full : span - Math.floor(span / full) * full; if (back) span = -span;
  from -= Math.floor(from / full) * full;
  const cs = Math.cos(t), sn = Math.sin(t), at = (a) => { const u = rx * Math.cos(a), v = ry * Math.sin(a); return [x + u * cs - v * sn, y + u * sn + v * cs]; }, way = (a) => { const u = -rx * Math.sin(a), v = ry * Math.cos(a); return [u * cs - v * sn, u * sn + v * cs]; };
  roadLine(r, m, ...at(from)); if (!span) return;
  const n = Math.ceil(Math.abs(span) / (Math.PI / 4) - 1e-9), step = span / n, k = 4 / 3 * Math.tan(step / 4);
  for (let i = 0; i < n; i++) { const a = from + step * i, b = i === n - 1 && Math.abs(span) === full ? from : a + step, p = at(a), q = at(b), u = way(a), v = way(b); roadCurve(r, m, p[0] + k * u[0], p[1] + k * u[1], q[0] - k * v[0], q[1] - k * v[1], q[0], q[1]); }
};
const roadMembers = {
  closePath() { roadClose(roadOf(this)); },
  moveTo(x, y) { need(arguments, 2, "moveTo"); if (allFinite(x = +x, y = +y)) roadMove(roadOf(this), turnNow(this), x, y); },
  lineTo(x, y) { need(arguments, 2, "lineTo"); if (allFinite(x = +x, y = +y)) roadLine(roadOf(this), turnNow(this), x, y); },
  quadraticCurveTo(a, b, x, y) {
    need(arguments, 4, "quadraticCurveTo"); if (!allFinite(a = +a, b = +b, x = +x, y = +y)) return;
    const r = roadOf(this), m = turnNow(this); if (!r.p.length) roadMove(r, m, a, b);
    const u = m[0] * a + m[2] * b + m[4], v = m[1] * a + m[3] * b + m[5], X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5];
    r.p.push(2, r.x + (u - r.x) * 2 / 3, r.y + (v - r.y) * 2 / 3, X + (u - X) * 2 / 3, Y + (v - Y) * 2 / 3, X, Y); r.x = X; r.y = Y;
  },
  bezierCurveTo(a, b, c, d, x, y) { need(arguments, 6, "bezierCurveTo"); if (allFinite(a = +a, b = +b, c = +c, d = +d, x = +x, y = +y)) roadCurve(roadOf(this), turnNow(this), a, b, c, d, x, y); },
  arcTo(a, b, c, d, radius) {
    need(arguments, 5, "arcTo"); if (!allFinite(a = +a, b = +b, c = +c, d = +d, radius = +radius)) return;
    if (radius < 0) oops("IndexSizeError", "A radius can't be negative.");
    const r = roadOf(this), m = turnNow(this); if (!r.p.length) roadMove(r, m, a, b);
    const back = undoTurn(m); if (!back) return;
    const x = back[0] * r.x + back[2] * r.y + back[4], y = back[1] * r.x + back[3] * r.y + back[5];
    let ux = x - a, uy = y - b, vx = c - a, vy = d - b; const ul = Math.hypot(ux, uy), vl = Math.hypot(vx, vy), cross = ux * vy - uy * vx;
    if (ul < 1e-9 || vl < 1e-9 || !radius || Math.abs(cross) < 1e-9 * ul * vl) { roadLine(r, m, a, b); return; }
    ux /= ul; uy /= ul; vx /= vl; vy /= vl;
    const half = Math.acos(Math.max(-1, Math.min(1, ux * vx + uy * vy))) / 2, far = radius / Math.tan(half), mid = radius / Math.sin(half), bl = Math.hypot(ux + vx, uy + vy), cx = a + (ux + vx) / bl * mid, cy = b + (uy + vy) / bl * mid;
    const px = a + ux * far, py = b + uy * far, qx = a + vx * far, qy = b + vy * far;
    roadLine(r, m, px, py); roadArc(r, m, cx, cy, radius, radius, 0, Math.atan2(py - cy, px - cx), Math.atan2(qy - cy, qx - cx), cross > 0);
  },
  rect(x, y, w, h) { need(arguments, 4, "rect"); if (allFinite(x = +x, y = +y, w = +w, h = +h)) { const r = roadOf(this), m = turnNow(this); roadBox(r, m, x, y, w, h); roadMove(r, m, x, y); } },
  roundRect(x, y, w, h, radii = 0) {
    need(arguments, 4, "roundRect"); x = +x; y = +y; w = +w; h = +h;
    const one = (v) => { const [a, b] = typeof v === "object" && v !== null || typeof v === "function" ? [+(v.x ?? 0), +(v.y ?? 0)] : [+v, +v]; return [a, b]; };
    const l = (typeof radii === "object" && radii !== null && typeof radii[Symbol.iterator] === "function" ? [...radii] : [radii]).map(one);
    if (!allFinite(x, y, w, h)) return;
    if (l.length < 1 || l.length > 4) throw new RangeError("roundRect takes one to four radii.");
    if (l.some((v) => !allFinite(...v))) return; if (l.some((v) => v[0] < 0 || v[1] < 0)) throw new RangeError("A radius can't be negative.");
    let [tl, tr, br, bl] = l.length === 1 ? [l[0], l[0], l[0], l[0]] : l.length === 2 ? [l[0], l[1], l[0], l[1]] : l.length === 3 ? [l[0], l[1], l[2], l[1]] : l;
    const back = w < 0 !== h < 0; if (w < 0) { [tl, tr, br, bl] = [tr, tl, bl, br]; x += w; w = -w; } if (h < 0) { [tl, tr, br, bl] = [bl, br, tr, tl]; y += h; h = -h; }
    const k = Math.min(1, ...[[w, tl[0] + tr[0]], [h, tr[1] + br[1]], [w, br[0] + bl[0]], [h, tl[1] + bl[1]]].map(([a, b]) => b > 0 ? a / b : 1)), [a, b, c, d] = [tl, tr, br, bl].map((v) => [v[0] * k, v[1] * k]);
    const r = roadOf(this), m = turnNow(this), q = Math.PI / 2, corners = [[x + w - b[0], y + b[1], b, -q], [x + w - c[0], y + h - c[1], c, 0], [x + d[0], y + h - d[1], d, q], [x + a[0], y + a[1], a, 2 * q]];
    if (back) { roadMove(r, m, x + a[0], y); for (const [u, v, s, t] of corners.reverse()) roadArc(r, m, u, v, s[0], s[1], 0, t + q, t, true); }
    else { roadMove(r, m, x + a[0], y); for (const [u, v, s, t] of corners) roadArc(r, m, u, v, s[0], s[1], 0, t, t + q, false); }
    roadClose(r); roadMove(r, m, x, y);
  },
  arc(x, y, radius, from, to, back = false) { need(arguments, 5, "arc"); if (!allFinite(x = +x, y = +y, radius = +radius, from = +from, to = +to)) return; if (radius < 0) oops("IndexSizeError", "A radius can't be negative."); roadArc(roadOf(this), turnNow(this), x, y, radius, radius, 0, from, to, !!back); },
  ellipse(x, y, rx, ry, turn, from, to, back = false) { need(arguments, 7, "ellipse"); if (!allFinite(x = +x, y = +y, rx = +rx, ry = +ry, turn = +turn, from = +from, to = +to)) return; if (rx < 0 || ry < 0) oops("IndexSizeError", "A radius can't be negative."); roadArc(roadOf(this), turnNow(this), x, y, rx, ry, turn, from, to, !!back); },
};
const addRoad = (r, p, m) => { for (let i = 0; i < p.length;) { const op = p[i++]; r.p.push(op); if (op === 3) { r.x = r.sx; r.y = r.sy; continue; } for (let k = op === 2 ? 3 : 1; k--; i += 2) { r.x = m[0] * p[i] + m[2] * p[i + 1] + m[4]; r.y = m[1] * p[i] + m[3] * p[i + 1] + m[5]; r.p.push(r.x, r.y); } if (op === 0) { r.sx = r.x; r.sy = r.y; } } };
class Path2D {
  constructor(path) {
    const r = of(this).road = newRoad(); if (path === undefined) return;
    if (path instanceof Path2D) addRoad(r, roadOf(path).p, upright); else addRoad(r, $.board("trace", str(path)), upright);
  }
  addPath(path, turn = {}) { need(arguments, 1, "addPath"); if (!(path instanceof Path2D)) throw new TypeError("addPath takes a Path2D."); const m = flatMatrix(turn); if (allFinite(...m)) { const r = roadOf(this), x = r.sx, y = r.sy; addRoad(r, [...roadOf(path).p], m); } }
}
mix(Path2D, roadMembers);

// Colors, gradients and patterns

const inkCache = new Map();
/** A color as pages read it back and as four numbers, or nothing when it is none. */
const readInk = (v, o) => {
  let f = inkCache.get(v); if (f) return f;
  const loose = /currentcolor|light-dark|canvas|field|text|highlight|mark|link/i.test(v), e = loose ? of(o).canvas : null, near = e?.isConnected;
  const a = $.color(v, "ink", near ? $.call($.style, e, "color") : "#000000", near && /dark/.test($.call($.style, e, "color-scheme")) && !/light/.test($.call($.style, e, "color-scheme"))); if (a === null) return null;
  const hex = (n) => n.toString(16).padStart(2, "0"); f = { shown: a[0] || `#${hex(a[1])}${hex(a[2])}${hex(a[3])}`, dye: [0, a[1], a[2], a[3], a[4]] };
  if (inkCache.size > 500) inkCache.clear(); if (!loose) inkCache.set(v, f); return f;
};
class CanvasGradient {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  addColorStop(at, color) {
    need(arguments, 2, "addColorStop"); at = +at; color = str(color); if (!Number.isFinite(at)) throw new TypeError("A stop's place is a number."); if (at < 0 || at > 1) oops("IndexSizeError", "A stop lies between 0 and 1.");
    const c = readInk(color, this); if (!c) oops("SyntaxError", `'${color}' is not a color.`);
    const s = of(this), i = s.stops.findLastIndex((x) => x[0] <= at) + 1; s.stops.splice(i, 0, [at, ...c.dye.slice(1)]); s.dye = [...s.head, ...s.stops.flat()];
  }
}
class CanvasPattern {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  setTransform(turn = {}) { const m = flatMatrix(turn); if (allFinite(...m)) of(this).m = m; }
}
const newGradient = (head) => { const g = new CanvasGradient(own), s = of(g); s.head = head; s.stops = []; s.dye = [...head]; return g; };
const isPaint = (v) => v instanceof CanvasGradient || v instanceof CanvasPattern;
/** What the native side fills with: numbers, and a picture's name. */
const dyeOf = (f, smooth) => { if (f instanceof CanvasGradient) return [of(f).dye, ""]; if (f instanceof CanvasPattern) { const s = of(f); return [[4, +s.across, +s.down, +smooth, ...s.m, s.w, s.h], s.board.key]; } return [f.dye, ""]; };

// Pixels

let boards = 0;
const boardsGone = new FinalizationRegistry((key) => $.board("drop", key));
/** A place to draw. */
class Board {
  constructor(w, h) { this.key = `canvas:${++boards}`; this.w = w; this.h = h; this.tainted = false; boardsGone.register(this, this.key); this.make(); }
  make() { const fits = this.w * this.h <= mostBoard; $.board("make", this.key, fits ? this.w : 0, fits ? this.h : 0); }
  reset(w, h) { this.w = w; this.h = h; this.tainted = false; this.make(); }
}
const mostPixels = 1 << 28;
/** The canvas something is about to be drawn on. One that a page elsewhere shows is sent there once the script is done. */
const inked = (s) => { const c = s.canvas && own.get(s.canvas); if (c?.far && !c.due) { c.due = true; if (!c.waits) setTimeout(() => sendFar(c, s), 0); } return s.board.key; };
const sendFar = (c, s) => { c.due = false; c.waits = true; const { w, h, key, tainted } = s.board, d = new Uint8Array($.board("get", key, 0, 0, w, h)); c.far.onmessage = () => { c.waits = false; if (c.due) sendFar(c, s); }; c.far.postMessage([w, h, tainted, d], [d.buffer]); };
/** Has a page's canvas show what is drawn elsewhere. */
const showFar = (e, port) => { const s = of(e); let b = null; port.onmessage = ({ data: [w, h, tainted, d] }) => { if (!b) b = s.farBoard = new Board(w, h); else b.reset(w, h); b.tainted = tainted; if (w && h) $.board("put", b.key, whole_(d), w, 0, 0, [0, 0, w, h]); $.board("show", b.key, e); port.postMessage(0); }; };
/** Larger canvases than this have no pixels at all. */
const mostBoard = 1 << 26;
/** A copy of part of a picture, stretched to a size. */
const copyBoard = (src, x, y, w, h, tw = Math.abs(w), th = Math.abs(h), flip = false, smooth = true) => {
  const b = new Board(tw, th); b.tainted = !!src.tainted; if (!tw || !th) return b;
  const r = newRoad(); roadBox(r, upright, 0, 0, tw, th);
  const m = flip ? [1, 0, 0, -1, 0, th] : upright, k = [x * src.kx, y * src.ky, w * src.kx, h * src.ky, 0, 0, tw, th, +smooth];
  $.board("picture", b.key, r.p, k, src.key, [...m, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10], ""); return b;
};
/** What there is to draw of an element, a canvas or a bitmap; nothing when it hasn't come yet. */
const sourceOf = (o, what) => {
  if (o instanceof HTMLCanvasElement || o instanceof OffscreenCanvas) {
    const b = boardOf(o); if (!o.width || !o.height) oops("InvalidStateError", "The canvas has no pixels."); return { key: b?.key ?? "", w: o.width, h: o.height, kx: 1, ky: 1, tainted: b?.tainted };
  }
  if (o instanceof ImageBitmap) { const b = of(o).board; if (!b) oops("InvalidStateError", "The picture has been let go."); return { key: b.key, w: b.w, h: b.h, kx: 1, ky: 1, tainted: b.tainted }; }
  if (o instanceof HTMLVideoElement) return null;
  const vector = typeof SVGImageElement === "function" && o instanceof SVGImageElement;
  if (!(o instanceof HTMLImageElement) && !vector) throw new TypeError(`${what} can't draw this.`);
  const url = vector ? $.url(o.getAttribute("href") ?? o.getAttribute("xlink:href") ?? "", baseOf(docOf(o)))?.[0] ?? "" : o.currentSrc;
  if (!vector && !o.complete) return null;
  if (!vector && of(o).pic?.state === "broken") oops("InvalidStateError", "The picture is broken.");
  const f = url ? $.board("source", url) : null;
  if (!f) return null;
  if (!(f[1] > 0) && !(f[3] > 0)) return null;
  const w = vector ? f[1] || 300 : o.naturalWidth, h = vector ? f[2] || 150 : o.naturalHeight; if (!w || !h) return null; const from = new URL(url); return { key: f[0], w, h, kx: f[3] / w, ky: f[4] / h, tainted: !/^(data|blob):$/.test(from.protocol) && from.origin !== location.origin && (vector || o.crossOrigin === null) };
};
class ImageData {
  constructor(a, b, c, d) {
    need(arguments, 2, "ImageData"); const s = of(this); let data = null, w, h, how;
    if (a instanceof Uint8ClampedArray || a instanceof Float16Array) {
      data = a; w = b >>> 0; how = d; settingsOf(d); if (!a.length || a.length % 4) oops("InvalidStateError", "The data has to hold four numbers for each pixel."); if (!w || a.length / 4 % w) oops("IndexSizeError", "The width doesn't fit the data.");
      h = a.length / 4 / w; if (c !== undefined && c >>> 0 !== h) oops("IndexSizeError", "The height doesn't fit the data.");
      if ((how?.pixelFormat ?? (a instanceof Uint8ClampedArray ? "rgba-unorm8" : "rgba-float16")) !== (a instanceof Uint8ClampedArray ? "rgba-unorm8" : "rgba-float16")) oops("InvalidStateError", "The data has another format.");
    } else { settingsOf(c); w = a >>> 0; h = b >>> 0; how = c; if (!w || !h) oops("IndexSizeError", "A picture without pixels can't be made."); if (w * h > mostPixels) throw new RangeError("That is too large."); }
    settingsOf(how); s.w = w; s.h = h; s.space = str(how?.colorSpace ?? "srgb"); s.format = str(how?.pixelFormat ?? (data && !(data instanceof Uint8ClampedArray) ? "rgba-float16" : "rgba-unorm8")); s.data = data ?? new (s.format === "rgba-float16" ? Float16Array : Uint8ClampedArray)(w * h * 4);
  }
  get width() { return of(this).w; } get height() { return of(this).h; } get data() { return of(this).data; } get colorSpace() { return of(this).space; } get pixelFormat() { return of(this).format; }
}
const settingsOf = (o) => { if (o === undefined || o === null) return; if (typeof o !== "object") throw new TypeError("The settings are not an object."); if (o.colorSpace !== undefined && !/^(srgb|display-p3)(-linear)?$/.test(str(o.colorSpace))) throw new TypeError(`There is no color space '${o.colorSpace}'.`); if (o.pixelFormat !== undefined && !/^rgba-(unorm8|float16)$/.test(str(o.pixelFormat))) throw new TypeError(`There is no pixel format '${o.pixelFormat}'.`); };
/** The eight-bit pixels of an ImageData. */
const plainPixels = (d) => { const a = d.data; if (a instanceof Uint8ClampedArray) return a; const out = new Uint8ClampedArray(a.length); for (let i = 0; i < a.length; i++) out[i] = a[i] * 255; return out; };
class ImageBitmap {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get width() { return of(this).board?.w ?? 0; } get height() { return of(this).board?.h ?? 0; }
  close() { const s = of(this); if (s.board) $.board("drop", s.board.key); s.board = null; }
}
const newBitmap = (board) => { const b = new ImageBitmap(own); of(b).board = board; return b; };
const createImageBitmap = async function createImageBitmap(from, ...rest) {
  need(arguments, 1, "createImageBitmap"); let x, y, w, h, how;
  if (rest.length >= 4) { [x, y, w, h, how] = rest; x = Math.trunc(x); y = Math.trunc(y); w = Math.trunc(w); h = Math.trunc(h); if (!w || !h) throw new RangeError("A part without pixels can't be taken."); } else { if (rest.length > 1) throw new TypeError("createImageBitmap takes a whole box."); [how] = rest; }
  how ??= {}; if (how.resizeWidth !== undefined && !(how.resizeWidth >>> 0) || how.resizeHeight !== undefined && !(how.resizeHeight >>> 0)) oops("InvalidStateError", "The picture can't be shrunk to nothing.");
  let src;
  if (from instanceof Blob) {
    const key = `canvas:${++boards}`, size = $.board("unpack", key, from.type, await from.arrayBuffer()); if (!size) oops("InvalidStateError", "The picture can't be read.");
    const f = $.board("source", key); src = { key, w: size[0], h: size[1], kx: f[3] / size[0], ky: f[4] / size[1], drop: true };
  } else if (from instanceof ImageData) {
    const d = plainPixels(from); if (!d.length) oops("InvalidStateError", "The pixels have gone elsewhere."); const b = new Board(from.width, from.height); $.board("put", b.key, whole_(bytesOf(d)), b.w, 0, 0, [0, 0, b.w, b.h]); src = { key: b.key, w: b.w, h: b.h, kx: 1, ky: 1, keep: b };
  } else { src = sourceOf(from, "createImageBitmap"); if (!src) oops("InvalidStateError", "The picture isn't there."); }
  x ??= 0; y ??= 0; w ??= src.w; h ??= src.h; if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; }
  const tw = how.resizeWidth !== undefined ? how.resizeWidth >>> 0 : how.resizeHeight !== undefined ? Math.ceil(w * (how.resizeHeight >>> 0) / h) : w, th = how.resizeHeight !== undefined ? how.resizeHeight >>> 0 : how.resizeWidth !== undefined ? Math.ceil(h * tw / w) : h;
  const flip = how.imageOrientation === "flipY", smooth = how.resizeQuality !== "pixelated";
  let b;
  if (x >= 0 && y >= 0 && x + w <= src.w && y + h <= src.h) b = copyBoard(src, x, y, w, h, tw, th, flip, smooth);
  else { const c = new Board(w, h), r = newRoad(); roadBox(r, upright, -x, -y, src.w, src.h); $.board("picture", c.key, r.p, [0, 0, src.w * src.kx, src.h * src.ky, -x, -y, src.w, src.h, 1], src.key, [...upright, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10], ""); c.tainted = !!src.tainted; b = copyBoard({ key: c.key, kx: 1, ky: 1, tainted: c.tainted }, 0, 0, w, h, tw, th, flip, smooth); }
  if (src.drop) $.board("drop", src.key); return newBitmap(b);
};

// Fonts

const fontBox = () => fontBox.e ??= document.createElement("div");
const keywordOf = (list, k) => list.includes(k);
/** Reads a font the way a stylesheet does, or answers nothing. */
const readFont = (v, o) => {
  const s = fontBox().style; s.cssText = ""; s.font = v; if (!s.fontSize || /^(inherit|initial|unset|revert|revert-layer)$/i.test(v.trim()) || /var\(/i.test(v)) return null;
  const e = of(o).canvas, shown = e?.isConnected ? (k) => $.call($.style, e, k) : () => "", size = s.fontSize;
  const px = /^[\d.]+px$/.test(size) ? parseFloat(size) : $.board("reach", "font-size", size, parseFloat(shown("font-size")) || 10, rootSize()), w = s.fontWeight, weight = w === "bold" ? 700 : w === "normal" ? 400 : w === "bolder" || w === "lighter" ? $.board("reach", "font-weight", w, 10) : +w || 400;
  const style = s.fontStyle, caps = s.fontVariantCaps ?? s.fontVariant, stretch = s.fontStretch, shownAs = [style !== "normal" ? style : "", caps && caps !== "normal" ? caps : "", weight === 400 ? "" : weight === 700 ? "bold" : String(weight), stretch && stretch !== "normal" && stretch !== "100%" ? stretch : "", `${+px.toFixed(4)}px`, s.fontFamily].filter((x) => x).join(" ");
  return { shown: shownAs, size: px, weight, italic: +(/^(italic|oblique)/.test(style)), family: s.fontFamily };
};
/** The size of the page's own font, which `rem` goes by. */
const rootSize = () => { const e = document.documentElement; return e ? parseFloat($.call($.style, e, "font-size")) || 16 : 16; };
const spacing = (v, f) => { const s = fontBox().style; s.cssText = ""; s.letterSpacing = v; const t = s.letterSpacing; return t && !/^(normal|inherit|initial|unset|revert|revert-layer)$/i.test(t) && !/%|var\(/.test(v) ? { shown: t, px: (em) => $.board("reach", "letter-spacing", t, em, rootSize()) } : null; };
class TextMetrics { constructor(key, n) { if (key !== own) throw new TypeError("Illegal constructor"); of(this).n = n; } }
"width actualBoundingBoxLeft actualBoundingBoxRight fontBoundingBoxAscent fontBoundingBoxDescent actualBoundingBoxAscent actualBoundingBoxDescent emHeightAscent emHeightDescent hangingBaseline alphabeticBaseline ideographicBaseline".split(" ").forEach((k, i) => Object.defineProperty(TextMetrics.prototype, k, { get() { return of(this).n[i]; }, enumerable: true, configurable: true }));

// Contexts

const freshLook = () => ({ m: upright, fill: { shown: "#000000", dye: [0, 0, 0, 0, 255] }, stroke: { shown: "#000000", dye: [0, 0, 0, 0, 255] }, alpha: 1, op: 0, clip: 0, shade: { shown: "rgba(0, 0, 0, 0)", dye: [0, 0, 0, 0, 0] }, sx: 0, sy: 0, blur: 0, wide: 1, cap: "butt", join: "miter", miter: 10, dash: [], from: 0, font: { shown: "10px sans-serif", size: 10, weight: 400, italic: 0, family: "sans-serif" }, align: "start", base: "alphabetic", way: "inherit", lang: "inherit", letters: { shown: "0px", px: () => 0 }, words: { shown: "0px", px: () => 0 }, kern: "auto", stretch: "normal", caps: "normal", render: "auto", smooth: true, quality: "low", filter: "none" });
/** The state as the native side reads it. */
const lookOf = (n, op = n.op) => [...n.m, n.alpha, op, n.clip, ...n.shade.dye.slice(1), n.sx, n.sy, n.blur, n.font.size];
const filterOf = (n) => n.filter === "none" ? "" : n.filter;
const pencilOf = (n) => [n.wide, ["butt", "round", "square"].indexOf(n.cap), ["miter", "round", "bevel"].indexOf(n.join), n.miter, n.from, ...n.dash];
const layRoad = (o, p, even, pencil, paint) => { const s = of(o), n = s.now, [dye, key] = dyeOf(paint, n.smooth); if (paint instanceof CanvasPattern && of(paint).board.tainted) s.board.tainted = true; $.board("lay", inked(s), p, even, pencil, dye, key, lookOf(n), filterOf(n)); };
const ruleOf = (v) => { if (v === undefined) return false; v = str(v); if (v !== "nonzero" && v !== "evenodd") throw new TypeError(`'${v}' is not a fill rule.`); return v === "evenodd"; };
/** A path and a rule, of which the path may be left out. */
const pathAndRule = (o, a, b) => a instanceof Path2D ? [turnedRoad(a, of(o).now.m), ruleOf(b)] : [roadOf(o).p, ruleOf(a)];
const turnedRoad = (path, m) => { const r = newRoad(); addRoad(r, roadOf(path).p, m); return r.p; };
const boxRoad = (m, x, y, w, h) => { const r = newRoad(); roadBox(r, m, x, y, w, h); return r.p; };
const setTurn = (o, m) => { of(o).now.m = m; };
const wayOf = (o) => { const n = of(o).now, e = of(o).canvas; return n.way !== "inherit" ? n.way : e instanceof HTMLElement && e.isConnected ? $.call($.style, e, "direction") || "ltr" : e instanceof HTMLElement ? "ltr" : "ltr"; };
const restoreAll = (o) => { const s = of(o); for (const n of [...s.saved, s.now]) if (n?.clip) $.board("unclip", "", n.clip); s.saved = []; s.now = freshLook(); s.road = newRoad(); };
/** Measures words, waiting for the fonts of this machine that they need. */
const measureWords = (...l) => { let m; for (let i = 0; i < 9; i++) { m = $.board("words", "", ...l, [], [], "", []); if (!m[10] || !$.askNow("FONT", "", [], "")) break; } return m; };
/** Where words go: their numbers, and how far they reach. */
const placeWords = (o, text, x, y, most) => {
  const n = of(o).now, f = n.font, em = f.size, kern = +(n.kern !== "none"), num = (squeeze, X, Y) => [f.size, f.weight, f.italic, n.letters.px(em), n.words.px(em), squeeze, X, Y, kern, +(wayOf(o) === "rtl")];
  text = text.toWellFormed().replace(/[\t\n\f\r\v]/g, " "); const [wide, up, down, x0, y0, x1, y1, top, hang, stand] = measureWords(text, f.family, num(1, 0, 0));
  const squeeze = most !== undefined && wide > most ? most / wide : 1, w = wide * squeeze, rtl = wayOf(o) === "rtl", side = n.align === "center" ? 0.5 : n.align === "left" || n.align === (rtl ? "end" : "start") ? 0 : 1;
  const emUp = top * em, emDown = em - emUp, drop = { top: emUp, hanging: hang * em, middle: (emUp - emDown) / 2, alphabetic: 0, ideographic: stand * em, bottom: -emDown }[n.base];
  return { text, family: f.family, numbers: num(squeeze, x - w * side, y + drop), wide, side, squeeze, drop, up, down, emUp, emDown, hang: hang * em, stand: stand * em, box: [x0, y0, x1, y1] };
};
const drawWords = (o, text, x, y, most, paint, pencil) => {
  text = str(text); x = +x; y = +y; if (most !== undefined) { most = +most; if (Number.isNaN(most) || most <= 0) return; if (!Number.isFinite(most)) return; } if (!allFinite(x, y)) return;
  const s = of(o), n = s.now, t = placeWords(o, text, x, y, most), [dye, key] = dyeOf(paint, n.smooth); $.board("words", inked(s), t.text, t.family, t.numbers, pencil, dye, key, lookOf(n), filterOf(n));
};
const enforceLong = (v, what) => { v = Number(v); if (!Number.isFinite(v)) throw new TypeError(`${what} is not a number.`); v = Math.trunc(v); if (v < -2147483648 || v > 2147483647) throw new TypeError(`${what} is out of range.`); return v + 0; };
const cleanBoard = (o) => { if (of(o).board.tainted) oops("SecurityError", "The canvas holds pictures of another site."); };
const makePaint = (o, k) => ({ get() { const v = of(this).now[k]; return isPaint(v) ? v : v.shown; }, set(v) { if (isPaint(v)) { of(this).now[k] = v; return; } const c = readInk(str(v), this); if (c) of(this).now[k] = c; }, enumerable: true, configurable: true });
const numberDial = (k, ok) => ({ get() { return of(this).now[k]; }, set(v) { v = +v; if (Number.isFinite(v) && ok(v)) of(this).now[k] = v; }, enumerable: true, configurable: true });
const wordDial = (k, list) => ({ get() { return of(this).now[k]; }, set(v) { v = str(v); if (keywordOf(list, v)) of(this).now[k] = v; }, enumerable: true, configurable: true });
const contextMembers = {
  save() { const s = of(this); s.saved.push({ ...s.now }); },
  restore() { const s = of(this), was = s.saved.pop(); if (!was) return; if (s.now.clip && s.now.clip !== was.clip) $.board("unclip", "", s.now.clip); s.now = was; },
  reset() { restoreAll(this); const s = of(this); clearBoard(s); },
  isContextLost() { return false; },
  scale(x, y) { need(arguments, 2, "scale"); if (allFinite(x = +x, y = +y)) setTurn(this, joinTurns(of(this).now.m, [x, 0, 0, y, 0, 0])); },
  rotate(a) { need(arguments, 1, "rotate"); if (allFinite(a = +a)) setTurn(this, joinTurns(of(this).now.m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0])); },
  translate(x, y) { need(arguments, 2, "translate"); if (allFinite(x = +x, y = +y)) setTurn(this, joinTurns(of(this).now.m, [1, 0, 0, 1, x, y])); },
  transform(a, b, c, d, e, f) { need(arguments, 6, "transform"); const m = [+a, +b, +c, +d, +e, +f]; if (allFinite(...m)) setTurn(this, joinTurns(of(this).now.m, m)); },
  getTransform() { return new DOMMatrix(of(this).now.m); },
  setTransform(a = {}, ...rest) { let m; if (rest.length === 0) m = flatMatrix(a); else { need(arguments, 6, "setTransform"); m = [a, ...rest].slice(0, 6).map(Number); } if (allFinite(...m)) setTurn(this, m); },
  resetTransform() { setTurn(this, upright); },
  createLinearGradient(x0, y0, x1, y1) { need(arguments, 4, "createLinearGradient"); const n = [+x0, +y0, +x1, +y1]; if (!allFinite(...n)) throw new TypeError("The gradient's numbers have to be finite."); return newGradient([1, ...n]); },
  createRadialGradient(x0, y0, r0, x1, y1, r1) { need(arguments, 6, "createRadialGradient"); const n = [+x0, +y0, +r0, +x1, +y1, +r1]; if (!allFinite(...n)) throw new TypeError("The gradient's numbers have to be finite."); if (n[2] < 0 || n[5] < 0) oops("IndexSizeError", "A radius can't be negative."); return newGradient([2, ...n]); },
  createConicGradient(a, x, y) { need(arguments, 3, "createConicGradient"); const n = [+a, +x, +y]; if (!allFinite(...n)) throw new TypeError("The gradient's numbers have to be finite."); return newGradient([3, ...n]); },
  createPattern(image, repeat) {
    need(arguments, 2, "createPattern"); repeat = repeat === null ? "" : str(repeat); const src = sourceOf(image, "createPattern");
    if (!["", "repeat", "repeat-x", "repeat-y", "no-repeat"].includes(repeat)) oops("SyntaxError", `'${repeat}' is not a way to repeat.`); if (!src) return null;
    const p = new CanvasPattern(own), s = of(p); s.board = copyBoard(src, 0, 0, src.w, src.h, Math.max(1, Math.round(src.w)), Math.max(1, Math.round(src.h))); s.w = s.board.w; s.h = s.board.h; s.m = upright; s.across = repeat === "" || repeat === "repeat" || repeat === "repeat-x"; s.down = repeat === "" || repeat === "repeat" || repeat === "repeat-y"; return p;
  },
  clearRect(x, y, w, h) { need(arguments, 4, "clearRect"); if (!allFinite(x = +x, y = +y, w = +w, h = +h) || !w || !h) return; const s = of(this), n = s.now; $.board("lay", inked(s), boxRoad(n.m, x, y, w, h), false, [], [0, 0, 0, 0, 255], "", lookOf(n, 26), ""); if (s.solid) fillSolid(s); },
  fillRect(x, y, w, h) { need(arguments, 4, "fillRect"); if (!allFinite(x = +x, y = +y, w = +w, h = +h) || !w || !h) return; const n = of(this).now; layRoad(this, boxRoad(n.m, x, y, w, h), false, [], n.fill); },
  strokeRect(x, y, w, h) { need(arguments, 4, "strokeRect"); if (!allFinite(x = +x, y = +y, w = +w, h = +h) || !w && !h) return; const n = of(this).now; layRoad(this, boxRoad(n.m, x, y, w, h), false, pencilOf(n), n.stroke); },
  beginPath() { of(this).road = newRoad(); },
  fill(a, b) { const [p, even] = pathAndRule(this, a, b); layRoad(this, p, even, [], of(this).now.fill); },
  stroke(path) { const n = of(this).now; if (path !== undefined && !(path instanceof Path2D)) throw new TypeError("stroke takes a Path2D."); layRoad(this, path ? turnedRoad(path, n.m) : roadOf(this).p, false, pencilOf(n), n.stroke); },
  clip(a, b) { const s = of(this), [p, even] = pathAndRule(this, a, b), was = s.now.clip, below = s.saved.at(-1)?.clip ?? 0; s.now.clip = $.board("clip", s.board.key, p, even, was); if (was && was !== below) $.board("unclip", "", was); },
  isPointInPath(a, b, c, d) { if (a instanceof Path2D) { need(arguments, 3, "isPointInPath"); const even = ruleOf(d); if (!allFinite(b = +b, c = +c)) return false; return $.board("hit", "", turnedRoad(a, of(this).now.m), even, [], [...of(this).now.m], b, c); } need(arguments, 2, "isPointInPath"); if (arguments.length > 3 || a === null || typeof a === "object" && !(a instanceof Path2D) && arguments.length >= 3) throw new TypeError("isPointInPath takes a Path2D."); const even = ruleOf(c); if (!allFinite(a = +a, b = +b)) return false; return $.board("hit", "", roadOf(this).p, even, [], [...of(this).now.m], a, b); },
  isPointInStroke(a, b, c) { const n = of(this).now; let p = roadOf(this).p, x = a, y = b; if (arguments.length >= 3) { if (!(a instanceof Path2D)) throw new TypeError("isPointInStroke takes a Path2D."); p = turnedRoad(a, n.m); x = b; y = c; } else need(arguments, 2, "isPointInStroke"); if (!allFinite(x = +x, y = +y)) return false; return $.board("hit", "", p, false, pencilOf(n), [...n.m], x, y); },
  drawFocusIfNeeded(a, b) { const e = b ?? a, s = of(this); if (!(e instanceof Element)) throw new TypeError("drawFocusIfNeeded takes an element."); if (e !== focused || !(s.canvas instanceof HTMLElement) || !s.canvas.contains(e)) return; const keep = s.now; s.now = { ...freshLook(), m: upright, clip: keep.clip, stroke: { dye: [0, 0, 95, 204, 255] }, wide: 2 }; layRoad(this, b ? turnedRoad(a, keep.m) : roadOf(this).p, false, pencilOf(s.now), s.now.stroke); s.now = keep; },
  fillText(text, x, y, most) { need(arguments, 3, "fillText"); drawWords(this, text, x, y, most, of(this).now.fill, []); },
  strokeText(text, x, y, most) { need(arguments, 3, "strokeText"); const n = of(this).now; drawWords(this, text, x, y, most, n.stroke, pencilOf(n)); },
  measureText(text) { need(arguments, 1, "measureText"); const t = placeWords(this, str(text), 0, 0), off = t.wide * t.side, [x0, y0, x1, y1] = t.box; return new TextMetrics(own, [t.wide, off - x0, x1 - off, t.up - t.drop, t.down + t.drop, -y0 - t.drop, y1 + t.drop, t.emUp - t.drop, t.emDown + t.drop, t.hang - t.drop, -t.drop + 0, t.stand - t.drop]); },
  drawImage(image, ...n) {
    need(arguments, 3, "drawImage"); if (![2, 4, 8].includes(Math.min(n.length, 8)) && n.length < 8) throw new TypeError("drawImage takes 3, 5 or 9 arguments."); n = n.slice(0, 8).map(Number); const s = of(this), src = sourceOf(image, "drawImage"); if (!src || !allFinite(...n)) return;
    let [x, y, w, h, X, Y, W, H] = n.length === 8 ? n : [0, 0, src.w, src.h, n[0], n[1], n[2] ?? src.w, n[3] ?? src.h];
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } if (!w || !h || !W || !H) return;
    // Only what the picture has can be drawn.
    const a = Math.max(x, 0), b = Math.max(y, 0), c = Math.min(x + w, src.w), d = Math.min(y + h, src.h); if (c <= a || d <= b) return;
    if (W < 0) { X += W; W = -W; } if (H < 0) { Y += H; H = -H; } X += (a - x) * W / w; Y += (b - y) * H / h; W *= (c - a) / w; H *= (d - b) / h;
    if (src.tainted) s.board.tainted = true; if (!src.key) { if (s.now.op === 0) return; }
    $.board("picture", inked(s), boxRoad(s.now.m, X, Y, W, H), [a * src.kx, b * src.ky, (c - a) * src.kx, (d - b) * src.ky, X, Y, W, H, +s.now.smooth], src.key, lookOf(s.now), filterOf(s.now));
  },
  createImageData(a, b, how) { if (a instanceof ImageData) return new ImageData(a.width, a.height, { colorSpace: a.colorSpace, pixelFormat: a.pixelFormat }); need(arguments, 2, "createImageData"); a = enforceLong(a, "The width"); b = enforceLong(b, "The height"); if (!a || !b) oops("IndexSizeError", "A picture without pixels can't be made."); if (Math.abs(a) * Math.abs(b) > mostPixels) throw new RangeError("That is too large."); return new ImageData(Math.abs(a), Math.abs(b), how); },
  getImageData(x, y, w, h, how) {
    need(arguments, 4, "getImageData"); x = enforceLong(x, "x"); y = enforceLong(y, "y"); w = enforceLong(w, "The width"); h = enforceLong(h, "The height"); settingsOf(how); if (!w || !h) oops("IndexSizeError", "A part without pixels can't be read."); cleanBoard(this);
    if (w < 0) { x += w; w = -w; } if (h < 0) { y += h; h = -h; } if (w * h > mostPixels) throw new RangeError("That is too large.");
    const b = new Uint8ClampedArray($.board("get", of(this).board.key, x, y, w, h)); if (how?.pixelFormat === "rgba-float16") return new ImageData(Float16Array.from(b, (v) => v / 255), w, h, how); return new ImageData(b, w, h, how);
  },
  putImageData(d, x, y, ...part) {
    need(arguments, 3, "putImageData"); if (!(d instanceof ImageData)) throw new TypeError("putImageData takes an ImageData."); x = enforceLong(x, "x"); y = enforceLong(y, "y"); if (part.length && part.length < 4) throw new TypeError("putImageData takes 3 or 7 arguments.");
    let [a, b, w, h] = part.length ? part.map((v) => enforceLong(v, "The part")) : [0, 0, d.width, d.height]; const px = plainPixels(d); if (!px.length) oops("InvalidStateError", "The pixels have gone elsewhere.");
    if (w < 0) { a += w; w = -w; } if (h < 0) { b += h; h = -h; } if (a < 0) { w += a; a = 0; } if (b < 0) { h += b; b = 0; } w = Math.min(w, d.width - a); h = Math.min(h, d.height - b); if (w <= 0 || h <= 0) return;
    const s = of(this); $.board("put", inked(s), whole_(bytesOf(px)), d.width, x, y, [a, b, w, h]); if (s.solid) fillSolid(s);
  },
  setLineDash(list) { need(arguments, 1, "setLineDash"); if (list === null || typeof list !== "object") throw new TypeError("setLineDash takes a list."); const l = [...list].map(Number); if (l.some((v) => !Number.isFinite(v) || v < 0)) return; of(this).now.dash = l.length % 2 ? [...l, ...l] : l; },
  getLineDash() { return [...of(this).now.dash]; },
  getContextAttributes() { const s = of(this); return { alpha: !s.solid, colorSpace: s.how.colorSpace ?? "srgb", colorType: s.how.colorType ?? "unorm8", desynchronized: !!s.how.desynchronized, willReadFrequently: !!s.how.willReadFrequently, toneMapping: { mode: "standard" } }; },
};
/** Gives a canvas that shows nothing through its opaque black back. */
const fillSolid = (s) => $.board("lay", inked(s), boxRoad(upright, 0, 0, s.board.w, s.board.h), false, [], [0, 0, 0, 0, 255], "", [...upright, 1, 4, 0, 0, 0, 0, 0, 0, 0, 0, 10], "");
const clearBoard = (s) => { s.board.reset(s.board.w, s.board.h); if (s.solid) fillSolid(s); };
const contextDials = {
  globalAlpha: numberDial("alpha", (v) => v >= 0 && v <= 1), globalCompositeOperation: { get() { return blendings[of(this).now.op]; }, set(v) { const i = blendings.indexOf(str(v)); if (i >= 0 && i !== 26) of(this).now.op = i; }, enumerable: true, configurable: true },
  imageSmoothingEnabled: { get() { return of(this).now.smooth; }, set(v) { of(this).now.smooth = !!v; }, enumerable: true, configurable: true }, imageSmoothingQuality: wordDial("quality", ["low", "medium", "high"]),
  strokeStyle: makePaint(null, "stroke"), fillStyle: makePaint(null, "fill"),
  shadowOffsetX: numberDial("sx", () => true), shadowOffsetY: numberDial("sy", () => true), shadowBlur: numberDial("blur", (v) => v >= 0), shadowColor: { get() { return of(this).now.shade.shown; }, set(v) { const c = readInk(str(v), this); if (c) of(this).now.shade = c; }, enumerable: true, configurable: true },
  filter: { get() { return of(this).now.filter; }, set(v) { v = str(v); const s = fontBox().style; s.cssText = ""; s.filter = v; if (s.filter && !/^(inherit|initial|unset|revert|revert-layer)$/i.test(s.filter) && !/var\(/.test(v)) of(this).now.filter = lower(s.filter) === "none" ? "none" : v; }, enumerable: true, configurable: true },
  lineWidth: numberDial("wide", (v) => v > 0), lineCap: wordDial("cap", ["butt", "round", "square"]), lineJoin: wordDial("join", ["round", "bevel", "miter"]), miterLimit: numberDial("miter", (v) => v > 0), lineDashOffset: numberDial("from", () => true),
  lang: { get() { return of(this).now.lang; }, set(v) { of(this).now.lang = str(v); }, enumerable: true, configurable: true },
  font: { get() { return of(this).now.font.shown; }, set(v) { const f = readFont(str(v), this); if (f) of(this).now.font = f; }, enumerable: true, configurable: true },
  textAlign: wordDial("align", ["start", "end", "left", "right", "center"]), textBaseline: wordDial("base", ["top", "hanging", "middle", "alphabetic", "ideographic", "bottom"]), direction: wordDial("way", ["ltr", "rtl", "inherit"]),
  letterSpacing: { get() { return of(this).now.letters.shown; }, set(v) { const s = spacing(str(v)); if (s) of(this).now.letters = s; }, enumerable: true, configurable: true }, wordSpacing: { get() { return of(this).now.words.shown; }, set(v) { const s = spacing(str(v)); if (s) of(this).now.words = s; }, enumerable: true, configurable: true },
  fontKerning: wordDial("kern", ["auto", "normal", "none"]), fontStretch: wordDial("stretch", ["ultra-condensed", "extra-condensed", "condensed", "semi-condensed", "normal", "semi-expanded", "expanded", "extra-expanded", "ultra-expanded"]), fontVariantCaps: wordDial("caps", ["normal", "small-caps", "all-small-caps", "petite-caps", "all-petite-caps", "unicase", "titling-caps"]), textRendering: wordDial("render", ["auto", "optimizeSpeed", "optimizeLegibility", "geometricPrecision"]),
};
class CanvasRenderingContext2D { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get canvas() { return of(this).canvas; } }
class OffscreenCanvasRenderingContext2D { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get canvas() { return of(this).canvas; } }
class ImageBitmapRenderingContext {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get canvas() { return of(this).canvas; }
  transferFromImageBitmap(b) { need(arguments, 1, "transferFromImageBitmap"); const s = of(this); if (b === null) { s.board.reset(s.canvas.width, s.canvas.height); return; } if (!(b instanceof ImageBitmap)) throw new TypeError("transferFromImageBitmap takes an ImageBitmap."); const from = of(b).board; if (!from) oops("InvalidStateError", "The picture has been let go."); s.board.w = from.w; s.board.h = from.h; s.board.tainted = from.tainted; $.board("move", from.key, s.board.key); of(b).board = null; }
}
for (const C of [CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D]) { mix(C, roadMembers, contextMembers); Object.defineProperties(C.prototype, contextDials); for (const k of Object.keys(roadMembers).concat(Object.keys(contextMembers))) { const d = Object.getOwnPropertyDescriptor(C.prototype, k); Object.defineProperty(C.prototype, k, { ...d, enumerable: true }); } }
const boardOf = (o) => of(o).paint ? of(of(o).paint).board : null;
/** The way to draw on a canvas, which stays the one that was asked for first. */
const contextOf = (o, kind, how, C) => {
  const s = of(o); kind = str(kind); if (kind !== "2d" && kind !== "bitmaprenderer") return null; if (s.paint) return s.kind === kind ? s.paint : null;
  how = how === null || typeof how !== "object" && typeof how !== "function" ? {} : how; const p = {}; for (const k of ["alpha", "colorSpace", "colorType", "desynchronized", "willReadFrequently"]) p[k] = how[k]; if (p.colorSpace !== undefined && !/^(srgb|display-p3)(-linear)?$/.test(str(p.colorSpace))) throw new TypeError(`There is no color space '${p.colorSpace}'.`); if (p.colorType !== undefined && !/^(unorm8|float16)$/.test(str(p.colorType))) throw new TypeError(`There is no color type '${p.colorType}'.`);
  if (s.paint) return s.kind === kind ? s.paint : null;
  const c = new (kind === "2d" ? C : ImageBitmapRenderingContext)(own), t = of(c); t.canvas = o; t.how = p; t.solid = kind === "2d" && p.alpha !== undefined && !p.alpha; t.board = new Board(o.width, o.height); t.saved = []; t.now = freshLook(); t.road = newRoad();
  s.kind = kind; s.paint = c; if (t.solid) fillSolid(t); if (o instanceof HTMLElement) $.board("show", t.board.key, o); else if (s.shownBy) $.board("show", t.board.key, s.shownBy); return c;
};
/** Empties a canvas whose size was set, even to what it was. */
const resizeCanvas = (o) => { const c = of(o).paint; if (!c) return; const t = of(c); if (t.saved) restoreAll(c); t.board.w = o.width; t.board.h = o.height; clearBoard(t); };
/** A canvas as a file. Whatever kind is asked for, it is a PNG. */
const pngOf = (o) => { const w = o.width, h = o.height; if (!w || !h) return null; const b = boardOf(o); if (b) return $.board("png", b.key); return $.board("png", new Board(w, h).key); };
const cleanCanvas = (o) => { if (boardOf(o)?.tainted) oops("SecurityError", "The canvas holds pictures of another site."); };
class OffscreenCanvas extends EventTarget {
  constructor(w, h) { super(); need(arguments, 2, "OffscreenCanvas"); const s = of(this); s.w = enforceSize(w); s.h = enforceSize(h); }
  get width() { return of(this).w; } set width(v) { of(this).w = enforceSize(v); resizeCanvas(this); } get height() { return of(this).h; } set height(v) { of(this).h = enforceSize(v); resizeCanvas(this); }
  getContext(kind, how = null) { need(arguments, 1, "getContext"); if (!["2d", "bitmaprenderer", "webgl", "webgl2", "webgpu"].includes(str(kind))) throw new TypeError(`There is no context '${kind}'.`); return contextOf(this, kind, how, OffscreenCanvasRenderingContext2D); }
  transferToImageBitmap() { const c = of(this).paint; if (!c) oops("InvalidStateError", "The canvas has not been drawn on."); const t = of(c), b = copyBoard({ key: t.board.key, kx: 1, ky: 1, tainted: t.board.tainted }, 0, 0, t.board.w, t.board.h); clearBoard(t); return newBitmap(b); }
  convertToBlob() { try { cleanCanvas(this); const d = pngOf(this); if (!d) oops("IndexSizeError", "The canvas has no pixels."); return Promise.resolve(new Blob([d], { type: "image/png" })); } catch (e) { return Promise.reject(e); } }
}
const enforceSize = (v) => { v = Number(v); if (!Number.isFinite(v) || Math.trunc(v) < 0) throw new TypeError("That is not a size."); return Math.trunc(v); };
handlers(OffscreenCanvas.prototype, ["contextlost", "contextrestored"]);
expose(Path2D, CanvasGradient, CanvasPattern, TextMetrics, ImageData, ImageBitmap, CanvasRenderingContext2D, OffscreenCanvasRenderingContext2D, ImageBitmapRenderingContext, OffscreenCanvas);
$.hide(window, "createImageBitmap", createImageBitmap, 7);
