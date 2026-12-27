// The Sway film: path-traced photographs of the hammock on a plain 2D canvas (assets/story, made by tools/film).
// Every place is one still plate; only the hammock is drawn over it, frame by frame, so it can really swing
// and answer a push while the page stays light. No WebGL, no libraries.
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

/* a view is given in metres at the hammock: w/wp = width on a wide/tall screen, y/yp = where its middle sits on the screen (0 top, 1 bottom), sx = how far it moves aside for the text,
   x = the middle of the hammock itself (it is seen at an angle) */
const VIEW = {
  F: { w: 4.7, wp: 3.42, y: .60, yp: .615, sx: 0, x: -.04 },
  P: { w: 4.3, wp: 3.3, y: .60, yp: .60, sx: .19, x: -0.17 },
  B: { w: 4.6, wp: 3.4, y: .60, yp: .61, sx: .15, x: -0.2 },
  S: { w: 4.6, wp: 3.4, y: .60, yp: .61, sx: .15, x: -0.2 },
  D: { w: 4.6, wp: 3.45, y: .60, yp: .60, sx: .15, x: 0.16 },
  G: { w: 4.6, wp: 3.4, y: .64, yp: .61, sx: 0, x: -.12 },
  N: { w: 4.6, wp: 3.45, y: .60, yp: .46, sx: .2, x: 0.06 },
};
/* the story: which place is on screen, and the dissolves between them (scroll progress) */
const CUTS = [['F', 0], ['P', .058, .082], ['B', .37, .402], ['S', .606, .618], ['D', .664, .69], ['L', .765, .795], ['N', .885, .915]];
const SWING = { F: 1, S: 1, D: 1, L: 1, N: 1, G: 1 };

export class SwayFilm {
  constructor(canvas, { phone = false, rtl = true, home = 'field', base = 'assets/story/', v = '' } = {}) {
    Object.assign(this, { c: canvas, g: canvas.getContext('2d', { alpha: false }), k: phone ? 'm' : 'd', rtl, base, v, p: 0, t: 0, th: .1, vel: 0, mix: 0, colour: 'blue', was: 'blue' });
    this.max = phone ? 46 : 60; this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.cuts = CUTS.map(c => [...c]); if (home !== 'field') this.cuts[0][0] = home === 'beach' ? 'G' : 'D';
    this.bins = new Map(); this.pics = new Map(); this.plates = {}; this.dirty = true;
  }
  url(f) { return this.base + f + (this.v && '?v=' + this.v); }
  async load() {   // one still and one pose are enough to begin; the other poses arrive while it already hangs there
    this.ix = await (await fetch(this.url('index.json'))).json();
    if (this.k === 'm') for (const s in this.ix) this.ix[s].f = this.ix[s].f.filter(f => !f.h);   // the in-between poses are packed for wide screens only
    const first = this.now()[0];
    this.bin(first, this.colour);
    const i = this.ix[first].f.length >> 1;
    await Promise.all([first !== 'L' && this.plate(first), this.until(() => this.has(first, this.colour, i)).then(() => this.pic(first, this.colour, i))]);
    this.ahead();
    return this;
  }
  /* download only what is close: this place and the next two, never more than two files at a time */
  ahead() {
    if (!this.ix) return;
    const seq = this.cuts.map(c => c[0]), at = seq.indexOf(this.now()[0]); let busy = [...this.bins.values()].filter(b => !b.done).length;
    for (const s of seq.slice(at, at + 3)) {
      if (s !== 'L') this.plate(s).catch(() => {});
      if (busy > 1) return;
      if (!this.bins.has(`${s}-${this.colour}-${this.k}`)) { this.bin(s, this.colour); busy++; }
    }
  }
  plate(s) {
    const k = s === 'B' ? 'S' : s; if (!this.plates[k]) {
      const i = new Image(), e = this.plates[k] = {}; i.src = this.url(`${k}-${this.k}.webp`);
      e.job = i.decode().then(() => { e.img = i; this.dirty = true; }, x => { delete this.plates[k]; throw x; });
    }
    return this.plates[k].job;
  }
  /* poses are packed coarse to fine and used as soon as their bytes are here */
  bin(s, c) {
    const id = `${s}-${c}-${this.k}`; let e = this.bins.get(id); if (e) return e;
    const o = this.ix[s].o[`${c}-${this.k}`]; e = { have: 0, buf: new Uint8Array(Math.max(...o.map(x => x[1]))) }; this.bins.set(id, e);
    const end = () => { this.dirty = true; this.waits?.splice(0).forEach(f => f()); };
    (async () => {
      const r = await fetch(this.url(id + '.bin')); if (!r.ok) throw Error(id);
      const put = d => { e.buf.set(d.subarray(0, e.buf.length - e.have), e.have); e.have = Math.min(e.buf.length, e.have + d.length); end(); };
      if (r.body?.getReader) { const q = r.body.getReader(); for (let x; !(x = await q.read()).done;) put(x.value); } else put(new Uint8Array(await r.arrayBuffer()));
      e.done = true; this.ahead();
    })().catch(() => { e.done = true; e.bad = true; end(); setTimeout(() => { if (e.have < e.buf.length) this.bins.delete(id); }, 4000); });
    return e;
  }
  has(s, c, i) { const b = this.bins.get(`${s}-${c}-${this.k}`), o = this.ix[s]?.o[`${c}-${this.k}`]?.[i]; return !!(b && o && b.have >= o[1]); }
  async until(ok) { while (!ok()) { if ([...this.bins.values()].some(b => b.bad)) throw Error('film'); await new Promise(r => (this.waits ||= []).push(r)); } }
  /* decoded frames: a small window round the current one, oldest out first, so phones never run out of memory */
  pic(s, c, i) {
    const id = `${s}${c}${i}`, had = this.pics.get(id); if (had) { this.pics.delete(id); this.pics.set(id, had); return had.job; }
    if (!this.has(s, c, i)) return null;
    const b = this.bins.get(`${s}-${c}-${this.k}`), o = this.ix[s].o[`${c}-${this.k}`][i], e = {}; this.pics.set(id, e);
    e.job = createImageBitmap(new Blob([b.buf.subarray(o[0], o[1])], { type: 'image/webp' })).then(m => { e.gone ? m.close() : (e.img = m); this.dirty = true; }, () => {});
    while (this.pics.size > this.max) { const [k, x] = this.pics.entries().next().value; this.pics.delete(k); x.gone = true; x.img?.close(); }
    return e.job;
  }
  got(s, c, i) { return this.pics.get(`${s}${c}${i}`)?.img; }
  phase(s, th) { const f = this.ix[s].f; const a = f[0].th, b = f[f.length - 1].th; let x = clamp((th - a) / (b - a)) * (f.length - 1), i = Math.min(f.length - 2, Math.max(0, Math.floor(x)));
    if (f[i].th > th || f[i + 1].th < th) { i = 0; while (i < f.length - 2 && f[i + 1].th <= th) i++; }   // poses may lie closer together in the middle
    return i + clamp((th - f[i].th) / (f[i + 1].th - f[i].th)); }
  frameOf(s) {
    if (SWING[s]) return this.phase(s, this.th);
    const f = this.ix[s].f; let i = 0; while (i < f.length - 1 && Math.abs(f[i + 1].p - this.p) <= Math.abs(f[i].p - this.p)) i++; return i;
  }
  setColour(c, now) {
    if (c === this.colour) return; this.was = now ? c : this.colour; this.colour = c; this.mix = now ? 0 : 1; this.dirty = true;
    if (this.ix) { const s = this.now()[0]; this.bin(s, c); this.ahead(); }
  }
  push(v) { this.vel += v; }
  size(w, h) { this.w = w; this.h = h; this.c.width = Math.round(w * this.dpr); this.c.height = Math.round(h * this.dpr); this.dirty = true; }
  step(dt) {   // pendulum: gravity, damping, a breath of wind, and whatever the visitor does
    dt = Math.min(dt, .05); this.t += dt; const g = 9.81 / .62;
    for (let i = 0; i < 2; i++) { const d = dt / 2; this.vel += (-g * Math.sin(this.th) - this.vel * .42 + 1.1 * Math.sin(this.t * 3.6) * (.5 + .5 * Math.sin(this.t * .23))) * d; this.th = clamp(this.th + this.vel * d, -.4, .4); }
    if (Math.abs(this.th) >= .4) this.vel *= -.3;
    if (this.mix) { const ready = this.got(this.now()[0], this.colour, this.last) || this.mix < 1; if (ready) this.mix = Math.max(0, this.mix - dt / .7); this.dirty = true; }
  }
  now() {   // [place, next place, dissolve 0..1]
    const C = this.cuts, p = this.p; let i = 0; while (i < C.length - 1 && p >= C[i + 1][1]) i++;
    if (i && p < C[i][2]) return [C[i - 1][0], C[i][0], ss(C[i][1], C[i][2], p)]; return [C[i][0], null, 0];
  }
  /* the window on a plate: metres on screen */
  view(s) {
    const V = VIEW[s], pl = this.ix[s].plate[this.k], a = this.w / this.h, tall = this.k === 'm';
    const z = s === 'P' ? ss(.215, .27, this.p) * (1 - ss(.335, .365, this.p)) : 0;   // a slow push in on the closed bag
    let w = (tall ? V.wp : V.w * Math.max(1, 1.5 / a * .97)) * (1 - .27 * z), h = w / a; const PW = pl[2] - pl[1], PH = pl[4] - pl[3];
    const f = Math.min(1, PW / w, PH / h); w *= f; h *= f;
    const cx = clamp(V.x + (tall || this.p < .055 ? 0 : V.sx) * w * (this.rtl ? 1 : -1), pl[1] + w / 2, pl[2] - w / 2), cy = clamp(lerp(((tall ? V.yp : V.y) - .5) * h, -.55 + (tall ? .12 : .16) * h, z), pl[3] + h / 2, pl[4] - h / 2);
    return { x: cx - w / 2, y: cy + h / 2, m: this.w / w };
  }
  /* metres at the hammock -> px */
  at(x, y, s) { const v = this.view(s); return [(x - v.x) * v.m, (v.y - y) * v.m]; }
  put(s, alpha) {
    const g = this.g, at = this.frameOf(s), i = Math.floor(at + .001), mix = SWING[s] ? Math.round((at - i) * 12) / 12 : 0; this.last = i;
    const n = this.ix[s].f.length, near = SWING[s] ? 2 : 4, c = this.colour;
    this.bin(s, c);
    for (let d = 0; d <= near; d++) { this.pic(s, c, i + d); if (d) this.pic(s, c, i - d); }
    if (this.mix) { this.pic(s, this.was, i); }
    const best = c => { for (let d = 0; d < n; d++) { if (this.got(s, c, i + d)) return i + d; if (this.got(s, c, i - d)) return i - d; } return -1; };
    let one;
    if (s === 'L') {   // lying in it: the hammock stays, the world swings
      one = (c, j, a) => { const m = this.got(s, c, j); g.globalAlpha = a; const q = Math.max(this.w / m.width, this.h / m.height); g.drawImage(m, (this.w - m.width * q) / 2, (this.h - m.height * q) / 2, m.width * q, m.height * q); };
    } else {
      const v = this.view(s), pl = this.ix[s].plate[this.k], img = this.plates[pl[0]]?.img; g.globalAlpha = alpha;
      if (img) g.drawImage(img, (pl[1] - v.x) * v.m, (v.y - pl[4]) * v.m, (pl[2] - pl[1]) * v.m, (pl[4] - pl[3]) * v.m);
      one = (c, j, a) => { const f = this.ix[s].f[j].w; g.globalAlpha = a; g.drawImage(this.got(s, c, j), (f[0] - v.x) * v.m, (v.y - f[3]) * v.m, (f[1] - f[0]) * v.m, (f[3] - f[2]) * v.m); };
    }
    const both = (c, a) => { const j = best(c); if (j < 0) return; one(c, j, a); if (mix && j === i && this.got(s, c, i + 1)) one(c, i + 1, a * mix); };   // melts from pose to pose, so the swing flows
    both(c, alpha); if (this.mix) both(this.was, alpha * this.mix); g.globalAlpha = 1;
  }
  ready(s) { const c = this.colour, n = this.ix[s].f.length; if (s !== 'L' && !this.plates[s === 'B' ? 'S' : s]?.img) return false; for (let i = 0; i < n; i++) if (this.got(s, c, i) || this.got(s, this.was, i)) return true; return false; }
  draw() {
    let [a, b, k] = this.now(); if (a !== this.place) { this.place = a; this.ahead(); }
    // a place that has not arrived yet waits behind the one that has
    if (b && !this.ready(b)) { this.warm(b); b = null; k = 0; } if (!this.ready(a)) { this.warm(a); if (this.shown && this.ready(this.shown)) a = this.shown; } else this.shown = a;
    const key = `${a}${b}${k.toFixed(3)}${(this.frameOf(a) * 12 | 0)}${b ? this.frameOf(b) * 12 | 0 : ''}${this.mix}${a === 'P' ? this.p : ''}`;
    if (!this.dirty && key === this.key) return; this.key = key; this.dirty = false;   // nothing moved: nothing to do
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.put(a, 1); if (b && k > 0) this.put(b, k);
  }
  warm(s) { if (s !== 'L') this.plate(s).catch(() => {}); this.bin(s, this.colour); const n = this.ix[s].f.length, i = Math.floor(this.frameOf(s)); for (let d = 0; d < n; d++) for (const j of [i + d, i - d]) if (this.has(s, this.colour, j)) { this.pic(s, this.colour, j); return; } }
}
