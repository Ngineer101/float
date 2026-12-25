/* Names and passwords: noticing that some were typed, for the window to ask whether to keep them, and
   putting in those the user has picked there. A page has no part in either. */
const passwordsHere = () => $.call($.queryAll, document, "input[type=password i]").filter((e) => !disabledNow(e) && boxed(e));
/** The field for the name that goes with one for a password: the one that says so, or the last before it. */
const nameField = (p) => {
  const f = formOf(p), all = $.call($.queryAll, f ?? document, "input").filter((e) => !disabledNow(e) && (e === p || /^(text|email|tel|url|number)$/.test(e.type)) && (e === p || boxed(e) || /username|email/i.test(e.getAttribute("autocomplete") ?? "")));
  const said = all.filter((e) => e !== p && /username/i.test(e.getAttribute("autocomplete") ?? ""));
  return said[0] ?? all.slice(0, Math.max(all.indexOf(p), 0)).filter((e) => boxed(e)).pop() ?? null;
};
const isNew = (e) => /new-password/i.test(e.getAttribute("autocomplete") ?? "");
let noted = "", lastNoted = "";
/** Notes what stands in the fields as the user goes on, before the page can clear them. */
const noteLogin = () => {
  const l = passwordsHere().filter((e) => e.value); if (!l.length) return;
  // Of an old and a new password the new one counts, and one typed twice is one.
  const p = l.find(isNew) ?? (l.length > 1 && l.find((e, i) => i > 0 && e.value === l[i - 1].value)) ?? l[0], e = p || l[0], name = nameField(l[0]);
  const now = [name?.value ?? "", e.value].map((v) => v.replace(/[\r\n]/g, "")).join("\n");
  if (now !== lastNoted) noted = lastNoted = now;
};
const putIn = (e, v) => { if (!e || e.value === v || e.readOnly) return; setFocus(e); e.select(); type(e, v, "insertReplacementText"); tellChange(e); };
/** Puts in what the user has picked. Without a name it is a new password, which goes wherever one is asked for. */
const fillLogin = (user, password) => {
  const l = passwordsHere(), at = l.includes(focused) ? focused : null, p = at ?? l[0];
  if (!p) { const e = focused && typing(focused) && focused.localName === "input" ? focused : null; if (e && user) putIn(e, user); return; }
  if (user) { putIn(nameField(p), user); putIn(p, password); return; }
  const fresh = l.filter(isNew); for (const e of fresh.length ? fresh : l.length === 3 ? l.slice(1) : l) putIn(e, password);
};
