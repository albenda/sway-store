(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const phone = matchMedia('(hover: none) and (pointer: coarse), (max-width: 860px)').matches;
  const state = window.SWAY_STATE = { colour: 'blue' };

  I18N.init();
  $$('[data-lang-toggle]').forEach(b => b.addEventListener('click', () => I18N.set(I18N.lang === 'he' ? 'en' : 'he')));

  /* ---------- colour: one choice for the whole page (fabric, sky, palette, photos) ---------- */
  const root = document.documentElement;
  const field = $('[data-field]'), buy = $('[data-variant-buy]'), clothPlan = $('[data-fit-cloth]');
  let scene = null;
  function setColour(c) {
    state.colour = c;
    root.dataset.colour = c;
    field.src = `assets/img/real-field-${c}.webp`;
    field.alt = I18N.t(`ph.field.${c}`);
    $$('[data-real]').forEach(e => { const n = e.dataset.real; e.src = `assets/img/real-${n}${c === 'brown' ? '-brown' : n === 'hook' ? '-blue' : ''}.webp`; e.alt = I18N.t(`ph.${n}${c === 'brown' ? '.brown' : ''}`); });
    $$('[data-end-pic] source, [data-end-pic] img').forEach(e => { const k = e.srcset ? 'srcset' : 'src'; e.setAttribute(k, e.getAttribute(k).replace(/end-(blue|brown)/, 'end-' + c)); });
    clothPlan.setAttribute('href', `assets/img/cloth-${c}.webp`);
    $$('input[name="story-colour"]').forEach(i => { i.checked = i.value === c; });
    $$('[data-set-colour]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setColour === c)));
    buy.setAttribute('aria-label', I18N.t('col.buy', { c: I18N.t('col.' + c) }));
    buy.dataset.colour = c;
    scene?.setColour(c);
    document.dispatchEvent(new CustomEvent('colourchange', { detail: c }));
  }
  $$('input[name="story-colour"]').forEach(i => i.addEventListener('change', () => { setColour(i.value); scene?.push(.9); }));
  $$('[data-set-colour]').forEach(b => b.addEventListener('click', () => { setColour(b.dataset.setColour); window.SwayTrack?.push('colour', state.colour); }));
  document.addEventListener('langchange', () => setColour(state.colour));
  setColour(new URLSearchParams(location.search).get('colour') === 'brown' ? 'brown' : 'blue');   // ?colour= (Google Shopping links)

  /* ---------- hanging headlines: every letter hangs on one rope and moves with the hammock ---------- */
  // screen readers get the whole line (aria-label); the single letters are hidden from them
  const hung = [];
  function hang() {
    hung.length = 0;
    $$('[data-hang] .line').forEach(line => {
      const text = [...line.childNodes].map(n => (n.nodeName === 'BR' ? '\n' : n.textContent)).join('').split('\n').map(x => x.trim()).filter(Boolean);
      line.textContent = '';
      const label = document.createElement('span'); label.className = 'sr'; label.textContent = text.join(' '); line.append(label);
      text.forEach(row => {
        const box = document.createElement('span'); box.setAttribute('aria-hidden', 'true'); box.style.display = 'block';
        const words = row.split(' ');
        words.forEach((w, n) => {
          const word = document.createElement('span'); word.style.cssText = 'display:inline-block;white-space:nowrap';
          for (const ch of w) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; word.append(s); }
          box.append(word); if (n < words.length - 1) box.append(' ');
        });
        line.append(box);
        hung.push({ box, chars: $$('.ch', box) });
      });
    });
    measureHang();
  }
  function measureHang() {
    hung.forEach(h => {
      h.chars.forEach(c => { c.style.transform = ''; });
      const r = h.box.getBoundingClientRect(), all = h.chars.map(c => c.getBoundingClientRect());
      const a = Math.min(...all.map(c => c.left)), b = Math.max(...all.map(c => c.right)), size = parseFloat(getComputedStyle(h.box).fontSize);
      h.u = all.map(c => ((c.left + c.right) / 2 - a) / Math.max(1, b - a) * 2 - 1);
      h.w = b - a; h.sag = Math.min(size * .34, h.w * .05);
    });
    drawHang(0);
  }
  function drawHang(th) {
    hung.forEach(h => h.chars.forEach((c, i) => {
      const u = h.u[i], sag = h.sag * (1 + th * 1.5), y = sag * (1 - u * u) - h.sag * .5, slope = Math.atan(-4 * sag * u / h.w) * 57.3;
      c.style.transform = `translate(${(th * h.sag * 1.4 * (1 - u * u)).toFixed(2)}px,${y.toFixed(2)}px) rotate(${(slope + th * 7 * (1 - Math.abs(u) * .6)).toFixed(2)}deg)`;
    }));
  }
  hang();
  document.addEventListener('langchange', hang);
  document.fonts?.ready.then(measureHang);
  let lastW = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; measureHang(); } });

  /* ---------- the living scene: scroll tells the story, the visitor can push the hammock ---------- */
  const story = $('[data-story]'), stage = $('[data-stage]'), canvas = $('[data-scene]'), top = $('[data-top]');
  const live = root.classList.contains('live');
  const caps = $$('.cap', stage).map(el => { const [a, b] = el.dataset.at.split(',').map(Number); return { el, a, b, on: null, still: a < 0 }; });
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const progress = () => clamp(-story.getBoundingClientRect().top / Math.max(1, story.offsetHeight - innerHeight));
  function drawCaps(p) {
    let tone = '';
    caps.forEach(c => {
      const k = Math.min(clamp((p - c.a) / .018), clamp((c.b - p) / .018)), on = k > .01;
      if (on) { c.el.style.opacity = k.toFixed(3); if (!c.still) c.el.style.setProperty('--dy', `${((1 - k) * (p < (c.a + c.b) / 2 ? 34 : -34)).toFixed(1)}px`); }
      if (on !== c.on) { c.on = on; c.el.style.visibility = on ? 'visible' : 'hidden'; }
      if (k > .3) tone = c.still ? 'hero' : c.el.matches('.ink') ? c.el.matches('.mid') ? 'ink-mid' : 'ink' : c.el.matches('.side') ? 'side' : c.el.matches('.choose') ? 'end' : 'light';
    });
    if (!tone && p > .772 && p < .92) tone = 'light';   // evening sky: the beach's pale shade goes, the header turns white
    if (tone && stage.dataset.tone !== tone) stage.dataset.tone = tone;
  }

  // measuring lines: true sizes, drawn on the real points of the model
  const M = { bag: $('[data-m=bag]'), open: $('[data-m=open]') }, ML = Object.fromEntries($$('[data-ml]').map(e => [e.dataset.ml, e]));
  function measureLines(p) {
    const kb = Math.min(clamp((p - .275) / .02), clamp((.332 - p) / .012)), ko = Math.min(clamp((p - .622) / .015), clamp((.668 - p) / .012));
    const line = (el, a, b, k, label, dx, dy) => {
      const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], e = q => [m[0] + (q[0] - m[0]) * k, m[1] + (q[1] - m[1]) * k], A = e(a), B = e(b), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / L * 7, (b[0] - a[0]) / L * 7];
      el.setAttribute('d', `M${A[0] - n[0]} ${A[1] - n[1]}L${A[0] + n[0]} ${A[1] + n[1]}M${A[0]} ${A[1]}L${B[0]} ${B[1]}M${B[0] - n[0]} ${B[1] - n[1]}L${B[0] + n[0]} ${B[1] + n[1]}`);
      label.style.opacity = k; label.style.transform = `translate(${m[0] + dx}px,${m[1] + dy}px) translate(-50%,-50%)`;
    };
    M.bag.style.opacity = kb; M.open.style.opacity = ko;
    // the same points in the photographs, in metres from the middle of the picture
    const P = q => scene.at(q[0], q[1], 'P'), S = q => scene.at(q[0], q[1], 'S');
    if (kb > 0) { const [a, b] = $$('path', M.bag), t = P([0.473, -0.373]), u = P([0.467, -0.638]); line(a, P([-0.726, -0.561]), P([0.372, -0.719]), kb, ML[112], 0, 26); line(b, u, t, kb, ML[25], 0, -(Math.abs(t[1] - u[1]) / 2 + 24)); } else { ML[112].style.opacity = ML[25].style.opacity = 0; }
    if (ko > 0) line($('path', M.open), S([-1.65, 0.83]), S([1.325, 0.83]), ko, ML[3], 0, 0); else ML[3].style.opacity = 0;
  }

  let p = 0, target = 0, stageOn = true, lastY = scrollY, prev = 0, running = false;
  function resize() {
    const r = stage.getBoundingClientRect();
    if (scene && r.width) scene.size(Math.round(r.width), Math.round(r.height));
  }
  function frame(now) {
    if (!stageOn || document.hidden || $('dialog[open]')) { running = false; return; }
    const dt = Math.min(.1, (now - prev) / 1000 || .016); prev = now;
    target = progress();
    p += (target - p) * (1 - Math.exp(-dt * 11)); if (Math.abs(target - p) < .00005) p = target;
    const dy = scrollY - lastY; lastY = scrollY;
    if (scene) {
      scene.push(clamp(dy * .0035, -.35, .35));   // scrolling is a small push
      scene.p = p; scene.step(dt); scene.draw(); measureLines(p);
      if (p < .09) drawHang(scene.th);
    }
    drawCaps(p);
    requestAnimationFrame(frame);
  }
  const run = () => { if (!running && live) { running = true; prev = performance.now(); lastY = scrollY; requestAnimationFrame(frame); } };
  if (live) {
    drawCaps(progress());
    new IntersectionObserver(([e]) => { stageOn = e.isIntersecting; run(); }).observe(stage);
    document.addEventListener('visibilitychange', run);
    $$('dialog').forEach(d => d.addEventListener('close', run));
    run();
    const boot = async () => {
      const m = await import('./film.js?v=71');
      const film = new m.SwayFilm(canvas, { phone: stage.clientWidth / stage.clientHeight < .9, rtl: root.dir !== 'ltr', home: { beach: 'beach', balcony: 'deck' }[document.body.dataset.lp] || 'field', v: '71' });
      film.p = progress(); film.setColour(state.colour, true); film.size(stage.clientWidth, stage.clientHeight); await film.load();
      scene = film; scene.setColour(state.colour, true); resize(); p = progress(); scene.p = p; scene.draw();
      window.SWAY_SCENE = scene;
      stage.classList.add('is-on'); run();
    };
    const fall = e => { root.classList.replace('live', 'flat'); caps.forEach(c => { c.el.style.cssText = ''; }); window.SwayTrack?.err?.('scene: ' + (e && e.message)); };
    const go = () => boot().catch(fall);
    go();   // the page no longer waits for every picture: the film starts with one still and one pose
    let w = innerWidth, h = innerHeight;
    addEventListener('resize', () => { if (innerWidth !== w || Math.abs(innerHeight - h) > 130) { w = innerWidth; h = innerHeight; resize(); } });
    document.addEventListener('langchange', () => { if (scene) { scene.rtl = root.dir !== 'ltr'; scene.dirty = true; } });
    // push it: the button, a tap on the scene, or just passing over it with the mouse
    $('[data-push]').addEventListener('click', () => { scene?.push(2.3); window.SwayTrack?.push('push', null, true); });
    let down = null;
    canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    canvas.addEventListener('pointerup', e => { if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 8) scene?.push(1.5); down = null; });
    if (!phone) stage.addEventListener('pointermove', e => scene?.push(clamp(e.movementY * .004, -.12, .12)));
  }

  /* on a phone the accessibility button sits in the header, so it never lies on the text */
  const small = matchMedia('(max-width: 700px)'), a11y = $('#a11y-btn');
  const seat = () => { if (a11y) small.matches ? $('.top-end').append(a11y) : document.body.append(a11y); };
  seat(); small.addEventListener?.('change', seat);

  /* ---------- header + buy bar ---------- */
  const bar = $('[data-buybar]'), barBtn = $('button', bar), foot = $('.foot'), end = $('.end');
  let y0 = scrollY;
  function header() {
    const past = story.getBoundingClientRect().bottom < 70, y = scrollY, d = y - y0;
    top.classList.toggle('ink', past || !live && y > innerHeight - 70 || /^ink/.test(stage.dataset.tone));
    top.classList.toggle('solid', past || !live && y > innerHeight - 70);
    if (Math.abs(d) > 6) { top.classList.toggle('up', past && d > 0); y0 = y; }
    const on = (past || !live && y > innerHeight) && end.getBoundingClientRect().top > innerHeight * .8 && foot.getBoundingClientRect().top > innerHeight && !$('dialog[open]');
    bar.classList.toggle('is-on', on); barBtn.tabIndex = on ? 0 : -1;
  }
  addEventListener('scroll', header, { passive: true });
  setInterval(header, 300); header();   // the scene changes the tone a moment after the scroll

  // the big field photo drifts a little inside its frame, and the closing headline sways as it arrives
  if (live) addEventListener('scroll', () => {
    const r = field.parentElement.getBoundingClientRect(), e = end.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) field.style.transform = `translateY(${((r.top + r.height / 2 - innerHeight / 2) / innerHeight * -2.5).toFixed(2)}%)`;
    if (e.top < innerHeight && e.bottom > 0) drawHang(Math.sin(scrollY * .008) * .22);
  }, { passive: true });

  /* ---------- order buttons ---------- */
  $$('[data-order]').forEach(b => b.addEventListener('click', () => {
    window.Order.open({ colour: b.dataset.colour || state.colour, group: b.dataset.order === 'group', coupon: b.dataset.coupon });
  }));

  /* ---------- approved customer reviews ---------- */
  fetch(`${SWAY.supabaseUrl}/rest/v1/rpc/get_reviews`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SWAY.supabaseKey }, body: '{}'
  }).then(r => (r.ok ? r.json() : [])).then(list => {
    if (!Array.isArray(list) || !list.length) return;
    const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    const photo = p => `${SWAY.supabaseUrl}/storage/v1/object/public/reviews/${p}`;
    const render = () => {
      $('[data-reviews]').innerHTML = list.map(r => `<figure class="review">
        ${r.photo ? `<img src="${photo(r.photo)}" alt="" loading="lazy">` : ''}
        <p class="review__stars" aria-label="${r.rating}/5">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</p>
        <blockquote>${esc(r.body)}</blockquote>
        <figcaption>${esc(r.name)} · ${I18N.t('col.' + r.colour)}</figcaption></figure>`).join('');
    };
    render();
    document.addEventListener('langchange', render);
    $('#reviews').hidden = false;
  }).catch(() => {});

  // campaign code: copy button
  $$('[data-copy-code]').forEach(b => b.addEventListener('click', () => {
    navigator.clipboard?.writeText(b.dataset.copyCode).catch(() => {});
    b.textContent = I18N.t('sk.copied');
    setTimeout(() => { b.textContent = I18N.t('sk.copy'); }, 1800);
  }));

  /* ---------- season line ---------- */
  const today = new Date().toISOString().slice(0, 10);
  $$('[data-season]').forEach(el => {
    const [from, to] = el.dataset.season.split(':');
    el.hidden = !(today >= from && today < to);
  });

  /* ---------- will it fit? (top view, cm) ---------- */
  const FRAME = [300, 118], NEED = [330, 150];
  const fitForm = $('[data-fit]'), fitOut = $('[data-fit-result]'), plan = $('[data-fit-plan]'), fitBox = $('#fit');
  function fit() {
    const a = +fitForm.len.value, b = +fitForm.wid.value;
    if (!(a > 0 && b > 0)) { fitOut.textContent = ''; fitBox.dataset.state = ''; return drawPlan(400, 240, false); }
    const L = Math.max(a, b), W = Math.min(a, b);   // the hammock can turn to the long side
    const shortL = Math.max(0, FRAME[0] - L), shortW = Math.max(0, FRAME[1] - W);
    let s, msg;
    if (L >= NEED[0] && W >= NEED[1]) { s = 'ok'; msg = I18N.t('fit.ok', { l: L - NEED[0], w: W - NEED[1] }); }
    else if (!shortL && !shortW) { s = 'tight'; msg = I18N.t('fit.tight'); }
    else { s = 'no'; msg = I18N.t(shortL && shortW ? 'fit.no' : shortL ? 'fit.no.len' : 'fit.no.wid', { l: shortL, w: shortW }); }
    fitBox.dataset.state = s;
    fitOut.textContent = msg;
    drawPlan(L, W, true);
  }
  function drawPlan(L, W, filled) {
    // scale the larger of (space, need) into the 400x240 drawing area
    const s = Math.min(400 / Math.max(L, NEED[0]), 240 / Math.max(W, NEED[1]));
    const put = (el, w, h) => {
      el.setAttribute('width', w * s); el.setAttribute('height', h * s);
      el.setAttribute('x', 210 - w * s / 2); el.setAttribute('y', 130 - h * s / 2);
    };
    put($('.fit-space', plan), L, W);
    put($('.fit-boards', plan), L, W);
    put($('.fit-need', plan), NEED[0], NEED[1]);
    put($('.fit-frame', plan), FRAME[0], FRAME[1]);
    plan.classList.toggle('is-empty', !filled);
  }
  fitForm.addEventListener('input', fit);
  document.addEventListener('langchange', fit);
  fit();

  /* ---------- AR: true size, fixed scale, red floor frame ---------- */
  const arDialog = $('#ar-dialog');
  const arStage = $('[data-ar-stage]');
  function loadScript(src, module) {
    return new Promise((res, rej) => {
      if ($(`script[src="${src}"]`)) return res();
      const s = document.createElement('script');
      s.src = src; if (module) s.type = 'module';
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  const arSrc = () => `assets/3d/sway-${state.colour}-ar.glb?v=3`;  // bump when the models change
  document.addEventListener('colourchange', () => { const mv = $('model-viewer', arStage); if (mv) mv.src = arSrc(); });
  $$('[data-ar-open]').forEach(b => b.addEventListener('click', () => {
    if (!arStage.firstChild) {
      loadScript('https://cdn.jsdelivr.net/npm/@google/model-viewer@3.5.0/dist/model-viewer.min.js', true);
      const mv = document.createElement('model-viewer');
      Object.entries({
        src: arSrc(), alt: 'Sway',
        ar: '', 'ar-modes': 'webxr scene-viewer quick-look', 'ar-scale': 'fixed',
        'camera-controls': '', 'auto-rotate': '', 'shadow-intensity': '1', 'touch-action': 'pan-y'
      }).forEach(([k, v]) => mv.setAttribute(k, v));
      const place = document.createElement('button');
      place.slot = 'ar-button'; place.className = 'btn ar-place'; place.type = 'button';
      place.dataset.i18n = 'ar.place'; place.textContent = I18N.t('ar.place');
      mv.appendChild(place);
      arStage.appendChild(mv);
    }
    arDialog.showModal();
  }));
  $$('dialog [data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
  $$('dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d && !(d.dataset.step > 1)) d.close(); }));

  // desktop: QR code that opens this page on the phone, straight at the AR section
  if (matchMedia('(pointer: fine)').matches) {
    const box = $('[data-ar-qr]');
    loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js').then(() => {
      const qr = window.qrcode(0, 'M');
      qr.addData(location.href.split('#')[0].split('?')[0] + '#ar');
      qr.make();
      $('[data-qr]', box).innerHTML = qr.createSvgTag({ scalable: true, margin: 0 });
      box.hidden = false;
    }).catch(() => {});
  }
})();
