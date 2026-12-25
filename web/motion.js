// Animations, as scripts see them. The style engine moves things; this keeps their time.

const ways = ["normal", "reverse", "alternate", "alternate-reverse"], fills = ["none", "backwards", "forwards", "both"];
/** The time of the current frame, which everything in it shares. */
let frameTime = 0;
/** Objects for what the style engine has under way, by its number, and those that need a look every frame. */
const motions = new Map(), lively_ = new Set();

class AnimationTimeline { constructor() { throw new TypeError("Illegal constructor"); } get currentTime() { return frameTime; } }
class DocumentTimeline extends AnimationTimeline { constructor(o = undefined) { const t = Object.create(new.target.prototype); return own.set(t, { origin: Number(o?.originTime ?? 0) }), t; } get currentTime() { return frameTime - (of(this).origin ?? 0); } }
const timeline = Object.create(DocumentTimeline.prototype); own.set(timeline, {});

const easingOf = (v) => { const e = $.ease(str(v)); if (e === null) throw new TypeError(`'${v}' is not a valid easing`); return e; };
const finiteOr = (v, name) => { v = Number(v); if (!Number.isFinite(v)) throw new TypeError(`${name} has to be a finite number`); return v; };
const durationOf = (v) => { if (typeof v === "string") { if (v !== "auto") throw new TypeError(`'${v}' is not a duration`); return v; } v = Number(v); if (!(v >= 0)) throw new TypeError("duration can't be negative"); return v; };
const plainTiming = () => ({ delay: 0, endDelay: 0, fill: "auto", iterationStart: 0, iterations: 1, duration: "auto", direction: "normal", easing: "linear" });
/** Takes over what `o` says about timing. */
const timingFrom = (t, o) => {
  const n = { ...t };
  if (o.delay !== undefined) n.delay = finiteOr(o.delay, "delay");
  if (o.direction !== undefined) { n.direction = str(o.direction); if (!ways.includes(n.direction)) throw new TypeError(`'${n.direction}' is not a direction`); }
  if (o.duration !== undefined) n.duration = durationOf(o.duration);
  if (o.easing !== undefined) n.easing = easingOf(o.easing);
  if (o.endDelay !== undefined) n.endDelay = finiteOr(o.endDelay, "endDelay");
  if (o.fill !== undefined) { n.fill = str(o.fill); if (n.fill !== "auto" && !fills.includes(n.fill)) throw new TypeError(`'${n.fill}' is not a fill mode`); }
  if (o.iterationStart !== undefined) { n.iterationStart = finiteOr(o.iterationStart, "iterationStart"); if (n.iterationStart < 0) throw new TypeError("iterationStart can't be negative"); }
  if (o.iterations !== undefined) { n.iterations = Number(o.iterations); if (!(n.iterations >= 0)) throw new TypeError("iterations can't be negative"); }
  return n;
};
const spanOf = (t) => t.duration === "auto" ? 0 : t.duration;
const activeOf = (t) => spanOf(t) === 0 || t.iterations === 0 ? 0 : spanOf(t) * t.iterations;
const endOf = (t) => Math.max(t.delay + activeOf(t) + t.endDelay, 0);
const numbersOf = (t) => [t.delay, t.endDelay, spanOf(t), t.iterations, t.iterationStart, ways.indexOf(t.direction), Math.max(fills.indexOf(t.fill), 0)];

/** Reading something that belongs to the stylesheet first brings it up to date. */
const timingOf = (f) => { const s = of(f), m = s.native && !s.timed ? $.motion(s.native) : null; return m ? { delay: m[4], endDelay: m[5], duration: m[6], iterations: m[7], iterationStart: m[8], direction: ways[m[9]], fill: fills[m[10]], easing: m[11] } : s.timing; };

class AnimationEffect {
  constructor() { throw new TypeError("Illegal constructor"); }
  getTiming() { return { ...timingOf(this) }; }
  getComputedTiming() {
    const t = timingOf(this), a = of(this).animation, now = a ? a.currentTime : null, p = $.place(numbersOf(t), t.easing, now, a ? a.playbackRate : 1);
    return { ...t, fill: t.fill === "auto" ? "none" : t.fill, duration: spanOf(t), activeDuration: activeOf(t), endTime: endOf(t), localTime: now, progress: p[1], currentIteration: p[1] === null ? null : p[2] };
  }
  updateTiming(o = {}) { const s = of(this); s.timing = timingFrom(timingOf(this), o ?? {}); s.timed = true; if (s.animation) { settleTime(s.animation, false, false); push(s.animation); } }
}

const cssName = (k) => k === "cssFloat" ? "float" : k === "cssOffset" ? "offset" : k.startsWith("--") ? k : k.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());
const humped = (k) => k === "float" ? "cssFloat" : k.startsWith("--") ? k : k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const blends = ["replace", "add", "accumulate", "auto"];
const notProps = /^(offset|easing|composite|computedOffset|(webkit)?(animation|transition).*|willChange|direction|unicodeBidi|writingMode|textOrientation|length|parentRule|cssText)$/i;
const animatable = (k) => !notProps.test(k) && (k.startsWith("--") || !k.includes("-") && (k === "cssFloat" || k === "cssOffset" || k in styleNames()));
/** Whether a value makes sense for a property. */
const sound = (k, v) => k.startsWith("--") || $.supports(cssName(k), v);
let names_ = null;
const styleNames = () => names_ ??= document.createElement("a").style;
/** Turns keyframes in either form into a list of steps. */
const framesFrom = (v) => {
  if (v === null || v === undefined) return [];
  if (!isObj(v)) throw new TypeError("Keyframes have to be an object");
  const it = v[Symbol.iterator]; let out = [];
  if (it !== undefined && it !== null) {
    let last = 0;
    for (const f of { [Symbol.iterator]: () => it.call(v) }) {
      if (f !== undefined && f !== null && !isObj(f)) throw new TypeError("A keyframe has to be an object");
      const s = { offset: null, easing: "linear", composite: "auto", props: new Map() };
      if (f) {
        const c = f.composite, e = f.easing, o = f.offset;
        if (c !== undefined) { s.composite = str(c); if (!blends.includes(s.composite)) throw new TypeError(`'${s.composite}' is not a way to compose`); }
        if (e !== undefined) s.easing = str(e);
        if (o !== undefined && o !== null) s.offset = finiteOr(o, "offset");
        for (const k of Object.keys(f).filter(animatable).sort()) { const x = f[k]; const t = str(x); if (sound(k, t)) s.props.set(cssName(k), t); }
      }
      out.push(s);
    }
    for (const s of out) if (s.offset !== null) { if (s.offset < last) throw new TypeError("Offsets have to go up"); last = s.offset; }
  } else {
    const list = (x) => x === undefined ? [] : isObj(x) && x[Symbol.iterator] ? [...x] : [x], at = new Map();
    const c = v.composite, e = v.easing, o = v.offset;
    for (const k of Object.keys(v).filter(animatable).sort()) {
      const l = list(v[k]).map(str);
      l.forEach((x, i) => { const p = l.length === 1 ? 1 : i / (l.length - 1); let s = at.get(p); if (!s) at.set(p, s = { offset: null, easing: "linear", composite: "auto", props: new Map(), p }); if (sound(k, x)) s.props.set(cssName(k), x); });
    }
    out = [...at.values()].sort((a, b) => a.p - b.p);
    const offs = list(o), eases = list(e).map(str), how = list(c).map(str);
    if (offs.length) out.forEach((s, i) => { s.offset = i < offs.length && offs[i] !== null ? finiteOr(offs[i], "offset") : null; });
    if (eases.length) out.forEach((s, i) => { s.easing = eases[i % eases.length]; });
    if (how.length) out.forEach((s, i) => { s.composite = how[i % how.length]; if (!blends.includes(s.composite)) throw new TypeError(`'${s.composite}' is not a way to compose`); });
    if (!out.length) for (const x of eases) easingOf(x);
    let last = 0; for (const s of out) if (s.offset !== null) { if (s.offset < last) throw new TypeError("Offsets have to go up"); last = s.offset; }
    for (const x of eases) easingOf(x);
  }
  for (const s of out) { if (s.offset !== null && (s.offset < 0 || s.offset > 1)) throw new TypeError("An offset has to be from 0 to 1"); s.easing = easingOf(s.easing); s.at = s.offset; }
  // Steps without a place are spread evenly between those that have one.
  if (out.length) { const n = out.length - 1; if (out[n].at === null) out[n].at = 1; if (n > 0 && out[0].at === null) out[0].at = 0; }
  for (let i = 1; i < out.length; i++) if (out[i].at === null) { let j = i; while (out[j].at === null) j++; const from = out[i - 1].at, step = (out[j].at - from) / (j - i + 1); for (let k = i; k < j; k++) out[k].at = from + step * (k - i + 1); }
  return out;
};

const partOf = (v) => { if (v === null || v === undefined) return null; v = str(v); if (v === "") return null; const p = v === ":before" || v === ":after" ? ":" + v : v; if (!/^::[a-z-]+(\(.*\))?$/.test(p)) oops("SyntaxError", `'${v}' is not a pseudo-element`); return p; };

class KeyframeEffect extends AnimationEffect {
  constructor(target, frames = undefined, o = undefined) {
    need(arguments, 1, "KeyframeEffect"); return ((self) => {
      const s = of(self);
      if (target instanceof KeyframeEffect) { const f = of(target); Object.assign(s, { target: f.target, part: f.part, blend: f.blend, timing: { ...timingOf(target) }, steps: stepsOf(target) }); return self; }
      if (target !== null && !(target instanceof Element)) throw new TypeError("The target is not an Element");
      Object.assign(s, { target, part: null, blend: "replace", timing: plainTiming() });
      if (isObj(o)) { s.timing = timingFrom(s.timing, o); s.part = partOf(o.pseudoElement); if (o.composite !== undefined) self.composite = o.composite; } else if (o !== undefined) s.timing.duration = durationOf(o);
      s.steps = framesFrom(frames);
      return self;
    })(Object.create(new.target.prototype));
  }
  get target() { return of(this).target; } set target(v) { if (v !== null && !(v instanceof Element)) throw new TypeError("The target is not an Element"); of(this).target = v; again(this); }
  get pseudoElement() { return of(this).part; } set pseudoElement(v) { of(this).part = partOf(v); again(this); }
  get composite() { return of(this).blend ?? "replace"; } set composite(v) { v = str(v); if (!blends.includes(v) || v === "auto") throw new TypeError(`'${v}' is not a way to compose`); of(this).blend = v; again(this); }
  get iterationComposite() { return of(this).piles ?? "replace"; } set iterationComposite(v) { v = str(v); if (v !== "replace" && v !== "accumulate") return; of(this).piles = v; again(this); }
  getKeyframes() { return stepsOf(this).map((s) => { const o = { offset: s.offset, computedOffset: s.at, easing: s.easing, composite: s.composite }; for (const [k, v] of s.props) o[humped(k)] = v; return o; }); }
  setKeyframes(v) { const s = of(this); s.steps = framesFrom(v); s.framed = true; again(this); }
}
const stepsOf = (f) => { const s = of(f); if (s.native && !s.framed) { const l = $.motionKeys(s.native); if (l) return l.map((k) => ({ offset: k[0], at: k[0], easing: k[1], composite: "auto", props: new Map(k[2]) })); } return s.steps ?? []; };
/** Has a changed effect take hold, starting over. */
const again = (f) => { const a = of(f).animation; if (a) { const s = of(a); if (s.id) { $.motionDrop(s.id); motions.delete(s.id); s.id = 0; } push(a); } };

const deferred = () => { let ok, no; const p = new Promise((a, b) => { ok = a; no = b; }); p.catch(() => { }); return { p, ok, no, done: false }; };
const blankAnimation = (a) => Object.assign(of(a), { id: 0, start: null, hold: null, rate: 1, newRate: null, play: false, pause: false, ready: null, over: null, name: "", replaced: "active", timeline, effect: null, finishing: 0 });
/** The current time by the state alone. */
const nowOf = (s) => s.hold !== null ? s.hold : s.start === null || !s.timeline ? null : (s.timeline.currentTime - s.start) * s.rate;
const effectEnd = (s) => s.effect ? endOf(timingOf(s.effect)) : 0;
const readyOf = (s) => s.ready ??= (() => { const d = deferred(); d.ok(s.self); d.done = true; return d; })();
const overOf = (s) => s.over ??= deferred();
const waitingOf = (s) => s.play || s.pause;
/** Sees that what the stylesheet did to one of its animations is known here. */
const take = (a) => {
  const s = of(a);
  if (!s.sheet || s.ours || !s.id) return s;
  const m = $.motion(s.id);
  if (!m) { s.gone = true; return s; }
  s.start = m[12]; s.hold = m[13]; s.rate = m[14]; s.play = m[15];
  return s;
};

const blends_ = ["replace", "add", "accumulate"];

/** Hands the state of an animation to the style engine. */
const push = (a) => {
  const s = of(a), f = s.effect && of(s.effect);
  if (s.id && (!f || !f.target)) { $.motionDrop(s.id); motions.delete(s.id); s.id = 0; }
  if (!f || !f.target || s.replaced === "removed") return keepLively(a);
  const t = timingOf(s.effect), idle = nowOf(s) === null && !waitingOf(s), end = endOf(t), now = nowOf(s);
  // What is over and leaves nothing behind needs no engine.
  const spent = !waitingOf(s) && now !== null && $.place(numbersOf(t), t.easing, now, s.rate)[1] === null && s.start === null;
  if (idle || spent && !s.sheet) { if (s.id) { $.motionDrop(s.id); motions.delete(s.id); s.id = 0; } return keepLively(a); }
  if (!s.id || f.framed || f.timed || s.stale) {
    const steps = f.native && !f.framed ? null : (f.steps ?? []).map((k) => [k.at, k.easing, [...k.props].map(([p, v]) => `${p}: ${v}`).join("; "), blends_.indexOf(k.composite === "auto" ? f.blend ?? "replace" : k.composite)]);
    const id = $.call($.motionPut, f.target, s.id, f.part ?? "", [...numbersOf(t), f.piles === "accumulate" ? 1 : 0], t.easing, steps);
    if (id !== s.id) { if (s.id) motions.delete(s.id); s.id = id; motions.set(id, a); }
    f.framed = !!(f.native && f.framed); s.stale = false;
  }
  $.motionTime(s.id, s.start, s.hold ?? (s.start === null ? 0 : null), s.rate);
  if (s.sheet) s.ours = true;
  keepLively(a);
};
const keepLively = (a) => { const s = of(a); if (waitingOf(s) || s.start !== null && s.rate !== 0 && (s.rate > 0 ? nowOf(s) < effectEnd(s) : nowOf(s) > 0)) lively_.add(a); else lively_.delete(a); };

/** Brings the finished state up to date. */
const settleTime = (a, sought, now_) => {
  const s = of(a), t = sought ? nowOf(s) : s.start === null || !s.timeline ? nowOf(s) : (s.timeline.currentTime - s.start) * s.rate, end = effectEnd(s);
  if (t !== null && s.start !== null && !waitingOf(s)) {
    if (s.rate > 0 && t >= end) s.hold = sought ? t : s.last === undefined || s.last === null ? end : Math.max(s.last, end);
    else if (s.rate < 0 && t <= 0) s.hold = sought ? t : s.last === undefined || s.last === null ? 0 : Math.min(s.last, 0);
    else if (s.rate !== 0) { if (sought && s.hold !== null) s.start = s.timeline.currentTime - s.hold / s.rate; s.hold = null; }
  }
  s.last = nowOf(s);
  const done = stateOf(s) === "finished";
  if (done && !overOf(s).done && !s.finishing) {
    const k = s.finishing = {};
    const go = () => { if (s.finishing !== k) return; s.finishing = 0; if (stateOf(s) !== "finished") return; const o = overOf(s); if (o.done) return; o.done = true; o.ok(a); const at = nowOf(s), when = frameTime; queueTask(() => fire(a, "finish", { currentTime: at, timelineTime: when }, window.AnimationPlaybackEvent)); supersede(a); push(a); };
    if (now_) go(); else queueMicrotask(go);
  } else if (!done) { s.finishing = 0; if (s.over?.done) s.over = deferred(); }
};
/** Lets go of animations that another, finished as well, has covered altogether. */
const supersede = (a) => {
  const f = of(a).effect && of(of(a).effect); if (!f?.target) return;
  const mine = new Set(stepsOf(of(a).effect).flatMap((k) => [...k.props.keys()]));
  for (const [, b] of [...motions]) {
    const s = of(b), g = s.effect && of(s.effect);
    if (b === a || s.sheet || !g || g.target !== f.target || g.part !== f.part || (s.order ?? 0) > (of(a).order ?? 0) || s.replaced !== "active" || stateOf(s) !== "finished") continue;
    if (!stepsOf(s.effect).flatMap((k) => [...k.props.keys()]).every((k) => mine.has(k))) continue;
    s.replaced = "removed"; if (s.id) { $.motionDrop(s.id); motions.delete(s.id); s.id = 0; } lively_.delete(b);
    const at = nowOf(s), when = frameTime; queueTask(() => fire(b, "remove", { currentTime: at, timelineTime: when }, window.AnimationPlaybackEvent));
  }
};
const stateOf = (s) => {
  const t = nowOf(s), rate = s.newRate ?? s.rate;
  if (t === null && s.start === null && !waitingOf(s)) return "idle";
  if (s.pause || s.start === null && !s.play) return "paused";
  if (t !== null && (rate > 0 && t >= effectEnd(s) || rate < 0 && t <= 0)) return "finished";
  return "running";
};
const setGoing = (a, rewind) => {
  const s = take(a), held = s.pause, rate = s.newRate ?? s.rate, end = effectEnd(s); let seek = null, t = nowOf(s);
  if (rewind) {
    if (rate >= 0 && (t === null || t < 0 || t >= end)) seek = 0;
    else if (rate < 0 && (t === null || t <= 0 || t > end)) { if (end === Infinity) oops("InvalidStateError", "What has no end can't start there."); seek = end; }
  }
  if (seek === null && s.start === null && t === null) seek = 0;
  if (seek !== null) { s.hold = seek; s.start = null; }
  let had = false; if (waitingOf(s)) { s.play = s.pause = false; had = true; }
  if (s.hold === null && seek === null && !held && s.newRate === null) return;
  if (s.hold === null) s.hold = nowOf(s);
  if (s.hold !== null) s.start = null;
  if (!had) s.ready = deferred();
  s.play = true; s.replaced = "active";
  settleTime(a, false, false); push(a);
};
let order = 0;

class Animation extends EventTarget {
  constructor(effect = null, line = undefined) {
    super(); blankAnimation(this); const s = of(this); s.self = this; s.order = ++order;
    if (line !== undefined) s.timeline = line;
    if (effect !== null && !(effect instanceof AnimationEffect)) throw new TypeError("The effect is not an AnimationEffect");
    if (effect) { if (of(effect).animation) of(effect).animation.effect = null; s.effect = effect; of(effect).animation = this; }
  }
  get id() { return of(this).name; } set id(v) { of(this).name = str(v); }
  get effect() { return of(this).effect; }
  set effect(v) {
    if (v !== null && !(v instanceof AnimationEffect)) throw new TypeError("The effect is not an AnimationEffect");
    const s = take(this); if (v === s.effect) return;
    if (s.id) { $.motionDrop(s.id); motions.delete(s.id); s.id = 0; s.sheet = false; }
    if (s.effect) of(s.effect).animation = null;
    if (v) { const o = of(v).animation; if (o) o.effect = null; of(v).animation = this; }
    s.effect = v; settleTime(this, false, false); push(this);
  }
  get timeline() { return of(this).timeline; } set timeline(v) { const s = take(this); if (v === s.timeline) return; const t = nowOf(s); s.timeline = v; if (!v && t !== null) { s.start = null; } if (s.start !== null) s.hold = null; settleTime(this, false, false); push(this); }
  get startTime() { return take(this).start; }
  set startTime(v) {
    const s = take(this); if (v !== null) v = finiteOr(v, "startTime");
    const was = nowOf(s); if (s.newRate !== null) { s.rate = s.newRate; s.newRate = null; }
    s.start = v; if (v !== null) { if (s.rate !== 0) s.hold = null; } else s.hold = was;
    if (waitingOf(s)) { s.play = s.pause = false; s.ready.done = true; s.ready.ok(this); }
    settleTime(this, true, false); push(this);
  }
  get currentTime() { return nowOf(take(this)); }
  set currentTime(v) {
    const s = take(this); if (v === null) { if (nowOf(s) !== null) throw new TypeError("The time can't be taken away"); return; }
    v = finiteOr(v, "currentTime");
    if (s.hold !== null || s.start === null || !s.timeline || s.rate === 0) s.hold = v; else s.start = s.timeline.currentTime - v / s.rate;
    if (!s.timeline) s.start = null; s.last = null;
    if (s.pause) { s.hold = v; if (s.newRate !== null) { s.rate = s.newRate; s.newRate = null; } s.start = null; s.pause = false; s.ready.done = true; s.ready.ok(this); }
    settleTime(this, true, false); push(this);
  }
  get playbackRate() { return take(this).rate; }
  set playbackRate(v) { v = finiteOr(v, "playbackRate"); const s = take(this), t = nowOf(s); s.newRate = null; s.rate = v; if (t !== null && s.timeline) this.currentTime = t; else push(this); }
  get playState() { return stateOf(take(this)); }
  get overallProgress() { const s = take(this), t = nowOf(s), e = effectEnd(s); return !s.effect || t === null ? null : e === 0 ? t < 0 ? 0 : 1 : e === Infinity ? 0 : Math.min(1, Math.max(0, t / e)); }
  get rangeStart() { return "normal"; } get rangeEnd() { return "normal"; }
  get replaceState() { return of(this).replaced; }
  get pending() { return waitingOf(take(this)); }
  get ready() { const s = take(this); if (s.play && !s.ready) s.ready = deferred(); return readyOf(s).p; }
  get finished() { const s = take(this); if (!s.over) settleTime(this, false, false); return overOf(s).p; }
  play() { setGoing(this, true); }
  pause() {
    const s = take(this); if (s.pause || stateOf(s) === "paused") return;
    let seek = null; if (nowOf(s) === null) { if (s.rate >= 0) seek = 0; else { const e = effectEnd(s); if (e === Infinity) oops("InvalidStateError", "What has no end can't start there."); seek = e; } }
    if (seek !== null) s.hold = seek;
    if (s.play) s.play = false; else s.ready = deferred();
    s.pause = true; settleTime(this, false, false); push(this); lively_.add(this);
  }
  cancel() {
    const s = take(this);
    if (stateOf(s) !== "idle") {
      if (waitingOf(s)) { s.play = s.pause = false; if (s.newRate !== null) { s.rate = s.newRate; s.newRate = null; } s.ready?.no(new DOMException("The animation was cancelled.", "AbortError")); s.ready = null; } else s.ready = null;
      overOf(s).no(new DOMException("The animation was cancelled.", "AbortError")); s.over = deferred(); s.finishing = 0;
      const when = frameTime; queueTask(() => fire(this, "cancel", { currentTime: null, timelineTime: when }, window.AnimationPlaybackEvent));
    }
    s.hold = s.start = null; s.last = null; if (s.sheet && s.id) { $.motionTime(s.id, null, null, s.rate); s.ours = true; } else push(this); lively_.delete(this);
  }
  finish() {
    const s = take(this), rate = s.newRate ?? s.rate, end = effectEnd(s);
    if (rate === 0 || rate > 0 && end === Infinity) oops("InvalidStateError", "What has no end can't be finished.");
    if (s.newRate !== null) { s.rate = s.newRate; s.newRate = null; }
    const at = rate > 0 ? end : 0;
    if (s.hold !== null || s.start === null || !s.timeline) s.hold = at; else s.start = s.timeline.currentTime - at / rate;
    if (s.start === null && s.timeline) s.start = s.timeline.currentTime - at / rate;
    if (s.pause && s.start !== null) { s.hold = null; }
    if (waitingOf(s)) { s.play = s.pause = false; readyOf(s).done = true; s.ready.ok(this); }
    settleTime(this, true, true); push(this);
  }
  updatePlaybackRate(v) {
    v = finiteOr(v, "playbackRate"); const s = take(this), state = stateOf(s), t = nowOf(s); s.newRate = v;
    if (waitingOf(s)) return;
    if (state === "idle" || state === "paused") { s.rate = v; s.newRate = null; push(this); }
    else if (state === "finished") { s.start = v === 0 ? s.timeline.currentTime : s.timeline.currentTime - t / v; if (v === 0) s.hold = t; s.rate = v; s.newRate = null; settleTime(this, false, false); push(this); }
    else setGoing(this, false);
  }
  reverse() { const s = take(this); if (!s.timeline) oops("InvalidStateError", "The animation has no timeline."); const was = s.newRate; s.newRate = -(s.newRate ?? s.rate); try { setGoing(this, true); } catch (e) { s.newRate = was; throw e; } }
  persist() { of(this).replaced = "persisted"; push(this); }
  commitStyles() {
    const f = of(this).effect && of(of(this).effect); if (!f?.target) return;
    if (f.part) oops("NoModificationAllowedError", "A pseudo-element has no style attribute."); if (!f.target.style) oops("NoModificationAllowedError", "This element has no style attribute."); if (!f.target.isConnected || getComputedStyle(f.target).display === "" || getComputedStyle(f.target).display === "none") oops("InvalidStateError", "The target is not rendered.");
    const cs = getComputedStyle(f.target); for (const k of new Set(stepsOf(of(this).effect).flatMap((x) => [...x.props.keys()]))) { const v = cs.getPropertyValue(k); if (v) f.target.style.setProperty(k, v); }
  }
}
handlers(Animation.prototype, ["finish", "cancel", "remove"]);
class CSSAnimation extends Animation { get animationName() { return of(this).title; } }
class CSSTransition extends Animation { get transitionProperty() { return of(this).title; } }
expose(AnimationTimeline, DocumentTimeline, AnimationEffect, KeyframeEffect, Animation, CSSAnimation, CSSTransition, eventClass("AnimationPlaybackEvent", Event, { currentTime: null, timelineTime: null }));

/** The object for something the style engine has under way. */
const motionObject = (id) => {
  let a = motions.get(id); if (a) return a;
  const m = $.motion(id); if (!m) return null;
  a = Object.create((m[2] === 0 ? CSSTransition : CSSAnimation).prototype); own.set(a, {}); blankAnimation(a);
  const f = Object.create(KeyframeEffect.prototype), s = of(a);
  Object.assign(of(f), { target: m[0], part: m[1] || null, native: id, blend: "replace", animation: a, timing: { delay: m[4], endDelay: m[5], duration: m[6], iterations: m[7], iterationStart: m[8], direction: ways[m[9]], fill: fills[m[10]], easing: m[11] } });
  Object.assign(s, { self: a, id, sheet: true, title: m[3], effect: f, order: 0 });
  motions.set(id, a); take(a); if (s.play) s.ready = deferred();
  return a;
};
const motionsOn = (e, deep, part = deep ? undefined : "") => $.motions(e, deep).map(motionObject).filter((a) => a && stateOf(take(a)) !== "idle" && relevant(a) && (part === undefined || (of(of(a).effect).part ?? "") === part));
/** Whether an animation still does something, or will. */
const relevant = (a) => { const s = of(a), t = timingOf(s.effect), n = nowOf(s); if (n === null) return waitingOf(s); const p = $.place(numbersOf(t), t.easing, n, s.rate); return p[1] !== null || p[0] === 1 && s.rate > 0 || p[0] === 3 && s.rate < 0 || p[0] === 2; };
const animation = (e, frames_, o) => { const f = new KeyframeEffect(e, frames_, o), a = new Animation(f, isObj(o) && "timeline" in o ? o.timeline : timeline); if (isObj(o) && o.id !== undefined) a.id = o.id; a.play(); return a; };

/** Moves everything to the time of a new frame and tells the page about it. */
const moveOn = () => {
  frameTime = performance.now();
  const done = [];
  for (const a of [...lively_]) {
    const s = take(a);
    if (!s.timeline) continue;
    if (s.sheet && !s.ours) { if (s.gone) lively_.delete(a); else done.push(a); continue; }
    if (s.play) {
      const t = s.hold; s.play = false;
      if (s.newRate !== null) { s.rate = s.newRate; s.newRate = null; }
      if (s.hold !== null) { s.start = s.rate === 0 ? frameTime : frameTime - s.hold / s.rate; if (s.rate !== 0) s.hold = null; }
      s.last = t; s.ready.done = true; s.ready.ok(a); push(a);
    } else if (s.pause) {
      const t = nowOf(s); s.pause = false; if (s.newRate !== null) { s.rate = s.newRate; s.newRate = null; }
      if (s.start !== null && s.hold === null) s.hold = t; s.start = null; s.ready.done = true; s.ready.ok(a); push(a);
    }
    done.push(a);
  }
  const notes = $.advance(frameTime);
  for (const a of done) { settleTime(a, false, false); keepLively(a); }
  $.jobs();
  for (const [id, e, part, type, name, elapsedTime] of notes) {
    const a = motions.get(id); if (a) { const s = take(a); if (s.play === false && s.ready && !s.ready.done) { s.ready.done = true; s.ready.ok(a); } if (type.endsWith("end") || type.endsWith("cancel")) { if (type.endsWith("end")) { s.gone ? (s.start = null, s.hold = elapsedTime * 1000) : 0; const o = overOf(s); if (!o.done) { o.done = true; o.ok(a); fire(a, "finish", { currentTime: elapsedTime * 1000, timelineTime: frameTime }, window.AnimationPlaybackEvent); } } else { overOf(s).no(new DOMException("The animation was cancelled.", "AbortError")); s.over = deferred(); s.start = s.hold = null; fire(a, "cancel", { currentTime: null, timelineTime: frameTime }, window.AnimationPlaybackEvent); } } }
    if (!e) continue;
    const init = { bubbles: true, elapsedTime: Number(elapsedTime.toFixed(6)), pseudoElement: part };
    if (type.startsWith("transition")) fire(e, type, { ...init, propertyName: name }, window.TransitionEvent); else fire(e, type, { ...init, animationName: name }, window.AnimationEvent);
    $.jobs();
  }
};
/** In how many milliseconds something moves again, or a negative number. */
const motionWait = () => {
  let w = $.motionWait();
  for (const a of lively_) { const s = of(a); if (s.sheet && !s.ours) continue; if (waitingOf(s)) return 0; const end = s.rate > 0 ? effectEnd(s) : 0; if (end === Infinity) continue; const left = Math.max((end - nowOf(s)) / s.rate, 0); if (w < 0 || left < w) w = left; }
  return w;
};
