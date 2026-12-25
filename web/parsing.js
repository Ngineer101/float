// Reading markup, with scripts that may write more of it

/** Whether a document's parser is at work, and what it waits for. */
const readerIn = (d) => { const p = of(d).parser; return p && !p.over ? p : null; };
const setStageOf = (d, v) => { if (d === document) stage = v; else of(d).stage = v; fire(d, "readystatechange"); };
/** Begins to read into a document. `made` tells that a script writes it. */
const startParser = (d, made, done, scripts = true) => { if (!isXml(d)) $.call($.pOpen, d, scripts); return of(d).parser = { made, done, scripts, held: 0, closed: !made, blocked: null, late: [], over: false }; };
/** Runs something while the parser stands still, so that what it writes comes next. */
const during = (d, f) => {
  const p = readerIn(d);
  if (!p) { f(); return; }
  $.call($.pHold, d); p.held++;
  try { f(); } finally { p.held--; $.call($.pFree, d); }
};
/** Starts a script the parser has reached: 0 when done, 1 when nothing can go on without it, 2 when it waits for the end, 3 when it runs whenever it is ready. */
const reach = (d, e) => {
  const s = of(e), src = e.getAttribute("src"), kind = scriptKind(e), p = of(d).parser;
  if (p?.scripts === false || s.started || kind === "" || src === null && e.text === "" || !e.isConnected) return 0;
  s.started = true;
  if (kind === "importmap") { importMap(e.text); return 0; }
  if (kind === "classic" && e.noModule) return 0;
  if (kind === "module") { if (e.hasAttribute("async")) { runModule(e, e.text); return 3; } p.late.push(e); return 2; }
  if (src === null) { during(d, () => execute(e, e.text, d === document ? $.pageUrl() : d.URL)); return 0; }
  if (!e.src) { fire(e, "error"); return 0; }
  if (e.hasAttribute("async")) { loadScript(e, false); return 3; }
  if (e.hasAttribute("defer")) { p.late.push(e); return 2; }
  p.blocked = e;
  if (!p.sync) ask("GET", e.src, ["float-kind", "script"], "", (a) => { if (of(d).parser !== p) return; p.blocked = null; during(d, () => finishScript({ e, got: a })); drive(d); }, false);
  return 1;
};
/** Reads on until a script has to be fetched or the text ends. */
const drive = (d) => {
  const p = readerIn(d);
  while (p && of(d).parser === p && !p.over && !p.blocked) {
    const last = p.closed && !p.held, e = $.call($.pStep, d, last);
    if (d === document) hooks.grown(); else rootTemplates();
    if (!e) { if (last && of(d).parser === p) finishReading(d, p); return; }
    reach(d, e);
  }
};
/** Gives the pictures and frames in a document that was read what they need. */
const settleIn = (d) => { for (const e of $.call($.queryAll, d, "img")) if (!pictures.has(e) && !of(e).asked_) { of(e).asked_ = true; loadImage(e); } if (d === document) for (const e of $.call($.queryAll, d, "link[rel~=stylesheet]")) if (!of(e).got) loadLink(e); for (const e of $.call($.queryAll, d, "iframe")) if (of(e).turn === undefined) loadFrame(e); };
/** Runs what waited for the end of the markup, then tells that the document is there. */
const finishReading = (d, p) => {
  const w = viewOf(d), current = () => of(d).parser === p && (d === document || of(d).view);
  p.over = true; $.call($.pEnd, d);
  setStageOf(d, "interactive");
  const next = () => {
    if (!current()) return;
    const e = p.late.shift();
    if (e && scriptKind(e) === "module") { runModule(e, e.text).then(next); return; }
    if (e) { ask("GET", e.src, ["float-kind", "script"], "", (a) => { if (!current()) return; finishScript({ e, got: a }); next(); }, false); return; }
    fire(d, "DOMContentLoaded", { bubbles: true });
    settleIn(d);
    queueTask(() => afterFrames(d, () => { if (!current()) return; setStageOf(d, "complete"); fire(w, "load"); p.done?.(); }));
  };
  next();
};

/** Empties a document for a script to write anew. */
const openDocument = (d) => {
  if (isXml(d)) oops("InvalidStateError", "Only HTML can be written.");
  const p = readerIn(d), w = viewOf(d);
  if (p && (p.held || p.sync) || d !== document && !of(d).view) return d;
  const bare = (n) => { const s = own.get(n); if (s) s.listeners = s.handlers = undefined; };
  for (const n of [d, ...$.call($.queryAll, d, "*")]) bare(n);
  bare(w);
  replaceAll(d, null);
  const from = own.get(d).view && of(d).url;
  if (from !== undefined && from !== false) of(d).url = document.URL.replace(/#.*/, "");
  const frame = d === document ? null : of(w).frameOf;
  startParser(d, true, frame ? () => fire(frame, "load") : null);
  if (d === document) stage = "loading"; else of(d).stage = "loading";
  return d;
};
const writeInto = (d, text) => {
  if (isXml(d)) oops("InvalidStateError", "Only HTML can be written.");
  let p = readerIn(d);
  if (!p || !(p.held || p.made)) {
    if (p?.sync || running?.hasAttribute("src") && docOf(running) === d) return;
    openDocument(d);
    p = readerIn(d);
    if (!p) return;
  }
  $.call($.pWrite, d, text);
  if (!p.blocked) drive(d);
};
const closeDocument = (d) => { if (isXml(d)) oops("InvalidStateError", "Only HTML can be written."); const p = readerIn(d); if (!p || !p.made || p.closed) return; p.closed = true; if (!p.held && !p.blocked) drive(d); };
