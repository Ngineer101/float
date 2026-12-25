// What the policies of a page (its Content-Security-Policy) have to say in scripts

const SecurityPolicyViolationEvent = eventClass("SecurityPolicyViolationEvent", Event, { documentURI: "", referrer: "", blockedURI: "", violatedDirective: "", effectiveDirective: "", originalPolicy: "", sourceFile: "", sample: "", disposition: "enforce", statusCode: 0, lineNumber: 0, columnNumber: 0 });
expose(SecurityPolicyViolationEvent);
/** Whether any document here has a policy; looked at anew with every check. */
let ruled = false;
const rules = () => ruled = $.guard("on");
/** Tells the page of what it tried and may not do, and whoever wants reports of that. */
const breached = () => {
  for (const [doc, e, part, what, sample, text, tells, to] of $.breaches()) {
    const d = isDoc(doc) ? doc : document, page = ($.worker() ? here().href : d.URL ?? "").replace(/#.*$/, "");
    const x = { documentURI: /^https?:/.test(page) ? page : page.replace(/:.*$/, ""), referrer: d.referrer ?? "", blockedURI: what, violatedDirective: part, effectiveDirective: part, originalPolicy: text, sample, disposition: tells ? "report" : "enforce", statusCode: /^https?:/.test(page) ? 200 : 0, sourceFile: "" };
    $.log(`${what === "inline" ? "Something in the page itself" : what} ${tells ? "would not be" : "is not"} allowed by the page's policy (${part})`);
    queueTask(() => fire($.worker() ? window : e && e !== doc && e.isConnected && docOf(e) === d ? e : d, "securitypolicyviolation", { bubbles: true, composed: true, ...x }, SecurityPolicyViolationEvent));
    const page_ = d.URL ?? here().href, body = { documentURL: x.documentURI, referrer: x.referrer, blockedURL: what, effectiveDirective: part, originalPolicy: text, sourceFile: null, sample, disposition: x.disposition, statusCode: x.statusCode, lineNumber: null, columnNumber: null };
    noteReport({ type: "csp-violation", url: page_, body });
    if (!to.length) continue;
    const said = JSON.stringify({ "csp-report": { "document-uri": x.documentURI, referrer: x.referrer, "violated-directive": part, "effective-directive": part, "original-policy": text, disposition: x.disposition, "blocked-uri": what, "status-code": x.statusCode, "script-sample": sample } });
    for (const u of to) if (u[0] === "\x01") ask("POST", u.slice(1), ["content-type", "application/reports+json", "float-mode", "cors", "float-credentials", "same-origin"], JSON.stringify([{ age: 0, body, type: "csp-violation", url: page_, user_agent: navigator.userAgent }]), () => { }, true, false);
    else { const p = $.url(u, page); if (p && /^https?:$/.test(p[1])) ask("POST", p[0], ["content-type", "application/csp-report", "float-mode", "no-cors", "float-credentials", "same-origin"], said, () => { }, true, false); }
  }
};
/** Whether a document's scripts don't run at all, since the page around it doesn't let them. */
const muted = family.may.has("sandbox") && !family.may.has("allow-scripts");
const isMuted = (d) => muted || !!of(d).muted;
const isDoc = (n) => $.isNode(n) && $.call($.nType, n) === 9;
/** Whether a document may load something, for an element if one asks. `read` tells that the markup put the element in. */
const mayLoad = (d, part, url, e = null, read = false) => { if (part === "script-src-elem" && isMuted(d)) return false; if (!rules()) return true; const ok = $.guard("load", d, part, url, e, read); breached(); return ok; };
/** The same for text that is in the page itself. */
const mayHave = (d, part, text, e = null, read = false) => { if (part.startsWith("script") && isMuted(d)) return false; if (!rules()) return true; const ok = $.guard("have", d, part, text, e, read); breached(); return ok; };
/** Has whoever sends a request check where it is led. */
const guardMark = (d, part, url, e = null, read = false) => { const m = ruled ? $.guard("mark", d, part, url, e, read) : ""; return m ? ["float-guard", m] : []; };
/** Runs a `javascript:` address in a window; the answer is what it comes to, if that is text. */
const runAddress = (url, view, e = null) => {
  const text = decodeAddress(url.slice(url.indexOf(":") + 1));
  if (!mayHave(view.document, "script-src-elem", url)) return undefined;
  let r; try { r = $.run(text, url, view); } catch (x) { report(x, view); } $.jobs();
  return typeof r === "string" ? r : undefined;
};
const decodeAddress = (s) => { try { return decodeURIComponent(s); } catch { return unescape(s); } };
/** The policies a document made here takes over from the one that made it, or those it came with. */
const guardFrame = (d, view, from, heads) => {
  if (heads) for (let i = 0; i < heads.length; i += 2) { const k = lower(heads[i]); if (k === "content-security-policy" || k === "content-security-policy-report-only") $.guard("set", d, heads[i + 1], of(d).url, k !== "content-security-policy"); else if (k === "reporting-endpoints") $.guard("ends", d, heads[i + 1], of(d).url); }
  else if ($.guard("on")) $.guard("share", d, from);
  if (heads && $.guard("hides", d)) of(d).hides = true;
  $.guard("realm", d, view);
};
for (const C of [HTMLElement, SVGElement]) Object.defineProperty(C.prototype, "nonce", { get() { return $.guard("nonce", this); }, set(v) { $.guard("nonce", this, str(v)); }, enumerable: true, configurable: true });
/** Takes a nonce out of the markup, where style sheets could find it out, once the element is in the page. */
const hideNonce = (e) => { const v = $.call($.aGet, e, "nonce"); if (v) { putAttr(e, "nonce", ""); $.guard("nonce", e, v); } };
/** Keeps a `<base>` from leading where the page's policy doesn't let it. */
const checkBase = (e) => { const s = of(e), d = docOf(e), first = $.call($.query, d, "base[href]") === e; s.barred = false; $.guard("bar", e, false); if (!first) return; s.barred = true; const u = $.url($.call($.aGet, e, "href"), baseOf(d))?.[0]; s.barred = !!u && !mayLoad(d, "base-uri", u, e); if (s.barred) $.guard("bar", e, true); };


// What a page can hear of all that

const reports = [], observers = new Set();
class ReportingObserver {
  constructor(f, options = {}) { need(arguments, 1, "ReportingObserver"); if (typeof f !== "function") throw new TypeError("The callback is not a function"); Object.assign(of(this), { f, types: options?.types ? [...options.types].map(str) : null, buffered: !!options?.buffered, list: [] }); }
  observe() { const s = of(this); if (observers.has(this)) return; observers.add(this); if (s.buffered) { s.buffered = false; for (const r of reports) tellObserver(this, r); } }
  disconnect() { observers.delete(this); }
  takeRecords() { return of(this).list.splice(0); }
}
class Report { constructor(key) { if (key !== own) throw new TypeError("Illegal constructor"); } get type() { return of(this).type; } get url() { return of(this).url; } get body() { return of(this).body; } toJSON() { const { type, url, body } = of(this); return { type, url, body }; } }
expose(ReportingObserver); if (!$.worker()) expose(Report);
const tellObserver = (o, r) => { const s = of(o); if (s.types && !s.types.includes(r.type)) return; s.list.push(r); if (s.list.length === 1) queueTask(() => { const l = s.list.splice(0); if (l.length) try { s.f.call(o, l, o); } catch (e) { report(e); } }); };
const noteReport = (what) => { const r = new Report(own); Object.assign(of(r), what); reports.push(r); if (reports.length > 100) reports.shift(); for (const o of observers) tellObserver(o, r); };
