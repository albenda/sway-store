// The Sway hammock, built from measurements and Alon's own photos (metres). No model file to download.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rng = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0), ((seed ^ seed >>> 14) >>> 0) / 4294967296);
export const AXIS = 1.09;             // the line the hammock swings about (through the two forks)

/* ---------- cloth: stripes measured from the photos ---------- */
const YARN = {
  blue: ['#e9edf5', '#8ea6d3', '#27377c', '#5b74b8', '#e9edf5', '#1c9fbe', '#27377c', '#b9c7e3', '#4359a6', '#e9edf5', '#1b2a66', '#7f9bd0', '#1c9fbe', '#d5deef'],
  brown: ['#f3ece0', '#bd8246', '#2d2926', '#8d857c', '#f3ece0', '#cf9a5c', '#2d2926', '#b9ab99', '#a86f38', '#f3ece0', '#26211f', '#c08a4e', '#6f665e', '#efe4d3'],
};
export function stripes(colour, w = 512, h = 1024) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), r = rng(colour === 'blue' ? 7 : 7), y0 = YARN[colour];
  let y = 0, i = 0;
  while (y < h) {                       // stripes run along the hammock: one row of the texture = one yarn
    const t = 10 + r() * r() * 74;
    g.fillStyle = y0[i++ % y0.length]; g.fillRect(0, y, w, t + 1);
    if (r() > .55) { g.fillStyle = y0[(i + 3) % y0.length]; g.fillRect(0, y + t * .5, w, 2 + r() * 4); }
    y += t;
  }
  const d = g.getImageData(0, 0, w, h), a = d.data;
  for (let yy = 0; yy < h; yy++) { const row = (r() - .5) * 13; for (let x = 0; x < w; x++) { const k = (yy * w + x) * 4, n = row + (r() - .5) * 16 + ((x + yy) % 3 === 0 ? -7 : 2); a[k] += n; a[k + 1] += n; a[k + 2] += n; } }
  g.putImageData(d, 0, 0);
  return c;
}
function clothTex(colour) {
  const t = new THREE.CanvasTexture(stripes(colour)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function weaveTex() {
  const n = 64, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
  for (let y = 0; y < n; y += 4) for (let x = 0; x < n; x += 4) { const up = ((x + y) / 4) % 2; g.fillStyle = up ? '#d8d8d8' : '#6a6a6a'; g.fillRect(x, y, 4, 4); g.fillStyle = up ? '#fff' : '#8a8a8a'; g.fillRect(x + (up ? 0 : 1), y + (up ? 1 : 0), up ? 4 : 2, up ? 2 : 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(150, 84); t.anisotropy = 4; return t;
}

/* s along the hammock (-1..1), v across the cloth (-1..1) */
const HALF = 1.1;
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
function clothPoint(s, v, load, out) {
  const e = Math.abs(s), mid = 1 - Math.pow(e, 2.3);                     // 1 in the middle, 0 at the gathered ends
  const a = .085 + (load ? .43 : .235) * Math.pow(mid, .8);
  const d = .055 + (load ? .36 : .225) * Math.pow(mid, .85);
  const fm = 1.28, f = v * fm, end = 1 - mid;
  const edge = 1.02 - (load ? .17 : .20) * (1 - e * e);
  let z = a * Math.sin(f) / Math.sin(fm), y = edge - d * (Math.cos(f) - Math.cos(fm)) / (1 - Math.cos(fm));
  // folds: deep pleats where the cloth is gathered, long soft ones in the middle
  const sharp = x => { const q = Math.sin(x); return Math.sign(q) * Math.pow(Math.abs(q), .75); };
  const A = (.026 * end * end + .006) * (1 - .3 * Math.abs(v)), B = (load ? .006 : .0165) * Math.pow(mid, .6);
  const n = A * (sharp(v * 26 + 1.3) + .5 * Math.sin(v * 43 + s * 2.)) + B * (Math.sin(v * 9.5 + s * 1.7 + .6) + .7 * Math.sin(v * 17 - s * 2.6 + 2.) + .3 * Math.sin(v * 31 + s * 5.));
  const ny = Math.cos(f), nz = -Math.sin(f);
  y += n * ny; z += n * nz;
  // the free edges roll in a little and are never straight
  const lip = Math.max(0, Math.abs(v) - .86) / .14; y += lip * (.012 * Math.sin(s * 9 + v * 3) - .012) * mid;
  return out.set(s * HALF, y - AXIS, z);
}
function rollPoint(s, v, out) {
  const t = (v + 1) / 2, a = t * Math.PI * 7, r = .022 + .058 * t + .004 * Math.sin(s * 14 + a);
  return out.set(s * .46 + .02 * Math.sin(a), Math.sin(a) * r * .9, Math.cos(a) * r);
}
function clothGeometry(nu, nv) {
  const g = new THREE.PlaneGeometry(1, 1, nu, nv), p = g.attributes.position, uv = g.attributes.uv, P = V(0, 0, 0);
  const base = i => [uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1];
  const fill = fn => { const g2 = g.clone(), q = g2.attributes.position; for (let i = 0; i < q.count; i++) { const [s, v] = base(i); fn(s, v, P); q.setXYZ(i, P.x, P.y, P.z); } g2.computeVertexNormals(); return g2; };
  const rest = fill((s, v, o) => clothPoint(s, v, false, o)), load = fill((s, v, o) => clothPoint(s, v, true, o)), roll = fill(rollPoint);
  p.copy(rest.attributes.position); g.attributes.normal.copy(rest.attributes.normal);
  g.morphAttributes.position = [load.attributes.position, roll.attributes.position];
  g.morphAttributes.normal = [load.attributes.normal, roll.attributes.normal];
  g.computeBoundingSphere(); g.boundingSphere.radius = 2;
  return g;
}

function tube(points, r, seg = 24, rad = 10, tension = .5) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, false, 'catmullrom', tension), seg, r, rad, false); }

export function makeHammock({ phone }) {
  const root = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#17181b', roughness: .38, metalness: .35 });
  const cap = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: .85 });
  const zinc = new THREE.MeshStandardMaterial({ color: '#c9cdd2', roughness: .28, metalness: .95 });
  const rope = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: .95 });
  { // twisted cotton
    const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 32); g.strokeStyle = '#8f856f'; g.lineWidth = 5;
    for (let i = -32; i < 64; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 32, 32); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 1); t.colorSpace = THREE.SRGBColorSpace; rope.map = t; rope.bumpMap = t; rope.bumpScale = .8;
  }
  const parts = [];
  const X = V(1, 0, 0);
  // a part is a group whose own X axis is its length; it knows where it lives when built and when packed
  function part(mesh, pos, dir, packed, order, packRot = 0) {
    const g = new THREE.Group(); mesh.forEach(m => { m.castShadow = true; m.receiveShadow = true; g.add(m); });
    const q = new THREE.Quaternion().setFromUnitVectors(X, dir.clone().normalize());
    parts.push({ g, pos, q, packed, pq: new THREE.Quaternion().setFromAxisAngle(X, packRot), order }); root.add(g); return g;
  }
  const bar = (len, r = .0215) => new THREE.CylinderGeometry(r, r, len, 20, 1).rotateZ(Math.PI / 2);
  const y0 = .055;
  for (const s of [-1, 1]) {
    // base beam, half each
    const collar = new THREE.Mesh(bar(.12, .0245), steel); collar.position.x = -s * .33;
    part([new THREE.Mesh(bar(.74), steel), collar], V(s * .37, y0, 0), X, V(s * .17, -.07, s * .03), 0);
    // cross foot with rubber ends; two silver bolts
    const f = [new THREE.Mesh(bar(1.1), steel)];
    for (const e of [-1, 1]) { const c = new THREE.Mesh(bar(.06, .027), cap); c.position.x = e * .55; f.push(c); }
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .022, 6), zinc); b.position.set(0, .03, 0); f.push(b);
    const k = new THREE.Mesh(new THREE.CylinderGeometry(.024, .03, .03, 14), cap); k.position.set(0, -.034, 0); f.push(k);
    part(f, V(s * .755, y0 - .008, 0), V(0, 0, 1), V(0, -.02, s * .034), 1);
    const A = V(s * .755, y0 + .015, 0), T = V(s * 1.44, 1.055, 0), M = A.clone().lerp(T, .5), D = T.clone().sub(A), L = D.length();
    // lower arm
    const j = new THREE.Mesh(bar(.13, .0248), steel); j.position.x = L / 4 - .02;
    const wing = wingBolt(zinc); wing.position.set(L / 4 - .05, .03, 0);
    part([new THREE.Mesh(bar(L / 2), steel), j, wing], A.clone().lerp(M, .5), D, V(-s * .12, .03, s * .045), 2, .6);
    // upper arm: height holes, and the fork
    const u = [new THREE.Mesh(bar(L / 2), steel)];
    for (let i = 0; i < 5; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(.0065, .0065, .046, 10).rotateX(Math.PI / 2), zinc); h.position.x = -L / 4 + .12 + i * .085; u.push(h); }
    for (const e of [-1, 1]) {
      const h = [V(L / 4 - .02, 0, 0), V(L / 4 + .025, 0, e * .035), V(L / 4 + .075, .0, e * .105), V(L / 4 + .15, .0, e * .165)];
      u.push(new THREE.Mesh(tube(h, .021, 20, 14), steel));
      const c = new THREE.Mesh(new THREE.SphereGeometry(.0255, 14, 10), cap); c.scale.set(1, .95, .95); c.position.copy(h[3]); u.push(c);
    }
    part(u, M.clone().lerp(T, .5), D, V(s * .10, .025, -s * .03), 3, 1.2);
  }

  /* cloth + rope fans swing together about AXIS */
  const swing = new THREE.Group(); swing.position.y = AXIS; root.add(swing);
  const dye = { a: { value: clothTex('blue') }, b: { value: clothTex('brown') }, k: { value: 0 }, sunV: { value: V(0, 1, 0) }, glow: { value: .5 }, flut: { value: 0 }, time: { value: 0 } };
  const clothMat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .93, map: dye.a.value, bumpMap: weaveTex(), bumpScale: .55 });
  clothMat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { dyeA: dye.a, dyeB: dye.b, dyeK: dye.k, sunV: dye.sunV, glowK: dye.glow, flut: dye.flut, time: dye.time });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float flut,time;')
      .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
        { float ff=flut*(1.-pow(abs(uv.x*2.-1.),2.)); transformed.y+=ff*sin(uv.x*17.+uv.y*8.-time*3.1)*.014; transformed.z+=ff*sin(uv.x*9.-uv.y*13.+time*2.3)*.018; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D dyeA,dyeB;uniform float dyeK,glowK;uniform vec3 sunV;')
      .replace('#include <map_fragment>', `{ // the new colour bleeds along the yarns from the middle outwards
        vec4 A=texture2D(dyeA,vMapUv),B=texture2D(dyeB,vMapUv);float x=abs(vMapUv.x*2.-1.);
        float y=fract(sin(floor(vMapUv.y*170.)*91.7)*4375.5);
        float k=smoothstep(0.,.12,dyeK*1.55-x-y*.34);diffuseColor.rgb*=mix(A.rgb,B.rgb,k); }`)
      .replace('#include <opaque_fragment>', `{ float th=max(dot(-normal,sunV),0.);outgoingLight+=diffuseColor.rgb*th*glowK; }
        #include <opaque_fragment>`);
  };
  const cloth = new THREE.Mesh(clothGeometry(phone ? 120 : 180, phone ? 96 : 140), clothMat);
  cloth.castShadow = cloth.receiveShadow = true; cloth.morphTargetInfluences = [0, 0]; cloth.frustumCulled = false; swing.add(cloth);

  const fans = [], P = V(0, 0, 0), N = 13;
  for (const s of [-1, 1]) {
    const gs = [];
    for (let i = 0; i < N; i++) {
      const v = -1 + 2 * (i + .5) / N; clothPoint(s * .995, v, false, P);
      const start = P.clone(), endP = V(s * 1.465, .012 + .02 * Math.sin(i * 2.4), .03 * v);
      gs.push(tube([start, start.clone().lerp(endP, .5).add(V(0, -.008 - .01 * Math.abs(v), v * .012)), endP], .0056, 10, 6));
      // each cord is tied over the hem
      const k = new THREE.SphereGeometry(.0095, 7, 5); k.translate(start.x - s * .006, start.y, start.z); gs.push(k);
    }
    const m = new THREE.Mesh(mergeGeometries(gs), rope); m.castShadow = true;
    const g = new THREE.Group(); g.position.set(s * HALF, 0, 0); m.position.x = -s * HALF; g.add(m); swing.add(g); fans.push({ g, s });
  }
  /* the wrapped tail that drops from the fork to the hook, with the hook itself */
  const tails = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group(), gs = [];
    for (let i = 0; i < 6; i++) { const z = (i - 2.5) * .008; gs.push(tube([V(s * 1.45, 1.10, z), V(s * 1.478, 1.075, z), V(s * 1.468, .98, z * 1.2), V(s * 1.425, .84, z * .8), V(s * 1.375, .735, z * .4)], .0062, 18, 6)); }
    gs.push(tube([V(s * 1.408, .79, 0), V(s * 1.375, .735, 0)], .018, 6, 10));          // whipping
    const m = new THREE.Mesh(mergeGeometries(gs), rope); m.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.026, .006, 8, 22), rope); ring.position.set(s * 1.358, .708, 0);
    const hook = new THREE.Mesh(tube([V(s * 1.222, .742, 0), V(s * 1.30, .69, 0), V(s * 1.352, .672, 0), V(s * 1.374, .695, 0), V(s * 1.366, .722, 0)], .0062, 24, 10), zinc);
    const w = wingBolt(zinc); w.position.set(s * 1.205, .752, 0); w.rotation.z = s * .6;
    for (const x of [ring, hook, w]) x.castShadow = true;
    g.add(m, ring, hook, w); root.add(g); tails.push({ g, s });
  }
  return { root, parts, swing, cloth, fans, tails, dye, clothMat, steel };
}

function wingBolt(mat) {
  const g = [new THREE.CylinderGeometry(.007, .007, .03, 10)];
  for (const e of [-1, 1]) { const w = new THREE.SphereGeometry(.014, 10, 8); w.scale(1, .8, .32); w.translate(e * .016, .017, 0); g.push(w); }
  const m = new THREE.Mesh(mergeGeometries(g.map(x => x.toNonIndexed())), mat); return m;
}

/* ---------- the carry bag: 112 x 25 x 17 cm, black, shoulder strap ---------- */
export function makeBag(label) {
  const g = new THREE.Group(), H = .125, D = .085, L = 1.12, hinge = .062;
  const mat = new THREE.MeshStandardMaterial({ color: '#1b1c20', roughness: .82, side: THREE.DoubleSide });
  { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#888'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 64; i += 4) for (let j = 0; j < 64; j += 4) { x.fillStyle = ((i + j) / 4) % 2 ? '#b5b5b5' : '#5a5a5a'; x.fillRect(i, j, 3, 3); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 10); mat.bumpMap = t; mat.bumpScale = .5; }
  const trim = new THREE.MeshStandardMaterial({ color: '#0d0d10', roughness: .6, side: THREE.DoubleSide }), zip = new THREE.MeshStandardMaterial({ color: '#c9cdd2', roughness: .3, metalness: .9 });
  const pt = a => { const n = 3.4, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * D, Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * H]; };
  const sheet = (a0, a1, oz = 0, oy = 0) => {
    const nu = 48, nv = 22, geo = new THREE.PlaneGeometry(1, 1, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const s = uv.getX(i) * 2 - 1, a = a0 + (a1 - a0) * uv.getY(i), [z, y] = pt(a), e = 1 - .16 * Math.pow(Math.abs(s), 9);
      const w = 1 + .022 * Math.sin(s * 7 + a * 3) + .014 * Math.sin(s * 17 - a * 5) + .035 * (1 - s * s);
      p.setXYZ(i, s * L / 2, y * e * w - oy, z * e * w - oz);
    }
    geo.computeVertexNormals(); return geo;
  };
  const ah = Math.asin(Math.pow(hinge / H, 3.4 / 2));
  const body = new THREE.Mesh(sheet(-Math.PI - ah, ah), mat); g.add(body);
  for (const s of [-1, 1]) {
    const N = 40, v = [0, 0, 0], ix = []; for (let i = 0; i < N; i++) { const [z, y] = pt(i / N * Math.PI * 2); v.push(0, y * .85, z * .85); ix.push(0, i + 1, (i + 1) % N + 1); }
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((N + 1) * 2).fill(0), 2)); e.setIndex(ix); e.computeVertexNormals();
    const m = new THREE.Mesh(e, mat); m.position.x = s * L / 2; g.add(m);
  }
  const lids = [1, -1].map(s => {
    const h = new THREE.Group(); h.position.set(0, hinge, s * D);
    const geo = s > 0 ? sheet(ah, Math.PI / 2, D, hinge) : sheet(Math.PI / 2, Math.PI - ah, -D, hinge);
    h.add(new THREE.Mesh(geo, mat)); g.add(h); return { h, s };
  });
  const zipper = new THREE.Mesh(new THREE.BoxGeometry(L * .93, .004, .012), zip); zipper.position.y = H * 1.022; g.add(zipper);
  // two webbing bands, handle, shoulder strap
  for (const x of [-.27, .27]) { const c = []; for (let i = 0; i <= 26; i++) { const [z, y] = pt(ah * .9 - (Math.PI + ah * 1.8) * i / 26); c.push(V(x, y * 1.055, z * 1.055)); } const m = new THREE.Mesh(ribbon(c, .042, X1), trim); g.add(m); }
  const strap = new THREE.Mesh(ribbon(new THREE.CatmullRomCurve3([V(-.53, .06, .07), V(-.36, .0, .135), V(0, -.075, .17), V(.36, -.01, .135), V(.53, .06, .07)]).getPoints(40), .042, V(0, 1, .25).normalize()), trim); g.add(strap);
  const handle = new THREE.Mesh(tube([V(-.13, .06, .088), V(-.11, .13, .115), V(0, .165, .12), V(.11, .13, .115), V(.13, .06, .088)], .011, 26, 8), trim); g.add(handle);
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(.2, .088), new THREE.MeshStandardMaterial({ map: label, roughness: .9 })); lab.position.set(0, .02, .0925); g.add(lab);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { g, lids, zipper, H };
}
const X1 = V(1, 0, 0);
function ribbon(pts, w, side) {
  const v = [], ix = []; pts.forEach((p, i) => { v.push(p.x - side.x * w / 2, p.y - side.y * w / 2, p.z - side.z * w / 2, p.x + side.x * w / 2, p.y + side.y * w / 2, p.z + side.z * w / 2); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(() => [0, 0, 0, 0]), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
