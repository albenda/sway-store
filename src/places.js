// The three places the hammock visits: a green field, the sand, and a deck by the sea with string lights.
import * as THREE from 'three';
const rng = seed => () => ((seed = Math.imul(seed ^ seed >>> 15, 2246822519) + 0x6D2B79F5 | 0), ((seed ^ seed >>> 14) >>> 0) / 4294967296);
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return c; };
const tex = (c, rx, ry, srgb = true) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

function soilTex(base, vary, dots) {
  const r = rng(5);
  return canvas(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    const put = (x, y, rad, col, a) => { for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const G = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad); G.addColorStop(0, col); G.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = G; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2); } };
    for (let i = 0; i < 90; i++) put(r() * w, r() * h, 24 + r() * 60, vary[i % vary.length], .35);
    for (let i = 0; i < dots; i++) { const x = r() * w, y = r() * h; g.globalAlpha = .12 + r() * .3; g.fillStyle = vary[(r() * vary.length) | 0]; g.fillRect(x, y, 1 + r() * 2, 1 + r() * 2); }
    g.globalAlpha = 1;
  });
}

/* ---------- field ---------- */
export function makeField({ phone }) {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1, map: tex(soilTex('#5f7430', ['#47651f', '#8a7b48', '#3c5a1a', '#6f8436', '#9a8858'], 9000), 60, 60) }));
  ground.receiveShadow = true; g.add(ground);
  const N = phone ? 17000 : 40000, r = rng(11);
  // one blade: 4 segments, tapered and bent
  const seg = 4, pos = [], ix = [], uv = [];
  for (let i = 0; i <= seg; i++) { const t = i / seg, w = .5 * (1 - Math.pow(t, 1.7)) + .02; pos.push(-w, t, 0, w, t, 0); uv.push(0, t, 1, t); if (i) { const a = i * 2 - 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
  const A = new Float32Array(N * 4), B = new Float32Array(N * 4);
  for (let i = 0; i < N; i++) {
    // sown in clumps, like the field in the photo; denser near the camera side
    const q = r(), rad = 11 * Math.pow(r(), .62), th = r() * Math.PI * 2;
    let x = Math.cos(th) * rad, z = Math.sin(th) * rad + 1.2;
    const cx = Math.round(x / .16) * .16, cz = Math.round(z / .16) * .16; x = cx + (x - cx) * .62 + (r() - .5) * .05; z = cz + (z - cz) * .62 + (r() - .5) * .05;
    const under = Math.abs(x) < 1.3 && Math.abs(z) < .55;
    A.set([x, z, r() * Math.PI * 2, (.12 + .18 * r() + (q > .93 ? .09 : 0)) * (under ? .55 : 1)], i * 4);
    B.set([r(), r(), .15 + r() * .75, .0045 + r() * .0045], i * 4);
  }
  geo.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); geo.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); geo.instanceCount = N;
  const u = { time: { value: 0 }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, amb: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, warm: { value: 0 }, gust: { value: 0 } };
  const blades = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 iA,iB;uniform float time,gust;varying float vT;varying vec3 vN,vW;varying float vR;
    void main(){float t=uv.y;float c=cos(iA.z),s=sin(iA.z);float w=iB.w*(1.+smoothstep(3.,10.,length(iA.xy))*1.6);
      vec3 p=vec3(position.x*w*2.,t*iA.w,0.);
      float lean=iB.z*.55*t*t*iA.w;float wind=(sin(time*1.4+iA.x*1.1+iA.y*.6)+.5*sin(time*3.3+iA.x*2.7+iB.x*6.))*(.025+gust*.05)*t*t;
      vec3 q=vec3(p.x*c+lean*s,p.y-lean*iB.z*.35,-p.x*s+lean*c);q.x+=wind;q.z+=wind*.5;q.x+=iA.x;q.z+=iA.y;
      vT=t;vR=iB.x;vN=normalize(vec3(s,.55+t*.3,c));vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    fragmentShader: `uniform vec3 sunDir,sunCol,amb,hor;uniform float warm;varying float vT,vR;varying vec3 vN,vW;
    void main(){vec3 N=normalize(vN)*(gl_FrontFacing?1.:-1.);vec3 V=normalize(cameraPosition-vW);
      vec3 lo=mix(vec3(.045,.10,.012),vec3(.10,.12,.02),vR),hi=mix(vec3(.17,.36,.035),vec3(.34,.46,.07),vR*vR);
      hi=mix(hi,vec3(.46,.40,.10),warm*.45);vec3 b=mix(lo,hi,pow(vT,.8));
      float d=.35+.65*abs(dot(N,sunDir));float tr=pow(max(dot(-V,sunDir)*.5+.5,0.),3.)*vT;   // light through the blade
      vec3 c=b*(amb*(.45+.55*vT)+sunCol*(d*(.3+.7*vT)*.62+tr*.55));
      float f=smoothstep(7.,34.,length(cameraPosition-vW));c=mix(c,vec3(.20,.30,.10)*(sunCol*.25+amb*.4),f*.55);
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  blades.frustumCulled = false; g.add(blades);
  return { g, u, ground };
}

/* ---------- sand ---------- */
export function makeSand() {
  const g = new THREE.Group();
  const bump = canvas(512, 512, (x, w, h) => {
    const d = x.createImageData(w, h), r = rng(3), S = (a, b) => Math.sin(a) * Math.cos(b), T = Math.PI * 2 / w;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const warp = 14 * S(i * T * 2, j * T * 3) + 9 * S(i * T * 5 + 1, j * T * 4) + 5 * S(j * T * 9, i * T * 7);
      let v = 128 + 46 * Math.sin((j + warp) * T * 17) * (.55 + .45 * S(i * T * 3 + 2, j * T * 2)) + 22 * S(i * T * 6 + 1, j * T * 5 + 2) + (r() - .5) * 52;
      const k = (j * w + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = v; d.data[k + 3] = 255;
    } x.putImageData(d, 0, 0);
  });
  const col = soilTex('#e3c594', ['#d9b67e', '#efd9ae', '#cfa972', '#f3e2bf'], 16000);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: .97, map: tex(col, 34, 7), bumpMap: tex(bump, 40, 8, false), bumpScale: 4.5 }));
  m.position.set(0, -.002, 6.6); m.receiveShadow = true; g.add(m);
  // wet strip by the water
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(120, 2.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a98656', roughness: .32, transparent: true, alphaMap: tex(canvas(4, 64, (x) => { const G = x.createLinearGradient(0, 0, 0, 64); G.addColorStop(0, '#fff'); G.addColorStop(.45, '#aaa'); G.addColorStop(1, '#000'); x.fillStyle = G; x.fillRect(0, 0, 4, 64); }), 1, 1, false) }));
  wet.position.set(0, .004, -4.1); g.add(wet);
  return { g };
}

/* ---------- deck: boards slide in one after the other ---------- */
export function makeDeck() {
  const g = new THREE.Group(), r = rng(21), W = 7.6, D = 4.0, n = 27, bw = D / n;
  const wood = canvas(1024, 256, (x, w, h) => {
    x.fillStyle = '#b99468'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { const y = r() * h, a = 2 + r() * 7, p = r() * 6; x.globalAlpha = .05 + r() * .18; x.strokeStyle = r() > .5 ? '#6b4323' : '#dcbd94'; x.lineWidth = .6 + r() * 2; x.beginPath(); for (let k = 0; k <= w; k += 24) x.lineTo(k, y + Math.sin(k * .006 + p) * a); x.stroke(); }
    x.globalAlpha = 1;
  });
  const boards = [];
  for (let i = 0; i < n; i++) {
    const geo = new THREE.BoxGeometry(W, .032, bw - .014), uv = geo.attributes.uv, oy = r(), ox = r();
    for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 2.2 + ox, uv.getY(k) * .16 + oy);
    const t = tex(wood, 1, 1), c = new THREE.Color().setHSL(.085 + r() * .02, .16 + r() * .1, .5 + r() * .34);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, color: c, roughness: .62 }));
    m.castShadow = m.receiveShadow = true; m.position.set(0, .018, -D / 2 + bw * (i + .5) + .1); g.add(m); boards.push(m);
  }
  const wire = new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: .5, metalness: .4 });
  const extras = new THREE.Group(); g.add(extras);
  const posts = [[-4.7, -1.75], [4.7, -1.75]];
  for (const [x, z] of posts) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, 2.5, 12), wire); p.position.set(x, 1.27, z); p.castShadow = true; extras.add(p); }
  // string lights: behind, and running forward over the camera's shoulders
  const bulbs = [], lines = [[posts[0], posts[1], 2.48, 2.48, .78, 21], [posts[0], [-4.9, 3.4], 2.48, 3.1, .5, 12], [posts[1], [4.9, 3.4], 2.48, 3.1, .5, 12]];
  for (const [a, b, ya, yb, sag, k] of lines) {
    const P = t => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t - sag * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t);
    extras.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => P(i / 16))), 48, .0045, 5), wire));
    for (let i = 1; i < k; i++) bulbs.push(P(i / k));
  }
  const bm = new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), bi = new THREE.InstancedMesh(new THREE.SphereGeometry(.026, 12, 10), bm, bulbs.length), si = new THREE.InstancedMesh(new THREE.CylinderGeometry(.011, .013, .034, 8), wire, bulbs.length), M = new THREE.Matrix4();
  bulbs.forEach((p, i) => { bi.setMatrixAt(i, M.makeTranslation(p.x, p.y - .048, p.z)); si.setMatrixAt(i, M.makeTranslation(p.x, p.y - .015, p.z)); });
  extras.add(bi, si);
  // soft halo round every bulb
  const halo = new THREE.Points(new THREE.BufferGeometry().setFromPoints(bulbs.map(p => p.clone().add(new THREE.Vector3(0, -.048, 0)))), new THREE.PointsMaterial({ size: .5, map: tex(canvas(64, 64, x => { const G = x.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, 'rgba(255,214,150,.75)'); G.addColorStop(.25, 'rgba(255,180,100,.22)'); G.addColorStop(1, 'rgba(255,160,80,0)'); x.fillStyle = G; x.fillRect(0, 0, 64, 64); }), 1, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  extras.add(halo);
  // two pots with a spiky plant
  const pots = [];
  const clay = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: .9 }), leaf = new THREE.MeshStandardMaterial({ color: '#4d7a3c', roughness: .7, side: THREE.DoubleSide });
  for (const [x, z, k] of [[-2.2, -1.35, 1], [2.2, -1.35, .9]]) {
    const p = new THREE.Group(); p.position.set(x, .034, z); p.scale.setScalar(k);
    const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.15, 0], [.2, .1], [.215, .3], [.2, .36], [.18, .36], [.17, .32], [0, .32]].map(a => new THREE.Vector2(...a)), 32), clay); pot.castShadow = pot.receiveShadow = true; p.add(pot);
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4, up = .35 + r() * .5, L = .5 + r() * .45, v = [], ix = [];
      for (let j = 0; j <= 8; j++) { const t = j / 8, w = .022 * Math.sin(Math.PI * Math.min(1, t * .86 + .14)) + .002, out = L * t * Math.cos(up) * (1 + t * .25), y = L * Math.sin(up) * t * 1.5 - .42 * L * t * t * (1.2 - up); v.push(out, y, -w, out, y, w); if (j) { const b = j * 2 - 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); q.setIndex(ix); q.computeVertexNormals(); const m = new THREE.Mesh(q, leaf); m.rotation.y = a; m.position.y = .31; m.castShadow = true; p.add(m);
    }
    extras.add(p); pots.push(p);
  }
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const warm = new THREE.Color('#ffd9a0'), off = new THREE.Color('#d8d4c8'), C = new THREE.Color();
  return { g, pots, set(k, lit, more) {   // k 0..1 boards and extras arrive; lit 0..1 the lights come on
    g.visible = k > .001;
    boards.forEach((m, i) => { const q = ease((k * 1.7 - i / n) / .55), s = i % 2 ? 1 : -1; m.position.x = s * (1 - q) * 11; m.position.y = .018 + (1 - q) * .5 * Math.sin(q * Math.PI); m.visible = q > .001; });
    const e = ease(more); extras.visible = e > .001; extras.position.y = (1 - e) * -2.7;
    bm.color.copy(C.copy(off).lerp(warm, lit).multiplyScalar(.7 + lit * .5)); halo.material.opacity = lit; halo.visible = lit > .02;
  } };
}
