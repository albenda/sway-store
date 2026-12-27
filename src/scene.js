// Sway: the page's living scene. One real-time hammock that sways, packs into its bag, travels and opens again.
import * as THREE from 'three';
import { makeHammock, makeBag, stripes, AXIS } from './model.js';
import { makeSky, makeSea, SKIES, mixSky, newSky } from './sky.js';
import { makeField, makeSand, makeDeck } from './places.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const D2R = Math.PI / 180;

/* the story, in scroll progress. index.html's captions use the same numbers (data-at) */
export const T = {
  packOpen: .085, pack0: .105, pack1: .225, close: .265,
  toss0: .33, toss1: .445, open: .475, build0: .475, build1: .60,
  deck0: .655, deck1: .725, lie0: .745, lie1: .80, rise0: .865, rise1: .92,
};
/* camera: az/el in degrees round a target, w = half of the width that must stay visible (metres) */
const KEYS = [
  { p: 0,    t: [0, .74, 0],   az: -13, el: 1.2, w: 2.35, wp: 1.86, sy: .145, syp: .13 },
  { p: .07,  t: [0, .70, 0],   az: -8,  el: 3,   w: 2.3,  wp: 1.86, sy: .13, syp: .11 },
  { p: .15,  t: [0, .5, .2],   az: 20,  el: 14,  w: 2.3,  wp: 1.62, sx: .17, syp: .11 },
  { p: .24,  t: [0, .22, .6],  az: 27,  el: 15,  w: 1.35, wp: 1.05, sx: .17, syp: .10 },
  { p: .33,  t: [0, .16, .75], az: -24, el: 11,  w: 1.5,  wp: .95,  sx: .19, syp: .08 },
  { p: .385, t: [0, 6.1, .75], az: -14, el: -22, w: 1.5,  wp: 1.0,  sx: .0 },
  { p: .445, t: [0, .2, .75],  az: -20, el: 13,  w: 1.5,  wp: 1.0,  sx: .15, syp: .09 },
  { p: .51,  t: [0, .45, .2],  az: -28, el: 15,  w: 2.5,  wp: 1.66, sx: .16, syp: .10 },
  { p: .60,  t: [0, .62, 0],   az: 6,   el: 6,   w: 2.6,  wp: 1.86, sx: .15, syp: .11 },
  { p: .65,  t: [0, .62, 0],   az: 2,   el: 5,   w: 2.6,  wp: 1.86, sx: .15, syp: .11 },
  { p: .73,  t: [0, .62, 0],   az: 26,  el: 12,  w: 2.95, wp: 2.0,  sx: .18, syp: .10 },
  { p: .80,  lie: 1 },
  { p: .865, lie: 1 },
  { p: .935, t: [0, .86, 0],   az: 10,  el: 4,   w: 2.7,  wp: 1.95, sx: .17, syp: -.10 },
  { p: 1,    t: [0, .86, 0],   az: -5,  el: 3.4, w: 2.6,  wp: 1.95, sx: .17, syp: -.10 },
];

export class SwayScene {
  constructor(canvas, { phone = false, rtl = true, logo = null, dpr, home = 'field' } = {}) {
    this.phone = phone; this.home = home; this.rtl = rtl; this.p = 0; this.colour = 0; this.colourTo = 0; this.t = 0;
    this.th = .10; this.vel = 0; this.wind = 0;
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = dpr || Math.min(devicePixelRatio || 1, phone ? 1.75 : 1.75); r.setPixelRatio(this.dpr);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    const s = this.s = new THREE.Scene(); s.fog = new THREE.Fog('#fff', 18, 75);
    this.cam = new THREE.PerspectiveCamera(32, 1, .04, 200);
    this.sky = makeSky(); s.add(this.sky.mesh); this.sea = makeSea(); s.add(this.sea.mesh);
    this.field = makeField({ phone }); this.sand = makeSand(); this.deck = makeDeck(); s.add(this.field.g, this.sand.g, this.deck.g);
    this.h = makeHammock({ phone }); s.add(this.h.root);
    this.bag = makeBag(labelTex(logo)); s.add(this.bag.g);
    this.hemi = new THREE.HemisphereLight('#fff', '#777', 1); s.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -3.4, right: 3.4, top: 3, bottom: -3, near: .5, far: 24 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .012; sun.shadow.radius = 3; s.add(sun, sun.target);
    this.lampA = new THREE.PointLight('#ffc58c', 0, 9, 1.6); this.lampA.position.set(-1.2, 2.1, 1.5); this.lampB = this.lampA.clone(); this.lampB.position.set(1.5, 2.05, -1.1); s.add(this.lampA, this.lampB);
    this.cur = newSky(); this.tmp = newSky();
    this.envs = {}; this.pm = new THREE.PMREMGenerator(r);
    this.keys = KEYS; this.pose = this.h.parts.map(() => 0);
  }
  /* reflections for the black steel come from the sky itself */
  env(name) {
    if (this.envs[name]) return this.envs[name];
    const sc = new THREE.Scene(), sky = makeSky(); this.applySky(sky.u, SKIES[name]); sky.u.sea.value = 0; sc.add(sky.mesh);
    const g = new THREE.Mesh(new THREE.CircleGeometry(60, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: name === 'night' ? '#10141f' : name === 'blue' || name === 'brown' ? '#6d7f3a' : '#cdb285' })); g.position.y = -1; sc.add(g);
    return (this.envs[name] = this.pm.fromScene(sc, .02, .1, 100).texture);
  }
  applySky(u, k) { u.top.value.copy(k.top); u.mid.value.copy(k.mid); u.hor.value.copy(k.hor); u.sunCol.value.copy(k.sun); u.sunDir.value.copy(k.dir); u.cloud.value = k.cloud; u.star.value = k.star; }
  size(w, h) { this.w = w; this.hh = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; }
  setColour(c, now) { this.colourTo = c === 'brown' ? 1 : 0; if (now) this.colour = this.colourTo; }
  push(v) { this.vel += v; }
  camAt(p, out) {
    let i = 0; const K = this.keys; while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = this.camKey(K[i]), b = this.camKey(K[i + 1]), k = ss(K[i].p, K[i + 1].p, p);
    out.pos = a.pos.lerp(b.pos, k); out.tgt = a.tgt.lerp(b.tgt, k); out.fov = lerp(a.fov, b.fov, k); out.sx = lerp(a.sx, b.sx, k); out.sy = lerp(a.sy, b.sy, k); out.lie = lerp(a.lie, b.lie, k);
    return out;
  }
  camKey(k) {
    const tall = this.cam.aspect < .9;
    if (k.lie) {   // lying down: head at one end, looking along the cloth to the far fork and the sky
      return { pos: V(-.70, .985 - .17, .0), tgt: V(.9, tall ? 1.62 : 1.34, .02), fov: tall ? 74 : 56, sx: 0, sy: 0, lie: 1 };
    }
    const fov = tall ? 34 : 28, half = Math.tan(fov / 2 * D2R) * this.cam.aspect, w = tall ? k.wp : k.w * Math.max(1, 1.55 / this.cam.aspect * .92);
    const d = w / half, t = V(...k.t), az = k.az * D2R, el = k.el * D2R;
    const pos = V(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(t); if (k.el > -5) pos.y = Math.max(.2, pos.y);
    return { pos, tgt: t, fov, sx: tall ? 0 : (k.sx || 0) * (this.rtl ? 1 : -1), sy: tall ? (k.syp || 0) : (k.sy || 0), lie: 0 };
  }
  /* pure function of scroll (plus the swing), so any point of the story can be drawn on its own */
  layout() {
    const p = this.p, h = this.h, inv = ss;
    // how far each part is built (1) or packed (0)
    const packing = p < (T.toss0 + T.toss1) / 2;
    const B = packing ? 1 - clamp((p - T.pack0) / (T.pack1 - T.pack0)) : clamp((p - T.build0) / (T.build1 - T.build0));
    const bagIn = packing ? ss(T.packOpen - .035, T.packOpen + .01, p) : 1;
    const lid = packing ? ss(T.packOpen, T.pack0 + .012, p) * (1 - ss(T.pack1 - .002, T.close, p)) : ss(T.toss1 + .004, T.open + .012, p);
    // the bag: arrives, is thrown to the sea, lands
    const tk = clamp((p - T.toss0) / (T.toss1 - T.toss0)), fly = Math.sin(Math.PI * tk), away = packing ? 0 : ss(T.build1 - .035, T.build1 + .01, p);
    const bz = lerp(.75, -.95, away), land = packing ? 0 : Math.exp(-Math.pow((p - T.toss1) / .006, 2));
    const deckLift = .034 * (this.home === 'deck' && p < .387 ? 1 : ss(T.deck0, T.deck0 + .03, p));
    const bagPos = V(lerp(0, .35, away), .118 + 6.1 * fly * fly * (tk > 0 && tk < 1 ? 1 : 0) + (1 - bagIn) * 2.6 + deckLift, bz);
    const b = this.bag; b.g.visible = bagIn > .002 && away < .999; b.g.position.copy(bagPos);
    b.g.rotation.set(fly * .5 * Math.sin(tk * 9), tk * Math.PI * 4 + (1 - bagIn) * .7, fly * .35 * Math.sin(tk * 7));
    const flat = away; b.g.scale.set(1 - flat * .3, (1 - flat * .8) * (1 - land * .14), 1 + land * .06); if (away > 0) b.g.position.y = lerp(b.g.position.y, .03 + deckLift, away); b.g.scale.multiplyScalar(1 - ss(.9, 1, away));
    b.lids.forEach(l => { l.h.rotation.x = l.s * lid * 2.15; }); b.zipper.visible = lid < .03;
    const bagM = new THREE.Matrix4().compose(bagPos, b.g.quaternion, V(1, 1, 1));
    // parts
    const n = 4.9; const q = new THREE.Quaternion(), pos = V(0, 0, 0), inBag = B < .999;
    h.parts.forEach((a, i) => {
      const k0 = a.order / n * .9, k = ss(0, 1, (B - k0 - (i % 2) * .025) / .2), hid = k <= 0 && lid < .02;
      a.g.visible = !hid; pos.copy(a.packed).applyMatrix4(bagM); q.copy(b.g.quaternion).multiply(a.pq);
      a.g.position.lerpVectors(pos, a.pos, k); a.g.position.y += Math.sin(Math.PI * k) * (.5 + a.order * .1) + deckLift * k; a.g.position.z += Math.sin(Math.PI * k) * .12;
      a.g.quaternion.slerpQuaternions(q, a.q, ss(.12, 1, k)); if (a.order === 3) { const f = lerp(.5, 1, ss(0, .35, k)); a.g.scale.set(1, f, f); }   // the fork folds flat to fit the bag
      if (k > 0 && k < 1) a.g.rotateX((1 - k) * 5);
    });
    // cloth: leaves first when packing, arrives last when building
    const c = ss(0, 1, (B - .80) / .2), roll = 1 - ss(.35, 1, c);
    const sw = h.swing; pos.set(0, .055, .0).applyMatrix4(bagM); sw.visible = c > 0 || lid > .02;
    sw.position.lerpVectors(pos, V(0, AXIS + deckLift, 0), ss(0, .8, c)); sw.position.y += Math.sin(Math.PI * clamp(c * 1.2)) * .45;
    const lie = ss(T.lie0 + .01, T.lie1 - .005, p) * (1 - ss(T.rise0, T.rise1 - .01, p));
    h.cloth.morphTargetInfluences[0] = lie * (1 - roll); h.cloth.morphTargetInfluences[1] = roll;
    const free = ss(.75, 1, c); sw.rotation.set(this.th * free, 0, 0); sw.position.z += 0;
    sw.quaternion.slerp(b.g.quaternion, 1 - ss(0, .7, c));
    h.fans.forEach(f => { const e = ss(.55, 1, c); f.g.scale.setScalar(Math.max(.001, e)); f.g.visible = e > .01; f.g.position.x = f.s * lerp(.46, 1.1, 1 - roll); });
    h.tails.forEach(t => { const e = ss(.7, 1, c); t.g.visible = e > .01; t.g.position.y = deckLift; t.g.scale.set(1, 1, 1); });
    this.stage = { packing, B, c, lie, fly: tk > 0 && tk < 1, bagPos };
    // places
    const landed = p > .387, beach = landed || this.home !== 'field', deckHome = !landed && this.home === 'deck'; this.field.g.visible = !beach; this.sand.g.visible = this.sea.mesh.visible = beach; this.sky.u.sea.value = beach ? 1 : 0;
    const night = ss(.795, .855, p), dusk = ss(.70, .775, p), lit = ss(.80, .88, p);
    this.deck.set(deckHome ? 1 : clamp((p - T.deck0) / (T.deck1 - T.deck0)), lit, deckHome ? 1 : ss(.75, .79, p)); this.deck.pots.forEach((o, i) => { o.visible = this.cam.aspect < .9 || i === (this.rtl ? 0 : 1); });
    // sky
    const k = this.cur; mixSky(k, SKIES.blue, SKIES.brown, this.colour); if (this.home === 'beach') mixSky(k, k, SKIES.sunset, .8); mixSky(k, k, SKIES.beach, ss(.36, .41, p)); if (dusk) mixSky(k, k, SKIES.sunset, dusk); if (night) mixSky(k, k, SKIES.night, night);
    this.applySky(this.sky.u, k);
    const E = night > .5 ? 'night' : dusk > .5 || (this.home === 'beach' && !landed) ? 'sunset' : beach ? 'beach' : this.colour > .5 ? 'brown' : 'blue'; this.s.environment = this.env(E); this.s.environmentIntensity = night > .5 ? 1.1 : .55;
    this.s.fog.color.copy(k.hor); if (!beach) this.s.fog.color.lerp(FIELD, .62); this.hemi.color.copy(k.mid).lerp(WHITE, .55); this.hemi.groundColor.set(beach ? '#c9a873' : '#7d8a4a').lerp(BLACK, night * .7); this.hemi.intensity = k.amb * .95;
    this.sun.color.copy(k.sun); this.sun.intensity = k.si; this.sun.position.copy(k.dir).multiplyScalar(9); this.sun.target.position.set(0, .5, 0); if (this.stage.fly) this.sun.position.y += bagPos.y, this.sun.target.position.y += bagPos.y;
    this.lampA.intensity = 9.5 * lit; this.lampB.intensity = 7 * lit;
    const su = this.sea.u; su.hor.value.copy(k.hor); su.sunCol.value.copy(k.sun); su.sunDir.value.copy(k.dir); su.lum.value = lerp(lerp(1, .62, dusk), .16, night);
    const fu = this.field.u; fu.sunDir.value.copy(k.dir); fu.sunCol.value.copy(k.sun).multiplyScalar(k.si * .9); fu.amb.value.copy(k.mid).lerp(WHITE, .45).multiplyScalar(k.amb); fu.hor.value.copy(k.hor); fu.warm.value = this.colour;
    // camera
    const o = this.camAt(p, {}); const swing = this.th * o.lie * .9;   // you swing with it
    if (o.lie > 0) { const y = o.pos.y - AXIS, z = o.pos.z; o.pos.y = AXIS + y * Math.cos(swing) - z * Math.sin(swing); o.pos.z = y * Math.sin(swing) + z * Math.cos(swing); }
    const C = this.cam; C.position.copy(o.pos); C.up.set(0, Math.cos(swing * .6), Math.sin(swing * .6)); C.lookAt(o.tgt); C.fov = o.fov;
    if (o.sx || o.sy) C.setViewOffset(this.w, this.hh, o.sx * this.w, -o.sy * this.hh, this.w, this.hh); else C.clearViewOffset(); C.updateProjectionMatrix(); C.updateMatrixWorld();
    h.dye.sunV.value.copy(k.dir).transformDirection(C.matrixWorldInverse); h.dye.glow.value = lerp(.55, .25, night) * Math.min(1.2, k.si * .4); h.dye.k.value = this.colour;
    this.night = night; this.dusk = dusk;
  }
  /* pendulum: gravity, damping, a breath of wind, and whatever the visitor does */
  step(dt) {
    dt = Math.min(dt, .05); this.t += dt;
    const g = 9.81 / .62; for (let i = 0; i < 2; i++) { const d = dt / 2; this.vel += (-g * Math.sin(this.th) - this.vel * .42 + 1.1 * Math.sin(this.t * 3.6) * (.5 + .5 * Math.sin(this.t * .23))) * d; this.th = clamp(this.th + this.vel * d, -.85, .85); }
    if (Math.abs(this.th) >= .85) this.vel *= -.3;
    const c = this.colourTo - this.colour; this.colour += Math.sign(c) * Math.min(Math.abs(c), dt / 1.15);
    this.sky.u.time.value = this.sea.u.time.value = this.field.u.time.value = this.h.dye.time.value = this.t;
    this.h.dye.flut.value = clamp(Math.abs(this.vel) * .35, .12, 1); this.field.u.gust.value += (clamp(Math.abs(this.vel) * .3) - this.field.u.gust.value) * dt * 2;
  }
  /* compile every place's shaders and reflections up front (tiny frames, behind the poster), so scrolling never stalls */
  warm() { const { w, hh, dpr } = this; this.r.setPixelRatio(1); this.size(64, 64); for (const p of [0, .2, .5, .74, .83, .97]) { this.p = p; this.draw(); } this.r.setPixelRatio(dpr); this.size(w, hh); }
  draw() { this.layout(); this.r.render(this.s, this.cam); }
  /* where a point of the hammock or the bag is on screen (px), for the measuring lines */
  at(x, y, z, bag) { const v = V(x, y, z); if (bag) v.applyMatrix4(this.bag.g.matrixWorld); v.project(this.cam); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.hh]; }
  dispose() { this.r.dispose(); }
}
const FIELD = new THREE.Color('#6d8a3e'), WHITE = new THREE.Color('#fff'), BLACK = new THREE.Color('#000');
export { stripes };

function labelTex(logo) {
  const c = document.createElement('canvas'); c.width = 400; c.height = 176; const g = c.getContext('2d');
  g.fillStyle = '#f4efe4'; g.fillRect(0, 0, 400, 176); g.strokeStyle = '#8b8577'; g.setLineDash([9, 7]); g.lineWidth = 3; g.strokeRect(12, 12, 376, 152);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (logo) { const d = () => { const w = 210, h = w * logo.naturalHeight / logo.naturalWidth; g.drawImage(logo, 200 - w / 2, 88 - h / 2, w, h); t.needsUpdate = true; }; logo.complete ? d() : logo.addEventListener('load', d); }
  return t;
}
