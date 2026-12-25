// Text that is edited in place: the caret, typing, the clipboard, going back, and execCommand

const lineOnly = new Set(["bold", "italic", "underline", "strikethrough", "subscript", "superscript", "backcolor", "forecolor", "hilitecolor", "fontname", "fontsize", "createlink", "unlink", "removeformat", "formatblock", "indent", "outdent", "insertorderedlist", "insertunorderedlist", "inserthorizontalrule", "insertimage", "justifycenter", "justifyfull", "justifyleft", "justifyright"]);
const editKinds = { bold: "formatBold", italic: "formatItalic", underline: "formatUnderline", strikethrough: "formatStrikeThrough", subscript: "formatSubscript", superscript: "formatSuperscript", backcolor: "formatBackColor", forecolor: "formatFontColor", hilitecolor: "formatBackColor", fontname: "formatFontName", fontsize: "", createlink: "insertLink", unlink: "", removeformat: "formatRemove", formatblock: "", indent: "formatIndent", outdent: "formatOutdent", insertorderedlist: "insertOrderedList", insertunorderedlist: "insertUnorderedList", inserthorizontalrule: "insertHorizontalRule", insertimage: "", inserthtml: "", inserttext: "insertText", insertparagraph: "insertParagraph", insertlinebreak: "insertLineBreak", delete: "deleteContentBackward", forwarddelete: "deleteContentForward", justifycenter: "formatJustifyCenter", justifyfull: "formatJustifyFull", justifyleft: "formatJustifyLeft", justifyright: "formatJustifyRight", undo: "historyUndo", redo: "historyRedo", cut: "deleteByCut", paste: "insertFromPaste" };
const alwaysOn = new Set(["copy", "defaultparagraphseparator", "selectall", "stylewithcss", "usecss"]);
/** What the commands ask about the look of an element. */
class StyleSeen { constructor(e) { this.e = e; } }
for (const [k, prop] of Object.entries({ display: "display", whiteSpace: "white-space", backgroundColor: "background-color", verticalAlign: "vertical-align", textDecoration: "text-decoration-line", textAlign: "text-align", fontSize: "font-size", fontWeight: "font-weight", fontStyle: "font-style", fontFamily: "font-family", color: "color" })) Object.defineProperty(StyleSeen.prototype, k, { get() { return $.call($.style, this.e, prop); } });
const pxOf = (v) => { const m = /^([\d.]+)(px|pt|pc|in|cm|mm)$/.exec(str(v)); return m ? m[1] * { px: 1, pt: 4 / 3, pc: 16, in: 96, cm: 96 / 2.54, mm: 96 / 25.4 }[m[2]] : NaN; };
const plainColor = (v) => { const c = $.color(str(v), "ink", "#000000", false); if (!c) return str(v); const a = Math.round(c[4] / 255 * 1000) / 1000; return c[4] === 255 ? `rgb(${c[1]}, ${c[2]}, ${c[3]})` : `rgba(${c[1]}, ${c[2]}, ${c[3]}, ${Math.abs(a * 100 - Math.round(a * 100)) < 0.2 ? Math.round(a * 100) / 100 : a})`; };
const editorOf = (doc) => of(doc).editor_ ??= $.more("editor")(doc, { style: (e) => new StyleSeen(e), color: plainColor, length: pxOf });

/** Whether someone can edit inside an element, and the outermost element that belongs to the same text. */
const canEdit = (n) => { for (let e = n?.nodeType === 1 ? n : n?.parentNode; e; e = e.parentNode) { if (e.nodeType === 9) return e.designMode === "on"; const v = e.nodeType === 1 && e.namespaceURI === HTML ? $.call($.aGet, e, "contenteditable") : null; if (v !== null && v !== false) { const w = lower(v); if (w === "" || w === "true" || w === "plaintext-only") return true; if (w === "false") return false; } } return false; };
const hostFor = (n) => { let out = null; for (let e = n?.nodeType === 1 ? n : n?.parentNode; e?.nodeType === 1 && canEdit(e); e = e.parentNode) out = e; return out; };
const plainOnly = (host) => { for (let e = host; e?.nodeType === 1; e = e.parentNode) { const v = $.call($.aGet, e, "contenteditable"); if (v !== null) return lower(v) === "plaintext-only"; } return false; };
/** The text being edited in a document, which is where its selection is. */
const editedIn = (doc) => { const sel = selectionOf(doc), r = sel && chosenIn(sel); if (!r) return null; const s = of(r), h = hostFor(s.start); return h && (s.start === s.end || hostFor(s.end) === h) ? h : null; };
const docNow = () => focused ? docOf(focused) : document;
/** The text that keys go to. */
const editing = () => { const d = docNow(), h = editedIn(d); return h && (focused === null || d.designMode === "on" || $.call($.nContains, h, focused) || $.call($.nContains, focused, h)) && !(focused && (/^(input|textarea|select|button)$/.test(focused.localName))) ? h : null; };

// Where a caret can go

const isPicture = (e) => /^(img|video|audio|canvas|iframe|object|embed|input|select|textarea|button|hr|meter|progress)$/.test(e.localName) || e.nodeType === 1 && lower($.call($.aGet, e, "contenteditable") ?? "") === "false" || /^inline-(block|flex|grid|table)$/.test($.call($.style, e, "display"));
const inlineOne = (e) => /^(inline|contents)$/.test($.call($.style, e, "display"));
const unseen = (n) => n.nodeType === 1 ? $.call($.style, n, "display") === "none" : n.nodeType !== 3;
/** How many units the character at a place takes, with all that is drawn as one with it. */
const oneAfter = (t, i) => { const m = /^(?:\r\n|(?:\p{RI}\p{RI}|\p{Emoji}(?:\p{EMod}|\ufe0f\u20e3?)?(?:\u200d\p{Emoji}(?:\p{EMod}|\ufe0f)?)+|[^])[\p{M}\p{EMod}\ufe0f\u200d]*)/u.exec(t.slice(i, i + 64)); return m ? m[0].length : 0; };
const oneBefore = (t, i) => { let a = Math.max(0, i - 32); if (/[\udc00-\udfff]/.test(t[a] ?? "") && a > 0) a--; let last = 0; while (a < i) { last = Math.max(1, oneAfter(t.slice(0, i), a)); a += last; } return last || Math.min(i, 1); };
const seenChar = (t, i) => $.textShown(t, i, i + 1) !== "";
/** The next place a caret stops at, one character on or back, without leaving `host`. */
const caretStep = (host, n, i, on) => {
  let jumped = false;
  const inText = (t, k, fresh) => {
    if (on) { while (k < t.length && !seenChar(t, k)) k++; if (k >= t.length) return null; if (fresh && jumped) return [t, k]; const k2 = k + oneAfter(t.data, k); return t.data[k] === "\n" && k2 >= t.length && false ? null : [t, k2]; }
    while (k > 0 && !seenChar(t, k - 1)) k--; if (k <= 0) return null; if (fresh && jumped) return [t, k]; return [t, k - oneBefore(t.data, k)];
  };
  if (n.nodeType === 3) { const got = inText(n, i, false); if (got) return got; i = childIndex(n) + (on ? 1 : 0); n = n.parentNode; }
  // `n` is an element, and the next thing is its child at `i` or the one before.
  for (;;) {
    const kids = $.call($.nKids, n, false), k = kids[on ? i : i - 1];
    if (!k) { if (n === host || !n.parentNode) return null; if (!inlineOne(n)) jumped = true; i = childIndex(n) + (on ? 1 : 0); n = n.parentNode; continue; }
    const at = childIndex(k);
    if (unseen(k)) { i += on ? 1 : -1; continue; }
    if (k.nodeType === 3) { const got = inText(k, on ? 0 : k.length, true); if (got) return got; i += on ? 1 : -1; continue; }
    if (k.localName === "br") {
      if (on) { if (jumped) return [n, at]; jumped = true; i++; const m = kids.slice(i).find((x) => !unseen(x) && !(x.nodeType === 3 && $.textShown(x, 0, x.length) === "")); if (!m) continue; return m.nodeType === 3 ? inText(m, 0, true) : m.localName === "br" ? [n, childIndex(m)] : [n, childIndex(m)]; }
      const alone = lineStarts(n, at); if (jumped && alone) return [n, at]; if (jumped) { i--; jumped = true; const m = caretEnd(host, n, at); if (m) return m; continue; } jumped = true; if (alone) return [n, at]; i--; const m = caretEnd(host, n, at); if (m) return m; continue;
    }
    if (isPicture(k)) return on ? [n, jumped ? at : at + 1] : [n, jumped ? at + 1 : at];
    if (!inlineOne(k)) jumped = true;
    n = k; i = on ? 0 : $.call($.nKids, k, false).length;
  }
};
/** Whether nothing shows before a place on its line. */
const lineStarts = (n, i) => {
  for (;;) {
    const k = $.call($.nKids, n, false)[i - 1];
    if (!k) { if (!inlineOne(n) || !n.parentNode) return true; i = childIndex(n); n = n.parentNode; continue; }
    if (unseen(k)) { i--; continue; }
    if (k.nodeType === 3) { const s = $.textShown(k, 0, k.length); if (s === "") { i--; continue; } return s.endsWith("\n"); }
    if (k.localName === "br" || !/^(inline|contents)/.test($.call($.style, k, "display"))) return true;
    if (isPicture(k)) return false;
    n = k; i = $.call($.nKids, k, false).length;
  }
};
/** The end of what shows just before a place, on the same line. */
const caretEnd = (host, n, i) => {
  for (;;) {
    const k = $.call($.nKids, n, false)[i - 1];
    if (!k) { if (n === host || !inlineOne(n)) return null; i = childIndex(n); n = n.parentNode; continue; }
    if (k.nodeType === 3) { let e = k.length; while (e > 0 && !seenChar(k, e - 1)) e--; if (e) return [k, e]; i--; continue; }
    if (unseen(k)) { i--; continue; }
    if (k.localName === "br") return null;
    if (isPicture(k)) return [n, i];
    n = k; i = $.call($.nKids, k, false).length;
  }
};
/** The first or last place for a caret in some text. */
const caretEdge = (host, last) => {
  const seek = (n) => { let l = [...$.call($.nKids, n, false)]; if (last) l = l.reverse(); for (const k of l) { if (unseen(k)) continue; if (k.nodeType === 3) { let a = 0, b = k.length; while (a < b && !seenChar(k, a)) a++; while (b > a && !seenChar(k, b - 1)) b--; if (a < b) return [k, last ? b : a]; continue; } if (k.localName === "br") { const at = childIndex(k); if (!last || lineStarts(n, at)) return [n, at]; continue; } if (isPicture(k)) return [n, childIndex(k) + (last ? 1 : 0)]; const got = seek(k); if (got) return got; } return null; };
  return seek(host) ?? [host, 0];
};
const spotOf = (n, i, up = false) => $.spot(n, i, up);
/** The place for a caret closest to a point, in the text of `host`, and whether it is at the end of a line that goes on. */
const placeAt = (host, x, y) => {
  const t = $.textAt(x, y, 0, host), ok = t && $.call($.nContains, host, t[0]) && canEdit(t[0]);
  const far = (r) => r ? y < r[1] ? r[1] - y : y > r[1] + r[3] ? y - r[1] - r[3] : 0 : 1e9;
  let best = ok ? t : null, gap = ok ? far(spotOf(...t)) : 1e9;
  if (gap > 0 && ok) { const d = far(spotOf(...t, true)); if (d < gap) { gap = d; best = [...t, true]; } }
  if (gap > 0) for (const b of $.call($.queryAll, host, "br, img")) {
    const p = b.parentNode, i = childIndex(b); if (b.localName === "br" && !lineStarts(p, i) || !canEdit(p)) continue;
    const r = spotOf(p, i), d = far(r); if (d < gap) { gap = d; best = b.localName === "img" && x > r[0] + rectOf(b).width / 2 ? [p, i + 1] : [p, i]; }
  }
  if (gap > 0) for (const e of $.call($.queryAll, host, "p, div, li, td, th, h1, h2, h3, h4, h5, h6, pre, blockquote")) if (!e.firstChild && canEdit(e)) { const d = far(spotOf(e, 0)); if (d < gap) { gap = d; best = [e, 0]; } }
  return best ?? caretEdge(host, false);
};
const wordOn = /[\p{L}\p{N}\p{M}_']/u;
/** Where a caret in edited text goes for a key. */
const caretGo = (host, n, i, on, unit, up = false) => {
  if (unit === "character") return caretStep(host, n, i, on);
  if (unit === "word") {
    let at = [n, i], inside = false;
    for (let k = 0; k < 400; k++) {
      const to = caretStep(host, ...at, on); if (!to) return at;
      const same = to[0] === at[0] && to[0].nodeType === 3, c = same ? to[0].data[on ? at[1] : to[1]] : to[0].nodeType === 3 && to[0] !== at[0] && (on ? to[1] > 0 : to[1] < to[0].length) ? to[0].data[on ? to[1] - 1 : to[1]] : "";
      const w = !!c && wordOn.test(c); if (inside && !w) return at; if (w) inside = true; else if (!c && k > 0) return at;
      at = to; if (!c && k === 0) return at;
    }
    return at;
  }
  if (unit === "documentboundary") return caretEdge(host, on);
  const r = spotOf(n, i, up); if (!r) return null;
  const off = (s) => !s || s[1] > r[1] + r[3] * 0.7 || s[1] + s[3] < r[1] + r[3] * 0.3;
  if (unit === "lineboundary") { let at = [n, i, up]; if (on && up) return at; for (let k = 0; k < 5000; k++) { const to = caretStep(host, at[0], at[1], on); if (!to) break; if (off(spotOf(...to))) { if (on && !off(spotOf(...to, true))) at = [...to, true]; break; } at = to; } return at; }
  const s = of(host), x = s.goalAt && s.goalAt[0] === n && s.goalAt[1] === i ? s.goal : r[0], step = unit === "page" ? innerHeight * 0.8 : Math.max(8, r[3] * 0.6); let y = r[1] + r[3] / 2;
  for (let k = 0; k < 60; k++) {
    y += on ? step : -step; const to = placeAt(host, x, y), q = spotOf(...to);
    if (q && (on ? q[1] >= r[1] + r[3] * 0.6 : q[1] + q[3] <= r[1] + r[3] * 0.4)) { s.goal = x; s.goalAt = to; return to; }
    if (unit === "page" || y < rectOf(host).top - 40 || y > rectOf(host).bottom + 40) break;
  }
  return caretEdge(host, on);
};
/** Scrolls so that the caret shows. */
const showSpot = (doc) => {
  const sel = selectionOf(doc); if (!sel?.focusNode) return; const r = spotOf(sel.focusNode, sel.focusOffset); if (!r) return;
  for (let e = hostFor(sel.focusNode); e?.nodeType === 1; e = e.parentNode) { if (!/auto|scroll|hidden/.test($.call($.style, e, "overflow-y")) || e === document.documentElement || e === document.body) continue; const q = rectOf(e), c = spotOf(sel.focusNode, sel.focusOffset); if (c[1] < q.top) e.scrollTop -= q.top - c[1] + 4; else if (c[1] + c[3] > q.bottom) e.scrollTop += c[1] + c[3] - q.bottom + 4; }
  const c = spotOf(sel.focusNode, sel.focusOffset); if (c[1] < 0) window.scrollBy(0, c[1] - 20); else if (c[1] + c[3] > innerHeight) window.scrollBy(0, c[1] + c[3] - innerHeight + 20);
};

// Changes, and going back

const places = (doc) => { const s = selectionOf(doc); return s?.anchorNode ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null; };
const placeSel = (doc, p) => { if (p && rootOf(p[0]) === doc && rootOf(p[2]) === doc) selectionOf(doc).setBaseAndExtent(p[0], Math.min(p[1], lengthOf(p[0])), p[2], Math.min(p[3], lengthOf(p[2]))); };
/** Does something to a document, answering what it changed. */
const watched = (doc, f) => { const m = new MutationObserver(nothing); m.observe(doc, { childList: true, subtree: true, attributes: true, attributeOldValue: true, characterData: true, characterDataOldValue: true }); try { f(); } finally { m.log = m.takeRecords(); m.disconnect(); } return m.log.map((r) => of(r)); };
const undoing = (list) => {
  for (const r of [...list].reverse()) {
    if (r.type === "characterData") r.target.data = r.oldValue ?? "";
    else if (r.type === "attributes") { if (r.oldValue === null) r.target.removeAttributeNS(r.attributeNamespace, r.attributeName); else if (r.attributeNamespace) r.target.setAttributeNS(r.attributeNamespace, r.attributeName, r.oldValue); else r.target.setAttribute(r.attributeName, r.oldValue); }
    else { for (const n of [...r.addedNodes]) if (n.parentNode === r.target) remove(n); const b = r.nextSibling?.parentNode === r.target ? r.nextSibling : r.previousSibling?.parentNode === r.target ? r.previousSibling.nextSibling : null; for (const n of [...r.removedNodes]) insert(r.target, n, b); }
  }
};
const historyOf = (doc) => of(doc).history_ ??= { back: [], on: [] };
const remember = (doc, list, before, kind) => {
  if (!list.length) return; const h = historyOf(doc), last = h.back.at(-1), now = $.clock(), after = places(doc); h.on = [];
  if (last && last.kind === kind && /^(insertText|deleteContent)/.test(kind) && now - last.at < 1500 && last.after && before && last.after[0] === before[0] && last.after[1] === before[1]) { last.list.push(...list); last.after = after; last.at = now; return; }
  h.back.push({ list, before, after, kind, at: now }); if (h.back.length > 500) h.back.shift();
};
const goBack = (doc, on) => {
  const h = historyOf(doc), x = (on ? h.on : h.back).pop(); if (!x) return false;
  const list = watched(doc, () => undoing(x.list)); placeSel(doc, on ? x.after : x.before);
  (on ? h.back : h.on).push({ ...x, list, at: 0 }); return true;
};
/** Fires what comes before or after a change to edited text. */
const editEvent = (host, type, kind, data, transfer, ranges = []) => fire(host, type, { bubbles: true, composed: true, cancelable: type === "beforeinput" && kind !== "insertCompositionText", data, inputType: kind, dataTransfer: transfer, targetRanges: ranges }, InputEvent);
/** Runs one of the editor's commands on the selection and keeps how to undo it. */
const runEdit = (doc, kind, f) => {
  const sel = selectionOf(doc), r = sel && chosenIn(sel); if (!r) return false; const before = places(doc); let out = false, now = null;
  const list = watched(doc, () => { try { out = editorOf(doc).run(r.cloneRange(), () => { const x = f(editorOf(doc)); now = editorOf(doc).range(); return x; }); } catch (e) { $.log(`editing failed: ${e?.stack ?? e}`); } });
  if (now && rootOf(now.startContainer) === doc) { const s = of(now), c = chosenIn(sel); if (!c || of(c).start !== s.start || of(c).startAt !== s.startAt || of(c).end !== s.end || of(c).endAt !== s.endAt) sel.setBaseAndExtent(s.start, s.startAt, s.end, s.endAt); }
  remember(doc, list, before, kind); runEdit.changed = list.length > 0; return out;
};
/** What the user does to edited text: asks the page, does it, and tells. */
const editAs = (host, kind, data, f, transfer = null, over = null) => {
  const doc = docOf(host), sel = selectionOf(doc), r = chosenIn(sel); if (!r) return false;
  const range = over ?? r;
  if (!editEvent(host, "beforeinput", kind, data, transfer, [new StaticRange(range)])) return false;
  if (!host.isConnected || editedIn(doc) !== host) return false;
  if (over && !f.whole) sel.setBaseAndExtent(over.startContainer, over.startOffset, over.endContainer, over.endOffset);
  runEdit(doc, kind, f); if (over && runEdit.changed) { const h = historyOf(doc).back.at(-1); if (h) h.before ??= places(doc); }
  if (runEdit.changed || kind === "insertText") editEvent(host, "input", kind, data, transfer);
  showSpot(doc); return true;
};
const act = (name, v = "") => (ed) => ed.commands[name].action(v);
/** Inserts text as typed, with each line a paragraph or, where only text is meant, a line. */
const putText = (ed, text, plain) => { text.split(/\r\n|\r|\n/).forEach((l, i) => { if (i) ed.commands[plain ? "insertlinebreak" : "insertparagraph"].action(""); else if (!l) ed.remove(); if (l) ed.commands.inserttext.action(l); }); return true; };
/** Takes out of pasted markup what would run or restyle the page. */
const cleanMarkup = (html) => { const d = new DOMParser().parseFromString(html, "text/html"); for (const e of $.call($.queryAll, d, "script, style, meta, link, title, base, noscript, iframe, object, embed")) e.remove(); for (const e of $.call($.queryAll, d, "*")) for (const a of [...e.attributes]) if (/^on|^contenteditable$/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name); return d.body.innerHTML.replace(/<!--(Start|End)Fragment-->/g, "").trim(); };
/** What was last copied here, with its markup, which the window's clipboard doesn't keep. */
let copied = null;
const rangeMarkup = (r) => { const d = document.createElement("div"), f = r.cloneContents(); d.append(f); for (const e of $.call($.queryAll, d, "script, style")) e.remove(); return d.innerHTML; };
/** Copies or cuts what is selected, unless the page does so itself; answers whether anything came of it. */
const takeOut = (doc, cut) => {
  const f = focused; if (f && docOf(f) === doc && f.setSelectionRange && valueMode(f.type) === "value") {
    const [a, b] = caret(f), got = clipboard(cut ? "cut" : "copy", f, ""); if (got !== null) { copied = null; $.copy(got); return true; }
    if (a === b || f.type === "password") return false; copied = null; $.copy(shownOf(f).slice(a, b)); if (cut && typing(f)) type(f, "", "deleteByCut"); return true;
  }
  const sel = selectionOf(doc), text = sel.toString(), at = sel.anchorNode, host = editing(), e = (at?.nodeType === 1 ? at : at?.parentElement) ?? doc.body ?? doc.documentElement; if (!e) return false;
  const d = new DataTransfer(), left = !fire(e, cut ? "cut" : "copy", { bubbles: true, cancelable: true, composed: true, clipboardData: d }, ClipboardEvent);
  if (left) { copied = d.types.includes("text/html") ? { text: d.getData("text/plain"), html: d.getData("text/html") } : null; $.copy(d.getData("text/plain")); return true; }
  if (sel.isCollapsed) return false; copied = { text, html: rangeMarkup(chosenIn(sel)) }; $.copy(text);
  if (cut && host) editAs(host, "deleteByCut", null, (ed) => { ed.remove(); return true; });
  return true;
};
const pasteInto = (host, text) => {
  const plain = plainOnly(host), html = !plain && copied && copied.text === text ? copied.html : "", d = new DataTransfer(); d.setData("text/plain", text); if (html) d.setData("text/html", html);
  const at = selectionOf(docOf(host)).anchorNode, e = at?.nodeType === 1 ? at : at?.parentElement ?? host;
  if (!fire(e, "paste", { bubbles: true, cancelable: true, composed: true, clipboardData: d }, ClipboardEvent)) return;
  if (!host.isConnected || !text && !html) return;
  editAs(host, "insertFromPaste", plain ? text : null, (ed) => html ? ed.commands.inserthtml.action(cleanMarkup(html)) : putText(ed, text, plain || /^pre/.test($.call($.style, host, "white-space"))), plain ? null : d);
};
/** The stretch that a key deletes when nothing is selected. */
const reachOf = (host, on, unit) => {
  const sel = selectionOf(docOf(host)), n = sel.focusNode, i = sel.focusOffset; if (!sel.isCollapsed) return chosenIn(sel).cloneRange();
  const to = caretGo(host, n, i, on, unit); if (!to || to[0] === n && to[1] === i) return null;
  const r = docOf(host).createRange(); if (on) { r.setStart(n, i); r.setEnd(...to); } else { r.setStart(...to); r.setEnd(n, i); } return r;
};
const eraseBy = (host, on, unit) => {
  const sel = selectionOf(docOf(host)), kind = `delete${unit === "word" ? "Word" : unit === "lineboundary" ? "SoftLine" : "Content"}${on ? "Forward" : "Backward"}`, r = reachOf(host, on, unit), alone = sel.isCollapsed;
  // Joining blocks, leaving a list and the like is for the command; what is one character, or a word, goes as a whole.
  const whole = alone && r && (unit !== "character" || r.startContainer === r.endContainer && r.startContainer.nodeType === 3);
  const f = whole ? (ed) => { ed.remove(); return true; } : act(on ? "forwarddelete" : "delete"); f.whole = !whole;
  if (alone && !r && !on && editorOf(docOf(host)).block) { editAs(host, kind, null, f); return; }
  if (r || !alone) editAs(host, kind, null, f, null, alone ? r : null);
};
/** A key in text that is edited in place. Answers whether it meant anything. */
const editKey = (host, key, text, held) => {
  const doc = docOf(host), sel = selectionOf(doc), up = hung !== null && hung[0] === sel.focusNode && hung[1] === sel.focusOffset, word = held.ctrlKey || held.altKey, mod = held.ctrlKey || held.metaKey, k = lower(key);
  const go = (on, unit) => {
    if (!sel.isCollapsed && !held.shiftKey && unit === "character") { if (on) sel.collapseToEnd(); else sel.collapseToStart(); showSpot(doc); return true; }
    const to = caretGo(host, sel.focusNode, sel.focusOffset, on, unit, up); if (to) { hung = to[2] ? to : null; if (held.shiftKey) sel.extend(...to); else sel.collapse(...to); if (of(host).goalAt) of(host).goalAt = to; showSpot(doc); } return true;
  };
  if (!/^(Shift|Control|Alt|Meta)/.test(key)) hung = null;
  if (!/^(ArrowUp|ArrowDown|Page|Shift|Control|Alt)/.test(key)) of(host).goalAt = null;
  switch (key) {
    case "ArrowLeft": return go(false, word ? "word" : "character"); case "ArrowRight": return go(true, word ? "word" : "character");
    case "ArrowUp": return go(false, "line"); case "ArrowDown": return go(true, "line"); case "PageUp": return go(false, "page"); case "PageDown": return go(true, "page");
    case "Home": return go(false, mod ? "documentboundary" : "lineboundary"); case "End": return go(true, mod ? "documentboundary" : "lineboundary");
    case "Backspace": eraseBy(host, false, word ? "word" : "character"); return true; case "Delete": eraseBy(host, true, word ? "word" : "character"); return true;
    case "Enter": { const soft = held.shiftKey || plainOnly(host); editAs(host, soft ? "insertLineBreak" : "insertParagraph", null, act(soft ? "insertlinebreak" : "insertparagraph")); return true; }
  }
  if (mod && !held.altKey) {
    if (k === "a") { sel.selectAllChildren(host); return true; }
    if (k === "c" || k === "x") return takeOut(doc, k === "x");
    if (k === "z" || k === "y") { const on = k === "y" || held.shiftKey, kind = on ? "historyRedo" : "historyUndo"; if (editEvent(host, "beforeinput", kind, null, null) && goBack(doc, on)) { editEvent(host, "input", kind, null, null); showSpot(doc); } return true; }
    const f = { b: "bold", i: "italic", u: "underline" }[k]; if (f) { if (!plainOnly(host)) editAs(host, editKinds[f], null, act(f)); return true; }
    return false;
  }
  if (text && text >= " ") { editAs(host, "insertText", text, act("inserttext", text)); return true; }
  return false;
};
/** Puts the caret where a text that got the focus begins, unless it is in there already. */
const enterText = (e) => { if (!canEdit(e)) return; const d = docOf(e), sel = selectionOf(d); if (sel?.focusNode && $.call($.nContains, e, sel.focusNode)) return; if (sel) sel.collapse(...caretEdge(e, false)); };

// What scripts call

const fieldNow = (doc) => focused && docOf(focused) === doc && typing(focused) ? focused : null;
const commandOn = (doc, name) => {
  if (!(name in editorOf(doc).commands) && !/^(undo|redo|cut|copy|paste)$/.test(name)) return false;
  if (name === "copy") return !selectionOf(doc)?.isCollapsed || !!focused?.setSelectionRange && caret(focused)[0] !== caret(focused)[1];
  if (alwaysOn.has(name)) return true;
  const f = fieldNow(doc); if (f) return name === "cut" ? caret(f)[0] !== caret(f)[1] : name === "undo" ? !!of(f).back_?.length : name === "redo" ? !!of(f).on_?.length : /^(insert(text|linebreak|paragraph|html)|delete|forwarddelete)$/.test(name) && (name !== "forwarddelete" || true);
  if (name === "paste") return false;
  const h = editedIn(doc); if (!h) return false;
  if (name === "undo") return historyOf(doc).back.length > 0; if (name === "redo") return historyOf(doc).on.length > 0; if (name === "cut") return !selectionOf(doc).isCollapsed;
  return !(lineOnly.has(name) && plainOnly(h));
};
const runCommand = (doc, name, value) => {
  name = lower(str(name)); value = value === null || value === undefined ? "" : str(value); if (doc !== document && !of(doc).view || doc.contentType !== "text/html") { if (doc.contentType !== "text/html") oops("InvalidStateError", "Only HTML documents have commands."); return false; }
  if (!commandOn(doc, name)) return false;
  const now = $.clock() - touchedAt < 5000;
  if (name === "copy" || name === "cut") return now && takeOut(doc, name === "cut");
  const f = fieldNow(doc);
  if (name === "selectall") { if (focused?.setSelectionRange && docOf(focused) === doc && valueMode(focused.type) === "value") { focused.select(); return true; } const h = editing() ?? doc.body ?? doc.documentElement; if (!h || $.call($.style, h, "user-select") === "none") return false; selectionOf(doc).selectAllChildren(h); return true; }
  if (alwaysOn.has(name)) { const ed = editorOf(doc); return ed.run(null, () => act(name, value)(ed)); }
  if (f) {
    switch (name) {
      case "inserttext": case "inserthtml": { if (name === "inserthtml") { const d = new DOMParser().parseFromString(value, "text/html"); value = d.body.textContent; } if (!value) type(f, "", "deleteContentBackward", false); else type(f, f.localName === "textarea" ? value : value.replace(/[\r\n]+/g, ""), "insertText", false); return true; }
      case "insertlinebreak": case "insertparagraph": if (f.localName !== "textarea") return false; type(f, "\n", "insertLineBreak", false); return true;
      case "delete": type(f, "", "deleteContentBackward", false); return true; case "forwarddelete": type(f, "", "deleteContentForward", false); return true;
      case "undo": case "redo": return fieldBack(f, name === "redo");
    }
    return false;
  }
  const h = editedIn(doc), kind = editKinds[name] ?? "";
  if (of(doc).acting) return false; of(doc).acting = true;
  try {
    if (name === "undo" || name === "redo") { if (!goBack(doc, name === "redo")) return false; editEvent(h, "input", kind, null, null); return true; }
    if (plainOnly(h) && name === "inserthtml") { value = new DOMParser().parseFromString(value, "text/html").body.textContent; name = "inserttext"; }
    const ok = runEdit(doc, kind, act(name, value)), changed = runEdit.changed;
    if (changed && h.isConnected) editEvent(h, "input", kind, name === "inserttext" ? value : /color$/.test(name) ? plainColor(value) : name === "fontname" || name === "createlink" ? value : null, null);
    return ok;
  } finally { of(doc).acting = false; }
};
const askCommand = (doc, name, what) => {
  name = lower(str(name)); if (doc.contentType !== "text/html") oops("InvalidStateError", "Only HTML documents have commands.");
  const ed = editorOf(doc), c = ed.commands[name], none = what === "value" ? "" : false; if (!c || !(what in c)) return none;
  const sel = selectionOf(doc), r = sel && chosenIn(sel);
  return ed.run(r ? r.cloneRange() : null, () => { try {
    if (r && what !== "indeterm") { const o = what === "state" ? ed.stateOf(name) : ed.valueOf(name); if (o !== undefined) return what === "value" && name === "fontsize" ? ed.legacySize(o) : o; }
    if (!r && !alwaysOn.has(name)) return none; return c[what]() ?? none;
  } catch (e) { $.log(`editing failed: ${e?.stack ?? e}`); return none; } });
};
/** Takes a field back to what it held before, or on again. */
const fieldBack = (e, on) => { const s = of(e), x = (on ? s.on_ : s.back_)?.pop(); if (!x) return false; const kind = on ? "historyRedo" : "historyUndo"; ((on ? s.back_ : s.on_) ?? (on ? s.back_ = [] : s.on_ = [])).push([shownOf(e), ...caret(e), "", 0]); setShown(e, x[0]); s.edited = true; if (!s.typed) { s.typed = true; s.before = x[0]; } putCaret(e, x[1], x[2]); fire(e, "input", { bubbles: true, composed: true, data: null, inputType: kind }, InputEvent); return true; };
delete InputEvent.prototype.targetRanges;
Object.defineProperty(InputEvent.prototype, "getTargetRanges", { value: { getTargetRanges() { return [...of(this).more.targetRanges]; } }.getTargetRanges, writable: true, enumerable: true, configurable: true });
