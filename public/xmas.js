// Coastal Customs — Christmas update: sale clock, snow, lights, and the snowflakes that follow you around.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, fine = matchMedia('(pointer:fine)').matches;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

  // Card artwork: the snowy version while the Christmas theme is on, the normal one after.
  window.CCPop = n => `${root.classList.contains('xmas') ? 'xmas/' : ''}pop/${n}.webp`;

  // ================================================================ sale clock (the server's clock decides, not the visitor's)
  const S = { percent: 80, dates: 'Dec 23 – 26', start: Date.parse('2026-12-23T00:00:00-05:00'), end: Date.parse('2026-12-27T00:00:00-05:00'), themeEnd: Date.parse('2027-01-02T00:00:00-05:00'), off: 0 };
  const now = () => Date.now() + S.off;
  const phase = () => now() < S.start ? 'pre' : now() < S.end ? 'on' : 'off';
  let ph = null, ok = false;                       // ok = the server confirmed the sale (or this is the preview)
  const money = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  window.CCSale = {
    get phase() { return ph || phase(); }, get on() { return ok && phase() === 'on'; }, get pre() { return phase() === 'pre'; }, percent: S.percent,
    price: p => { const n = Number(String(p).replace(/[^0-9.]/g, '')); return CCSale.on && n ? money(Math.round(n * (100 - S.percent)) / 100) : p; },
    html: p => CCSale.on && CCSale.price(p) !== p ? `<s>${p}</s>${CCSale.price(p)}` : p,
  };
  function apply(force) {
    const p = phase(); if (p === ph && !force) return; ph = p;
    root.classList.toggle('xmas', now() < S.themeEnd);
    root.classList.toggle('saleoff', p === 'off'); root.classList.toggle('saleon', p === 'on');
    if (p === 'off' && $('#xh-1')) { $('#xh-1').textContent = 'Happy'; $('#xh-2').textContent = 'holidays.'; $('#xh-l').textContent = 'Custom models, liveries, GFX, VFX and scripts, made by our crew for your game or community.'; $('#xh-c').innerHTML = '<svg><use href="#i-bag"/></svg>Browse the market'; }
    $$('[data-cdl]').forEach(e => e.textContent = p === 'pre' ? 'Starts in' : 'Ends in');
    strip(location.hash.slice(1)); clock(); dispatchEvent(new CustomEvent('cc:sale', { detail: p }));
  }
  const two = n => String(n).padStart(2, '0');
  function clock() {
    apply();
    const t = Math.max(0, (ph === 'pre' ? S.start : S.end) - now()) / 1000 | 0, d = t / 86400 | 0, h = t % 86400 / 3600 | 0, m = t % 3600 / 60 | 0, s = t % 60;
    $$('.cd').forEach(c => { if (!c.children.length) c.innerHTML = ['days', 'hrs', 'min', 'sec'].map(x => `<span><b></b><small>${x}</small></span>`).join(''); [d, h, m, s].forEach((v, i) => { const b = c.children[i].firstChild, x = i ? two(v) : String(v); if (b.textContent !== x) b.textContent = x; }); });
    $$('[data-cdt]').forEach(e => e.textContent = d ? `${d}d ${two(h)}h ${two(m)}m ${two(s)}s` : `${two(h)}h ${two(m)}m ${two(s)}s`);
  }
  // The banner strip on every page except Home (which has the big one) and the owner panel.
  function strip(v) { const b = $('#xb'); if (b) b.hidden = !v || v === 'home' || v === 'owner' || ph === 'off' || !document.querySelector(`[data-view="${/^team-/.test(v) ? 'member' : v}"]`); }
  addEventListener('cc:view', e => strip(e.detail === 'member' ? 'team-x' : e.detail));
  fetch('/api/sale', { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null).then(r => {
    if (r?.start) { Object.assign(S, { percent: r.percent, start: r.start, end: r.end, themeEnd: r.themeEnd, off: r.now - Date.now() }); ok = true; }
    else ok = !(window.CC && CC.live);
    apply(true); dress();
  });
  setInterval(clock, 1000);

  // ================================================================ dressing the page
  let dressed = false;
  const cap = p => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 22" preserveAspectRatio="none"><defs><linearGradient id="a" x2="0" y2="1"><stop offset=".25" stop-color="#fff"/><stop offset="1" stop-color="#a9c8f8"/></linearGradient></defs><path fill="url(#a)" d="${p}"/></svg>`)}")`;
  function dress() {
    if (dressed || !root.classList.contains('xmas')) return; dressed = true;
    $$('img[src="logo.png"]').forEach(i => i.src = 'xmas/logo.webp');
    const st = root.style;
    st.setProperty('--cap1', cap('M0 0H400V17C386 23 374 15 360 11S330 14 314 9 280 5 262 8 228 15 210 11 176 4 156 6 122 15 104 12 70 6 54 11 16 24 0 18Z'));
    st.setProperty('--cap2', cap('M0 0H400V15C390 22 378 21 366 13S336 6 318 9 288 16 270 14 236 5 216 6 184 12 166 9 132 5 112 10 80 17 62 12 20 14 0 20Z'));
    st.setProperty('--cap3', cap('M0 0H400V19C388 23 372 17 356 12S322 6 302 7 270 14 250 12 218 7 200 9 166 16 146 13 112 5 92 8 58 15 40 13 14 18 0 15Z'));
    hills(); lights(); addEventListener('resize', () => { clearTimeout(lights.t); lights.t = setTimeout(lights, 200); });
  }
  function lights() {
    const box = $('#lites'); if (!box) return; const W = innerWidth, n = Math.max(3, Math.round(W / 190)), w = W / n, C = ['#ff4057', '#ffe08a', '#3ee6ff', '#ffffff'];
    let wire = '', bulbs = '', k = 0;
    for (let i = 0; i < n; i++) {
      const x = i * w; wire += `M${x} 2Q${x + w / 2} 30 ${x + w} 2`;
      for (const t of [.12, .31, .5, .69, .88]) {
        const bx = x + w * t, by = 2 + 2 * t * (1 - t) * 28, c = C[k % 4], g = `g${k % 4}`; k++;
        bulbs += `<g transform="translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${((t - .5) * -26).toFixed(0)})"><circle class="g ${g}" cy="8" r="13" fill="url(#lg${(k - 1) % 4})"/><rect x="-2.2" y="-1" width="4.4" height="4" rx="1" fill="#123a7c"/><path d="M0 3c3.6 0 4.4 3 3.6 6S1.2 14 0 14.4s-2.8-2.4-3.6-5.4S-3.6 3 0 3z" fill="${c}"/><path d="M-1.6 5.5c-1 1.2-.9 3-.5 4" stroke="#fff" stroke-opacity=".7" stroke-width="1" fill="none" stroke-linecap="round"/></g>`;
      }
    }
    box.innerHTML = `<svg width="${W}" height="42" aria-hidden="true"><defs>${C.map((c, i) => `<radialGradient id="lg${i}"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join('')}</defs><path d="${wire}" fill="none" stroke="#0e2f68" stroke-width="2.2"/>${bulbs}</svg>`;
  }
  // Snowy hills and pines above the footer, drawn to match the banner.
  function hills() {
    const box = $('#hills'); if (!box) return; let seed = 7; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const pine = (x, y, h, a, b) => { let d = '', s = ''; const L = 6, w = h * .3; for (let i = 0; i < L; i++) { const t = i / L, y0 = y - h + h * .9 * t, y1 = y0 + h * .25, ww = w * (.22 + t * .78) / 2 * 1.5; d += `M${x} ${y0}L${x + ww} ${y1}Q${x} ${y1 - h * .05} ${x - ww} ${y1}Z`; s += `M${x} ${y0}L${x - ww} ${y1}Q${x - ww * .4} ${y1 - h * .03} ${x - ww * .12} ${y1 - h * .1}Z`; } return `<path d="${d}" fill="${a}"/><path d="${s}" fill="${b}"/>`; };
    const hill = (y, amp, ph, k) => { let d = `M0 250V${y}`; for (let x = 0; x <= 1600; x += 40) d += `L${x} ${(y + Math.sin(x / k + ph) * amp + Math.sin(x / (k * .43) + ph * 2) * amp * .3).toFixed(1)}`; return d + 'V250Z'; };
    const at = (y, amp, ph, k, x) => y + Math.sin(x / k + ph) * amp + Math.sin(x / (k * .43) + ph * 2) * amp * .3;
    const row = (n, h, y, amp, ph, k, a, b) => Array.from({ length: n }, (_, i) => { const x = (i + .15 + R() * .7) * 1600 / n; return pine(x, at(y, amp, ph, k, x) + 5, h * (.65 + R() * .6), a, b); }).join('');
    box.innerHTML = `<svg viewBox="0 0 1600 250" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="h1" x2="0" y2="1"><stop stop-color="#0f3a96"/><stop offset="1" stop-color="#0a2869"/></linearGradient><linearGradient id="h2" x2="0" y2="1"><stop stop-color="#2f62cc"/><stop offset="1" stop-color="#184299"/></linearGradient><linearGradient id="h3" x2="0" y2="1"><stop stop-color="#f3f8ff"/><stop offset=".55" stop-color="#c0d6fb"/><stop offset="1" stop-color="#8fb6f5"/></linearGradient></defs>
      ${row(24, 62, 120, 16, .6, 210, '#0b2c74', '#15429f')}<path d="${hill(120, 16, .6, 210)}" fill="url(#h1)"/>${row(15, 104, 165, 14, 2.2, 260, '#1b4db2', '#6c9bee')}<path d="${hill(165, 14, 2.2, 260)}" fill="url(#h2)"/>${row(6, 150, 214, 9, 4, 300, '#4a7fe0', '#e2edff')}<path d="${hill(210, 9, 4, 300)}" fill="url(#h3)"/></svg>`;
  }

  // ================================================================ the car
  const sc = $('#xs'), car = $('#xcar');
  car?.addEventListener('click', () => {
    sc.classList.remove('go'); void sc.offsetWidth; sc.classList.add('go', 'seen'); setTimeout(() => sc.classList.remove('go'), 5000);
    $$('#xs .lp').forEach(l => { const r = l.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 14); });
  });
  if (fine && !calm) $('#xh')?.addEventListener('pointermove', e => { sc.style.setProperty('--px', (.5 - e.clientX / innerWidth) * 22 + 'px'); sc.style.setProperty('--py', (.5 - e.clientY / innerHeight) * 8 + 'px'); });

  // ================================================================ snow
  const cv = document.createElement('canvas'); cv.id = 'snow'; cv.setAttribute('aria-hidden', 'true'); document.body.append(cv);
  const cx = cv.getContext('2d'); let W = 0, H = 0, D = 1, amb = [], fx = [], rings = [], wind = 0, run = false, last = 0, pace = 16, low = false, quiet = 1, fr = 0, sy = scrollY;
  const saved = store.get('cc-snow'); let on = saved ? saved === '1' : !calm;
  const mk = (s, f) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d'), s); return c; };
  // Four different ice crystals, drawn once and reused.
  const crystal = v => mk(128, (g, s) => {
    g.translate(s / 2, s / 2); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.shadowColor = '#59d6ff'; g.shadowBlur = 9;
    const R = 52;
    for (let a = 0; a < 6; a++) {
      g.save(); g.rotate(a * Math.PI / 3); g.lineWidth = 4.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R); g.stroke(); g.lineWidth = 3.2;
      const br = [[[.42, .2], [.64, .26], [.84, .14]], [[.5, .34], [.78, .18]], [[.32, .14], [.52, .3], [.72, .2]], [[.6, .3]]][v];
      for (const [t, l] of br) for (const d of [-1, 1]) { g.beginPath(); g.moveTo(0, -R * t); g.lineTo(d * R * l * .87, -R * t - R * l * .5); g.stroke(); }
      if (v === 1) { g.beginPath(); g.moveTo(0, -R * 1.02); g.lineTo(5.5, -R * .9); g.lineTo(0, -R * .78); g.lineTo(-5.5, -R * .9); g.closePath(); g.fill(); }
      if (v === 3) { g.beginPath(); g.arc(0, -R * .95, 4.5, 0, 7); g.fill(); }
      g.restore();
    }
    g.lineWidth = 3; g.beginPath(); const r = [15, 11, 20, 13][v]; for (let a = 0; a < 6; a++) { const t = a * Math.PI / 3 + (v % 2 ? Math.PI / 6 : 0); g[a ? 'lineTo' : 'moveTo'](Math.sin(t) * r, -Math.cos(t) * r); } g.closePath(); g.stroke();
  });
  const CR = [0, 1, 2, 3].map(crystal);
  const DOT = mk(32, (g, s) => { const q = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.4, 'rgba(240,248,255,.85)'); q.addColorStop(1, 'rgba(200,228,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); });
  const flake = top => { const z = Math.random(); return { x: Math.random() * W, y: top ? -20 : Math.random() * H, z: .25 + z * z * .95, p: Math.random() * 7, c: Math.random() < .16 ? Math.random() * 4 | 0 : -1, a: Math.random() * 7, s: (Math.random() - .5) * .02 }; };
  function size() { D = low ? 1 : Math.min(devicePixelRatio || 1, 1.5); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D; cx.setTransform(D, 0, 0, D, 0, 0); const n = Math.min(110, Math.max(34, W * H / 13500 | 0)) >> (low ? 1 : 0); while (amb.length < n) amb.push(flake()); amb.length = n; }
  const add = o => { if (fx.length > 340) fx.shift(); fx.push(o); };
  function burst(x, y, n = 26, power = 1) {
    if (!on || !root.classList.contains('xmas')) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = (1.5 + Math.random() * 7.5) * power, L = 46 + Math.random() * 52; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.8 * power, r: 9 + Math.random() * Math.random() * 30 * power, a, s: (Math.random() - .5) * .16, c: Math.random() * 4 | 0, l: L, L, g: .075 }); }
    for (let i = 0; i < n * .8; i++) { const a = Math.random() * 6.283, v = Math.random() * 6 * power, L = 24 + Math.random() * 34; add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 2 + Math.random() * 4, a: 0, s: 0, c: -1, l: L, L, g: .05 }); }
    if (power >= 1) rings.push({ x, y, t: 0, c: Math.random() * 4 | 0, a: Math.random() * 6 });
    wake();
  }
  const img = (im, x, y, r, a, o) => { cx.globalAlpha = o; if (a) { const c = Math.cos(a), s = Math.sin(a); cx.setTransform(D * c, D * s, -D * s, D * c, D * x, D * y); cx.drawImage(im, -r, -r, r * 2, r * 2); } else { cx.setTransform(D, 0, 0, D, 0, 0); cx.drawImage(im, x - r, y - r, r * 2, r * 2); } };
  function frame(t) {
    if (!run) return; const dt = t - last, k = Math.min(3, dt / 16.7 || 1); last = t;
    if (dt > 0 && dt < 200) pace += (dt - pace) * .03;                 // slow device: fewer flakes, simpler hero
    if (fr === 150) pace = 16; if (!low && fr > 270 && pace > 27) { low = true; root.classList.add('lowfx'); size(); }
    if (fr++ % 20 === 0) quiet = $('#lb.on') ? 0 : $('#co.on') || $('#drawer.on') ? .35 : 1;
    cx.setTransform(D, 0, 0, D, 0, 0); cx.clearRect(0, 0, W, H);
    const ds = scrollY - sy; sy = scrollY; wind *= Math.pow(.965, k);
    if (quiet) for (let i = 0; i < amb.length; i++) {
      const f = amb[i]; f.p += .012 * k; f.a += f.s * k; f.y += (.35 + f.z * 1.250) * k - ds * f.z * .32; f.x += (Math.sin(f.p) * .45 + wind * f.z + .18) * k;
      if (f.y > H + 20) { Object.assign(f, flake(true)); f.y = -16; } else if (f.y < -30) f.y = H + 14; if (f.x > W + 20) f.x = -18; else if (f.x < -20) f.x = W + 18;
      f.c < 0 ? img(DOT, f.x, f.y, 1.3 + f.z * 3.1, 0, (.3 + f.z * .5) * quiet) : img(CR[f.c], f.x, f.y, 4 + f.z * 7, f.a, (.28 + f.z * .42) * quiet);
    }
    for (let i = rings.length; i--;) { const r = rings[i]; r.t += .03 * k; if (r.t >= 1) { rings.splice(i, 1); continue; } const e = 1 - Math.pow(1 - r.t, 3); img(CR[r.c], r.x, r.y, 14 + e * 105, r.a + e * .8, (1 - r.t) * .5); }
    for (let i = fx.length; i--;) {
      const p = fx[i]; p.l -= k; if (p.l <= 0) { fx.splice(i, 1); continue; }
      const dr = Math.pow(.955, k); p.vx = p.vx * dr + wind * .02 * k; p.vy = p.vy * dr + p.g * k; p.x += p.vx * k; p.y += p.vy * k; p.a += p.s * k;
      const q = p.l / p.L, o = Math.min(1, q * 2.2), sc = Math.min(1, (1 - q) * 9 + .25); img(p.c < 0 ? DOT : CR[p.c], p.x, p.y, p.r * sc, p.c < 0 ? 0 : p.a || .001, o * (p.o || .95));
    }
    cx.globalAlpha = 1; requestAnimationFrame(frame);
  }
  function wake() { if (run || !on || document.hidden || !root.classList.contains('xmas')) return; if (!W) size(); run = true; last = performance.now(); requestAnimationFrame(frame); }
  function stop() { run = false; cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, cv.width, cv.height); }
  addEventListener('resize', size); document.addEventListener('visibilitychange', () => document.hidden ? (run = false) : wake());

  // Snowflakes where you move, and a burst where you press.
  let lx = null, ly = 0, acc = 0, mx = innerWidth / 2, my = innerHeight / 2;
  function trail(x, y) {
    if (!on) return; if (lx === null) { lx = x; ly = y; return; }
    const dx = x - lx, dy = y - ly, d = Math.hypot(dx, dy); lx = x; ly = y; if (d > 400) return; wind = Math.max(-5, Math.min(5, wind + dx * .012)); acc += d;
    for (let n = 0; acc > 19 && n < 5; n++) { acc -= 19; const t = Math.random(), L = 44 + Math.random() * 40, big = Math.random() < .2; add({ x: x - dx * t + (Math.random() - .5) * 16, y: y - dy * t + (Math.random() - .5) * 16, vx: dx * .05 + (Math.random() - .5) * 1.5, vy: dy * .03 + (Math.random() - .3) * 1.1, r: big ? 15 + Math.random() * 7 : 6 + Math.random() * 7, a: Math.random() * 6 + .01, s: (Math.random() - .5) * .1, c: Math.random() * 4 | 0, l: L, L, g: .035, o: .85 }); }
    if (acc > 60) acc = 0; wake();
  }
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; if (e.pointerType !== 'touch') trail(mx, my); }, { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (t) trail(t.clientX, t.clientY); }, { passive: true });
  addEventListener('touchend', () => { lx = null; }, { passive: true });
  addEventListener('pointerdown', e => { mx = e.clientX; my = e.clientY; if (e.pointerType === 'touch') { lx = mx; ly = my; } burst(mx, my, e.pointerType === 'touch' ? 20 : 26); }, { passive: true, capture: true });
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || /^(Shift|Control|Alt|Meta|CapsLock|Tab|Escape)$/.test(e.key)) return;
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) { const r = a.getBoundingClientRect(), len = a.type === 'password' ? 0 : (a.value || '').split('\n').pop().length; return burst(r.left + Math.min(r.width - 24, 20 + len * 8.2), r.top + Math.min(28, r.height / 2), 3, .45); }
    burst(fine ? mx : innerWidth * (.2 + Math.random() * .6), fine ? my : innerHeight * .4, 16);
  });

  // Snow on/off (remembered on this device).
  const ico = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17M9 3.5 12 6l3-2.5M9 20.5l3-2.5 3 2.5M4 10.5l3.5-1.2L6.7 5.6M20 13.5l-3.5 1.2.8 3.7M20 10.5l-3.5-1.2.8-3.7M4 13.5l3.5 1.2-.8 3.7"/></svg>';
  const label = () => $$('[data-snow]').forEach(b => { b.innerHTML = `${ico}<span>${on ? 'Turn snow off' : 'Turn snow on'}</span>`; b.setAttribute('aria-pressed', on); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-snow]'); if (!b) return; on = !on; store.set('cc-snow', on ? '1' : '0'); label(); on ? (wake(), burst(e.clientX || mx, e.clientY || my, 30)) : (fx = [], rings = [], stop()); });
  window.CCSnow = { burst, label, get on() { return on; } };
  size(); label(); apply(); dress(); wake();
})();
