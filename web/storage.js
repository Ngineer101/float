// localStorage and sessionStorage

/** What is kept, which the storage objects of all the page's windows share. */
const keptArea = (lasts) => {
  const a = { map: null, size: 0, keys: null, late: false, lasts };
  a.fill = (l) => { a.map = new Map(l); a.keys = null; a.size = 0; for (const [k, v] of a.map) a.size += k.length + v.length; };
  a.save = () => { if (!a.late) return; a.late = false; $.store(lasts, [...a.map].flat()); };
  a.fill($.stored(lasts));
  return a;
};
const areas = { local: keptArea(true), session: keptArea(false) };
/** The frames that have a window of their own, as far as it is here. */
const framesHere = new Set();
const windowsHere = () => { const out = [window]; for (const e of framesHere) if (!e.isConnected) framesHere.delete(e); else if (!of(e).frame?.away && of(e).frame) out.push(of(e).frame.window); return out; };
/** Tells every window but the one that did it that something kept has changed. */
const tellKept = (a, key, oldValue, newValue, url, by) => {
  for (const w of windowsHere()) if (w !== by) queueTask(() => fire(w, "storage", { key, oldValue, newValue, url, storageArea: a.lasts ? w.localStorage : w.sessionStorage }, StorageEvent));
};
const ROOM = 5 * 1024 * 1024;
const changeKept = (o, key, v) => {
  const { area: a, view } = of(o), was = a.map.get(key) ?? null;
  if (v === was) return;
  const size = a.size + (v === null ? 0 : key.length + v.length) - (was === null ? 0 : key.length + was.length);
  if (size > ROOM && size > a.size) throw new QuotaExceededError("There is no more room.");
  a.size = size;
  if (v === null || was === null) a.keys = null;
  if (v === null) a.map.delete(key); else a.map.set(key, v);
  // What is kept goes out once for all that a script changes.
  if (!a.late) { a.late = true; queueTask(a.save); }
  tellKept(a, key, was, v, view.document.URL, view);
};
class Storage {
  constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); }
  get length() { return of(this).area.map.size; }
  key(i) { need(arguments, 1, "key"); const a = of(this).area; return (a.keys ??= [...a.map.keys()])[i >>> 0] ?? null; }
  getItem(k) { need(arguments, 1, "getItem"); return of(this).area.map.get(str(k)) ?? null; }
  setItem(k, v) { need(arguments, 2, "setItem"); k = str(k); changeKept(this, k, str(v)); }
  removeItem(k) { need(arguments, 1, "removeItem"); changeKept(this, str(k), null); }
  clear() { const { area: a, view } = of(this); if (!a.map.size) return; a.fill([]); if (!a.late) { a.late = true; queueTask(a.save); } tellKept(a, null, null, null, view.document.URL, view); }
}
const keptAt = (o, k) => typeof k === "string" && !(k in o) ? of(o).area.map.get(k) : undefined;
const storageTraps = {
  get(o, k, self) { return keptAt(o, k) ?? Reflect.get(o, k, self); },
  set(o, k, v, self) { if (typeof k !== "string") return Reflect.set(o, k, v); if (own.get(self) !== of(o)) return Reflect.set(o, k, v, self); changeKept(o, k, str(v)); return true; },
  deleteProperty(o, k) { if (keptAt(o, k) === undefined) return Reflect.deleteProperty(o, k); changeKept(o, k, null); return true; },
  defineProperty(o, k, d) { if (typeof k !== "string") return Reflect.defineProperty(o, k, d); if (d.get || d.set) return false; changeKept(o, k, str(d.value)); return true; },
  has(o, k) { return k in o || keptAt(o, k) !== undefined; },
  ownKeys(o) { return [...[...of(o).area.map.keys()].filter((k) => !(k in o)), ...Reflect.ownKeys(o)]; },
  getOwnPropertyDescriptor(o, k) { const v = keptAt(o, k); return v === undefined ? Reflect.getOwnPropertyDescriptor(o, k) : { value: v, writable: true, enumerable: true, configurable: true }; },
  preventExtensions() { return false; },
};
/** The storage object of a window. */
const storageOf = (view, which) => {
  const s = of(view).kept ??= {};
  if (s[which]) return s[which];
  const o = new Storage(own); of(o).area = areas[which]; of(o).view = view;
  const p = s[which] = new Proxy(o, storageTraps); own.set(p, of(o));
  return p;
};
StorageEvent.prototype.initStorageEvent = function (type, bubbles = false, cancelable = false, key = null, oldValue = null, newValue = null, url = "", storageArea = null) {
  need(arguments, 1, "initStorageEvent"); if (of(this).busy) return;
  this.initEvent(type, !!bubbles, !!cancelable);
  const text = (v) => v === null ? null : str(v);
  Object.assign(of(this).more, { key: text(key), oldValue: text(oldValue), newValue: text(newValue), url: str(url), storageArea });
};
