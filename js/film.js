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
  async load() {   // the opening first; everything else follows quietly in story order
    this.ix = await (await fetch(this.url('index.json'))).json();
    const first = this.cuts[0][0];
    await Promise.all([this.plate(first), this.bin(first, this.colour)]);
    await this.pic(first, this.colour, this.phase(first, this.th));
    this.rest();
    return this;
  }
  async rest() {
    const seq = [...new Set(this.cuts.map(c => c[0]))];
    for (const s of seq) try { await Promise.all([s !== 'L' && this.plate(s), this.bin(s, this.colour)]); this.dirty = true; } catch (e) {}
  }
  async plate(s) {
    const k = s === 'B' ? 'S' : s; if (this.plates[k]) return;
    const i = new Image(); i.src = this.url(`${k}-${this.k}.webp`); await i.decode(); this.plates[k] = i;
  }
  bin(s, c) {
    const id = `${s}-${c}-${this.k}`; if (!this.bins.has(id)) this.bins.set(id, fetch(this.url(id + '.bin')).then(r => { if (!r.ok) throw Error(id); return r.arrayBuffer(); }).then(b => (this.bins.get(id).data = b)).catch(e => { this.bins.delete(id); throw e; }));
    return this.bins.get(id);
  }
  /* decoded frames: a small window round the current one, oldest out first, so phones never run out of memory */
  pic(s, c, i) {
    const id = `${s}${c}${i}`, had = this.pics.get(id); if (had) { this.pics.delete(id); this.pics.set(id, had); return had.job; }
    const b = this.bins.get(`${s}-${c}-${this.k}`), o = this.ix[s]?.o[`${c}-${this.k}`]; if (!o || i < 0 || i > o.length - 2) return null;
    if (!b?.data) { this.bin(s, c).then(() => { this.dirty = true; }).catch(() => {}); return null; }
    const e = {}; this.pics.set(id, e);
    e.job = createImageBitmap(new Blob([new Uint8Array(b.data, o[i], o[i + 1] - o[i])], { type: 'image/webp' })).then(m => { e.gone ? m.close() : (e.img = m); this.dirty = true; });
    while (this.pics.size > this.max) { const [k, x] = this.pics.entries().next().value; this.pics.delete(k); x.gone = true; x.img?.close(); }
    return e.job;
  }
  got(s, c, i) { return this.pics.get(`${s}${c}${i}`)?.img; }
  phase(s, th) { const f = this.ix[s].f; const a = f[0].th, b = f[f.length - 1].th; return clamp(Math.round((th - a) / (b - a) * (f.length - 1)), 0, f.length - 1); }
  frameOf(s) {
    if (SWING[s]) return this.phase(s, this.th);
    const f = this.ix[s].f; let i = 0; while (i < f.length - 1 && Math.abs(f[i + 1].p - this.p) <= Math.abs(f[i].p - this.p)) i++; return i;
  }
  setColour(c, now) {
    if (c === this.colour) return; this.was = now ? c : this.colour; this.colour = c; this.mix = now ? 0 : 1; this.dirty = true;
    if (this.ix) { const s = this.now()[0]; this.bin(s, c).then(() => this.rest()).catch(() => {}); }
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
    const g = this.g, i = this.frameOf(s); this.last = i; g.globalAlpha = alpha;
    const n = this.ix[s].f.length, near = SWING[s] ? 2 : 4; const c = this.colour;
    for (let d = 0; d <= near; d++) { this.pic(s, c, i + d); if (d) this.pic(s, c, i - d); }
    if (this.mix) this.pic(s, this.was, i);
    const best = c => { for (let d = 0; d < n; d++) { if (this.got(s, c, i - d)) return i - d; if (this.got(s, c, i + d)) return i + d; } return -1; };
    if (s === 'L') {   // lying in it: the hammock stays, the world swings
      const one = (c, a) => { const j = best(c), m = j >= 0 && this.got(s, c, j); if (!m) return; g.globalAlpha = a; const q = Math.max(this.w / m.width, this.h / m.height); g.drawImage(m, (this.w - m.width * q) / 2, (this.h - m.height * q) / 2, m.width * q, m.height * q); };
      one(c, alpha); if (this.mix) one(this.was, alpha * this.mix); g.globalAlpha = 1; return;
    }
    const v = this.view(s), pl = this.ix[s].plate[this.k], img = this.plates[pl[0]];
    if (img) g.drawImage(img, (pl[1] - v.x) * v.m, (v.y - pl[4]) * v.m, (pl[2] - pl[1]) * v.m, (pl[4] - pl[3]) * v.m);
    const one = (c, a) => { const j = best(c); if (j < 0) return; const f = this.ix[s].f[j].w; g.globalAlpha = a; g.drawImage(this.got(s, c, j), (f[0] - v.x) * v.m, (v.y - f[3]) * v.m, (f[1] - f[0]) * v.m, (f[3] - f[2]) * v.m); };
    one(c, alpha); if (this.mix) one(this.was, alpha * this.mix); g.globalAlpha = 1;
  }
  draw() {
    const [a, b, k] = this.now(), key = `${a}${b}${k.toFixed(3)}${this.frameOf(a)}${b ? this.frameOf(b) : ''}${this.mix}${a === 'P' ? this.p : ''}`;
    if (!this.dirty && key === this.key) return; this.key = key; this.dirty = false;   // nothing moved: nothing to do
    this.g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.put(a, 1); if (b && k > 0) this.put(b, k);
  }
}
