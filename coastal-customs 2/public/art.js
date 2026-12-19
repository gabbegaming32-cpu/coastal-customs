// Coastal Customs — illustrated scenes for services and marketplace cards.
// Each scene gets a unique id prefix so gradients never collide.
window.CCArt = (() => {
  let n = 0;
  const f = v => v.toFixed(1);
  const pt = p => `${f(p[0])},${f(p[1])}`;
  const poly = (pts, fill, extra = '') => `<polygon points="${pts.map(pt).join(' ')}" fill="${fill}" ${extra}/>`;
  const rnd = s => () => (s = (s * 9301 + 49297) % 233280) / 233280;

  // isometric box: back vertex (x,y), a = right extent, b = left extent, h = height
  function box(x, y, a, b, h, c, win, seed = 1) {
    const p0 = [x, y], p1 = [x + a, y + a / 2], p2 = [x + a - b, y + a / 2 + b / 2], p3 = [x - b, y + b / 2];
    const up = q => [q[0], q[1] - h];
    let s = poly([p3, p2, up(p2), up(p3)], c[1]) + poly([p2, p1, up(p1), up(p2)], c[2]) + poly([up(p0), up(p1), up(p2), up(p3)], c[0]);
    if (win) {
      const r = rnd(seed), face = (A, B, cols) => {
        let o = '';
        const rows = Math.max(1, Math.floor(h / 16));
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const t0 = (i + .25) / cols, t1 = (i + .75) / cols, v0 = h * (j + .3) / rows + 4, v1 = h * (j + .75) / rows + 4;
          const L = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t];
          const q = [L(t0), L(t1)];
          const k = r(), col = k > .55 ? win[0] : k > .3 ? win[1] : 'rgba(3,13,36,.55)';
          o += poly([[q[0][0], q[0][1] - v0], [q[1][0], q[1][1] - v0], [q[1][0], q[1][1] - v1], [q[0][0], q[0][1] - v1]], col, k > .55 ? 'filter="url(#ID-glow)"' : '');
        }
        return o;
      };
      s += face(p3, p2, Math.max(2, Math.round(b / 12))) + face(p2, p1, Math.max(2, Math.round(a / 12)));
    }
    return s;
  }

  const palm = (x, y, s = 1, c = '#eef5ff') => `<g transform="translate(${x} ${y}) scale(${s})" fill="none" stroke="${c}" stroke-linecap="round">
    <path d="M0 0C2-22 6-40 14-56" stroke-width="5"/>
    <path d="M14-56c-14-10-30-8-38 2M14-56c-4-14 4-26 16-30M14-56c14-8 30-4 36 6M14-56c10 4 18 16 16 28M14-56c-14 2-22 14-24 24" stroke-width="4"/></g>`;

  const stars = (p, k = 26, h = 120) => { const r = rnd(k * 7); let o = ''; for (let i = 0; i < k; i++) o += `<circle cx="${f(r() * 480)}" cy="${f(r() * h)}" r="${f(r() * 1.3 + .3)}" fill="#cfefff" opacity="${f(r() * .7 + .2)}"><animate attributeName="opacity" values=".2;.9;.2" dur="${f(2 + r() * 4)}s" begin="-${f(r() * 4)}s" repeatCount="indefinite"/></circle>`; return o; };

  const defs = p => `<defs>
    <filter id="${p}-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="${p}-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
    <radialGradient id="${p}-sky" cx=".5" cy=".15" r=".9"><stop offset="0" stop-color="#14498f"/><stop offset=".55" stop-color="#071d47"/><stop offset="1" stop-color="#030d24"/></radialGradient>
    <linearGradient id="${p}-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c5fc4"/><stop offset="1" stop-color="#031538"/></linearGradient>
    <linearGradient id="${p}-cy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7ff3ff"/><stop offset=".5" stop-color="#3ee6ff"/><stop offset="1" stop-color="#1a7fff"/></linearGradient>
    <linearGradient id="${p}-body" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#dce9fb"/><stop offset="1" stop-color="#8ea7c9"/></linearGradient>
    <linearGradient id="${p}-fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <mask id="${p}-refl"><rect width="480" height="300" fill="url(#${p}-fade)"/></mask>
  </defs>`;

  const wrap = (p, inner) => `<svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${defs(p)}${inner.replace(/ID-/g, p + '-')}</svg>`;

  const scenes = {
    // floating island city at night
    build(p) {
      const W = ['#7ff3ff', '#ffd98a'];
      const ox = 240, oy = 92, top = -14;
      const at = (u, v) => [ox + u - v, oy + (u + v) / 2 + top];
      const bl = [[20, 20, 34, 34, 70], [70, 14, 30, 30, 110], [30, 76, 28, 40, 54], [96, 66, 34, 28, 84], [60, 110, 24, 24, 40], [116, 112, 22, 22, 30], [14, 120, 26, 18, 26]]
        .sort((A, B) => (A[0] + A[1]) - (B[0] + B[1]));
      let b = '';
      bl.forEach((q, i) => { const [x, y] = at(q[0], q[1]); b += box(x, y, q[2], q[3], q[4], ['#2a72d8', '#0e3d8f', '#08296a'], W, i * 13 + 5); });
      return wrap(p, `<rect width="480" height="300" fill="url(#ID-sky)"/>${stars(p, 30, 110)}
        <circle cx="390" cy="58" r="20" fill="#dff8ff" filter="url(#ID-glow)"/><circle cx="390" cy="58" r="44" fill="#7ff3ff" opacity=".12"/>
        <ellipse cx="240" cy="214" rx="230" ry="70" fill="url(#ID-sea)" opacity=".9"/>
        <g fill="none" stroke="#7ff3ff" stroke-opacity=".35"><ellipse cx="240" cy="214" rx="180" ry="56"><animate attributeName="rx" values="170;196;170" dur="5s" repeatCount="indefinite"/><animate attributeName="stroke-opacity" values=".4;.05;.4" dur="5s" repeatCount="indefinite"/></ellipse><ellipse cx="240" cy="214" rx="205" ry="64"><animate attributeName="rx" values="200;226;200" dur="6s" repeatCount="indefinite"/></ellipse></g>
        ${box(240, 92, 150, 150, 26, ['#f3d9a4', '#b98d4e', '#8f6a35'])}
        <polygon points="90,183 240,258 390,183 390,190 240,268 90,190" fill="#0a2e6e" opacity=".8"/>
        ${b}
        ${palm(132, 200, 1.05)}${palm(352, 196, .85)}
        <ellipse cx="240" cy="98" rx="120" ry="40" fill="#3ee6ff" opacity=".07" filter="url(#ID-blur)"/>`);
    },

    // harbor with lighthouse and boats
    harbor(p) {
      const W = ['#7ff3ff', '#ffd98a'];
      return wrap(p, `<rect width="480" height="300" fill="url(#ID-sky)"/>${stars(p, 24, 120)}
        <rect y="168" width="480" height="132" fill="url(#ID-sea)"/>
        <g stroke="#7ff3ff" stroke-opacity=".3" stroke-width="2" stroke-linecap="round">${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${20 + i * 80} ${200 + (i % 3) * 26}h${30 + (i % 2) * 20}"><animate attributeName="stroke-opacity" values=".05;.45;.05" dur="${3 + i % 3}s" repeatCount="indefinite"/></path>`).join('')}</g>
        <polygon points="370,60 480,20 480,110" fill="#7ff3ff" opacity=".12"><animate attributeName="opacity" values=".02;.22;.02" dur="4s" repeatCount="indefinite"/></polygon>
        <polygon points="370,60 300,8 250,40" fill="#7ff3ff" opacity=".08"><animate attributeName="opacity" values=".18;.02;.18" dur="4s" repeatCount="indefinite"/></polygon>
        <path d="M356 170 L362 70 H378 L384 170Z" fill="#eef5ff"/><path d="M359 118 H381 L382 132 H358Z M361 88 H379 L380 100 H360Z" fill="#1aa8ff"/>
        <rect x="358" y="56" width="24" height="16" rx="3" fill="#dff8ff" filter="url(#ID-glow)"/><path d="M354 56 H386 L370 42Z" fill="#0e3d8f"/>
        ${box(60, 150, 140, 34, 10, ['#7a5631', '#3b2816', '#2a1c0f'])}
        ${box(86, 155, 42, 26, 40, ['#2a72d8', '#0e3d8f', '#08296a'], W, 3)}
        ${box(140, 182, 34, 22, 26, ['#1aa8ff', '#0a4fb3', '#083b8a'], W, 9)}
        <g><path d="M210 222 L300 222 L288 240 L224 240Z" fill="#eef5ff"/><path d="M228 222 V196 H262 L270 222Z" fill="#0e3d8f"/><path d="M234 210 h24" stroke="#7ff3ff" stroke-width="4"/><animateTransform attributeName="transform" type="translate" values="0 0;0 3;0 0" dur="3s" repeatCount="indefinite"/></g>
        <path d="M216 246 L284 246" stroke="#eef5ff" stroke-opacity=".25" stroke-width="3"/>
        <g><path d="M50 260 L110 260 L102 272 L58 272Z" fill="#1aa8ff"/><path d="M78 260 V222 L100 258Z" fill="#eef5ff"/><animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="3.6s" repeatCount="indefinite"/></g>
        ${palm(30, 160, .8)}`);
    },

    // police-style livery car under a spotlight
    livery(p) {
      const body = 'M60 196 L68 170 Q76 160 110 156 L160 150 Q186 122 228 112 L300 108 Q342 108 372 140 L414 150 Q434 154 436 172 L438 196 Q438 206 428 206 L70 206 Q60 206 60 196Z';
      const car = `<path d="${body}" fill="url(#ID-body)"/>
        <clipPath id="ID-cb"><path d="${body}"/></clipPath>
        <g clip-path="url(#ID-cb)"><path d="M40 176 H460 V198 H40Z" fill="#1a7fff"/><path d="M40 170 H460 V176 H40Z" fill="#3ee6ff"/>
          <path d="M300 176 L320 198 H336 L316 176Z M330 176 L350 198 H366 L346 176Z" fill="#eef5ff" opacity=".9"/>
          <path d="M60 140 H460 V150 H60Z" fill="#fff" opacity=".5"/></g>
        <path d="M176 148 Q192 124 230 118 L262 116 L262 148Z" fill="#0b1d3f"/><path d="M272 116 L300 115 Q330 116 352 146 L272 148Z" fill="#0b1d3f"/>
        <path d="M186 146 Q198 128 226 122 L236 121 L210 146Z" fill="#7ff3ff" opacity=".25"/>
        <path d="M266 150 V200" stroke="#8ea7c9" stroke-width="1.5"/>
        <text x="200" y="168" font-family="Poppins,sans-serif" font-style="italic" font-weight="900" font-size="15" fill="#0a2a63">COASTAL</text>
        <rect x="228" y="100" width="64" height="9" rx="4" fill="#0b1d3f"/><rect x="230" y="101" width="28" height="7" rx="3" fill="#3ee6ff" filter="url(#ID-glow)"><animate attributeName="opacity" values="1;.2;1" dur=".8s" repeatCount="indefinite"/></rect><rect x="262" y="101" width="28" height="7" rx="3" fill="#1a7fff" filter="url(#ID-glow)"><animate attributeName="opacity" values=".2;1;.2" dur=".8s" repeatCount="indefinite"/></rect>
        <path d="M420 160 L436 162 L436 172 L418 170Z" fill="#fff" filter="url(#ID-glow)"/><path d="M64 170 L74 166 L76 176 L62 178Z" fill="#ff5a6e"/>
        ${[130, 370].map(x => `<circle cx="${x}" cy="206" r="30" fill="#04122e"/><circle cx="${x}" cy="206" r="24" fill="#111a2e"/><circle cx="${x}" cy="206" r="15" fill="#8ea7c9"/><circle cx="${x}" cy="206" r="15" fill="none" stroke="#dce9fb" stroke-width="2" stroke-dasharray="6 3.4"/><circle cx="${x}" cy="206" r="4" fill="#1aa8ff"/>`).join('')}`;
      return wrap(p, `<rect width="480" height="300" fill="#030d24"/>
        <polygon points="200,0 280,0 470,236 10,236" fill="#7ff3ff" opacity=".07"/>
        <ellipse cx="250" cy="238" rx="220" ry="16" fill="#3ee6ff" opacity=".18" filter="url(#ID-blur)"/>
        <rect y="236" width="480" height="64" fill="#06183a"/>
        <path d="M0 236 H480" stroke="#3ee6ff" stroke-opacity=".35"/>
        <ellipse cx="250" cy="70" rx="120" ry="60" fill="#1a7fff" opacity=".2" filter="url(#ID-blur)"><animate attributeName="fill" values="#1a7fff;#3ee6ff;#1a7fff" dur="1.6s" repeatCount="indefinite"/></ellipse>
        <polygon points="436,166 480,140 480,200" fill="#fff" opacity=".08"/>
        <g transform="translate(0 -6)">${car}</g>
        <g transform="translate(0 466) scale(1 -1)" mask="url(#ID-refl)" opacity=".5">${car.replace(/ID-cb/g, 'ID-cb2')}</g>`);
    },

    // layered design boards with pen tool
    gfx(p) {
      const card = (x, y, c, o) => `<g transform="translate(${x} ${y}) skewY(-10)"><rect width="230" height="150" rx="18" fill="${c}" opacity="${o}" stroke="#3ee6ff" stroke-opacity=".35"/></g>`;
      return wrap(p, `<rect width="480" height="300" fill="url(#ID-sky)"/>
        <circle cx="120" cy="250" r="120" fill="#1a7fff" opacity=".18" filter="url(#ID-blur)"/>
        ${card(150, 74, '#0a2a63', .55)}${card(130, 94, '#0e3d8f', .75)}
        <g transform="translate(110 114) skewY(-10)">
          <rect width="230" height="150" rx="18" fill="#061738" stroke="url(#ID-cy)" stroke-width="2"/>
          <circle cx="62" cy="76" r="38" fill="url(#ID-cy)" filter="url(#ID-glow)"/>
          <path d="M80 60 A22 22 0 1 0 80 92" fill="none" stroke="#061738" stroke-width="11" stroke-linecap="round"/>
          <rect x="116" y="52" width="92" height="12" rx="6" fill="#eef5ff"/><rect x="116" y="74" width="66" height="8" rx="4" fill="#94abd1"/>
          <rect x="116" y="94" width="20" height="20" rx="6" fill="#7ff3ff"/><rect x="142" y="94" width="20" height="20" rx="6" fill="#1aa8ff"/><rect x="168" y="94" width="20" height="20" rx="6" fill="#0a4fb3"/><rect x="194" y="94" width="20" height="20" rx="6" fill="#eef5ff"/>
        </g>
        <path d="M60 110 C120 30 210 40 250 70" fill="none" stroke="#7ff3ff" stroke-width="2.5" stroke-dasharray="400" stroke-dashoffset="400"><animate attributeName="stroke-dashoffset" values="400;0;0;400" keyTimes="0;.45;.8;1" dur="5s" repeatCount="indefinite"/></path>
        <g fill="#030d24" stroke="#7ff3ff" stroke-width="2"><rect x="55" y="105" width="10" height="10"/><rect x="245" y="65" width="10" height="10"/></g>
        <path d="M120 30 L150 50" stroke="#94abd1" stroke-width="1.5"/><circle cx="120" cy="30" r="5" fill="#7ff3ff"/>
        <g transform="translate(380 70) rotate(30)"><path d="M0 0 L14 -40 H26 L40 0 L20 30Z" fill="#eef5ff"/><path d="M14 -40 H26 V-56 H14Z" fill="#1aa8ff"/><circle cx="20" cy="4" r="5" fill="#061738"/><path d="M20 9 V30" stroke="#061738" stroke-width="2"/></g>
        ${stars(p, 14, 300)}`);
    },

    // holographic code + node graph
    code(p) {
      const lines = [['local', 'wave = Tide.new()', '#7ff3ff'], ['function', 'wave:Ride(player)', '#7ff3ff'], ['', '  if player.Ready then', '#94abd1'], ['', '    Sync(player, 60)', '#eef5ff'], ['', '  end', '#94abd1'], ['return', 'true', '#3ee6ff']];
      return wrap(p, `<rect width="480" height="300" fill="#030d24"/>
        <g stroke="#1aa8ff" stroke-opacity=".12">${Array.from({ length: 13 }, (_, i) => `<path d="M${i * 40} 0 V300"/>`).join('')}${Array.from({ length: 8 }, (_, i) => `<path d="M0 ${i * 40} H480"/>`).join('')}</g>
        <ellipse cx="240" cy="160" rx="200" ry="110" fill="#1a7fff" opacity=".18" filter="url(#ID-blur)"/>
        <g transform="translate(70 50)">
          <rect width="260" height="190" rx="16" fill="#061738" fill-opacity=".9" stroke="url(#ID-cy)" stroke-width="1.5"/>
          <rect width="260" height="30" rx="16" fill="#0a2a63"/><rect y="16" width="260" height="14" fill="#0a2a63"/>
          <circle cx="20" cy="15" r="5" fill="#ff5a6e"/><circle cx="36" cy="15" r="5" fill="#ffd98a"/><circle cx="52" cy="15" r="5" fill="#3ee6ff"/>
          <text x="90" y="20" font-family="Inter,sans-serif" font-size="11" fill="#94abd1">tide.lua</text>
          <g font-family="ui-monospace,monospace" font-size="13" style="white-space:pre">${lines.map((l, i) => `<text x="16" y="${58 + i * 22}" fill="#3a5a8f">${i + 1}</text><text x="38" y="${58 + i * 22}"><tspan fill="${l[2]}" font-weight="700">${l[0]}</tspan><tspan fill="#eef5ff">${("\u00a0" + l[1]).replace(/ /g, "\u00a0")}</tspan></text>`).join('')}</g>
          <rect x="120" y="${58 + 5 * 22 - 12}" width="8" height="15" fill="#3ee6ff"><animate attributeName="opacity" values="1;0;1" dur="1s" repeatCount="indefinite"/></rect>
        </g>
        <g fill="none" stroke="#3ee6ff" stroke-width="2" stroke-opacity=".7"><path d="M330 110 C360 110 360 80 392 80"/><path d="M330 110 C362 110 362 160 392 160"/><path d="M420 80 C440 80 440 220 410 226"/></g>
        ${[[392, 80, 'Input'], [392, 160, 'Sync'], [380, 226, 'Save']].map(n => `<g transform="translate(${n[0]} ${n[1]})"><rect x="0" y="-14" width="62" height="28" rx="9" fill="#0a2a63" stroke="#3ee6ff" stroke-opacity=".6"/><text x="31" y="5" text-anchor="middle" font-family="Inter,sans-serif" font-size="11" fill="#eef5ff">${n[2]}</text></g>`).join('')}
        <circle r="4" fill="#7ff3ff" filter="url(#ID-glow)"><animateMotion dur="2.4s" repeatCount="indefinite" path="M330 110 C362 110 362 160 392 160"/></circle>
        <text x="20" y="282" font-family="Poppins,sans-serif" font-style="italic" font-weight="900" font-size="60" fill="#3ee6ff" opacity=".08">{ }</text>`);
    },

    // energy burst + sound wave (VFX & SFX)
    vfx(p) {
      const r = rnd(42);
      const sparks = Array.from({ length: 22 }, (_, i) => {
        const a = i / 22 * Math.PI * 2, d = 70 + r() * 70, x = 240 + Math.cos(a) * d, y = 130 + Math.sin(a) * d * .7, dur = f(1.4 + r() * 1.4), bg = f(r() * 2);
        return `<circle cx="240" cy="130" r="${f(1.5 + r() * 2.5)}" fill="${i % 3 ? '#7ff3ff' : '#fff'}" filter="url(#ID-glow)"><animate attributeName="cx" values="240;${f(x)}" dur="${dur}s" begin="-${bg}s" repeatCount="indefinite"/><animate attributeName="cy" values="130;${f(y)}" dur="${dur}s" begin="-${bg}s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="${dur}s" begin="-${bg}s" repeatCount="indefinite"/></circle>`;
      }).join('');
      const bars = Array.from({ length: 40 }, (_, i) => { const h = 6 + Math.abs(Math.sin(i * .7)) * 26 + r() * 10; return `<rect x="${40 + i * 10}" y="${f(262 - h / 2)}" width="5" height="${f(h)}" rx="2.5" fill="url(#ID-cy)"><animate attributeName="height" values="${f(h)};${f(h * .3)};${f(h)}" dur="${f(.6 + r() * .8)}s" repeatCount="indefinite"/><animate attributeName="y" values="${f(262 - h / 2)};${f(262 - h * .15)};${f(262 - h / 2)}" dur="${f(.6 + r() * .8)}s" repeatCount="indefinite"/></rect>`; }).join('');
      return wrap(p, `<rect width="480" height="300" fill="#030d24"/>
        <circle cx="240" cy="130" r="130" fill="#1a7fff" opacity=".25" filter="url(#ID-blur)"/>
        <g stroke="#7ff3ff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round">${Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return `<path d="M${f(240 + Math.cos(a) * 46)} ${f(130 + Math.sin(a) * 34)} L${f(240 + Math.cos(a) * (90 + (i % 3) * 30))} ${f(130 + Math.sin(a) * (66 + (i % 3) * 22))}"/>`; }).join('')}</g>
        <path d="M120 200 Q240 40 380 80" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" filter="url(#ID-glow)" stroke-dasharray="420" stroke-dashoffset="420"><animate attributeName="stroke-dashoffset" values="420;0;-420" dur="2.6s" repeatCount="indefinite"/></path>
        <circle cx="240" cy="130" r="34" fill="url(#ID-cy)" filter="url(#ID-glow)"><animate attributeName="r" values="30;40;30" dur="1.4s" repeatCount="indefinite"/></circle>
        <circle cx="240" cy="130" r="16" fill="#fff"/>
        <circle cx="240" cy="130" r="50" fill="none" stroke="#7ff3ff" stroke-width="2"><animate attributeName="r" values="40;120" dur="1.8s" repeatCount="indefinite"/><animate attributeName="opacity" values=".9;0" dur="1.8s" repeatCount="indefinite"/></circle>
        ${sparks}${bars}`);
    },

    // cutscene timeline with keyframes and onion-skin character
    anim(p) {
      const fig = (x, o) => `<g transform="translate(${x} 0)" opacity="${o}"><circle cx="0" cy="92" r="13" fill="#eef5ff"/><path d="M0 106 V146 M0 116 L-18 132 M0 116 L18 128 M0 146 L-14 176 M0 146 L16 174" stroke="#eef5ff" stroke-width="7" stroke-linecap="round" fill="none"/></g>`;
      return wrap(p, `<rect width="480" height="300" fill="url(#ID-sky)"/>
        <rect x="40" y="30" width="400" height="170" rx="14" fill="#04122e" stroke="#3ee6ff" stroke-opacity=".4"/>
        <g fill="#0a2a63">${Array.from({ length: 12 }, (_, i) => `<rect x="${52 + i * 33}" y="36" width="20" height="8" rx="2"/><rect x="${52 + i * 33}" y="186" width="20" height="8" rx="2"/>`).join('')}</g>
        <path d="M60 182 H420" stroke="#1aa8ff" stroke-opacity=".4" stroke-width="2"/>
        <path d="M120 90 Q240 40 360 90" fill="none" stroke="#3ee6ff" stroke-dasharray="4 6" stroke-opacity=".6"/>
        ${fig(150, .18)}${fig(200, .35)}
        <g>${fig(0, 1)}<animateTransform attributeName="transform" type="translate" values="250 0;320 -6;250 0" dur="3s" repeatCount="indefinite"/></g>
        <g transform="translate(380 52)"><rect width="44" height="30" rx="4" fill="#eef5ff"/><path d="M0 0 L44 0 L40 -12 L-2 -8Z" fill="#1aa8ff"/><path d="M8 -9 L12 0 M20 -10 L24 0 M32 -11 L36 0" stroke="#04122e" stroke-width="3"/></g>
        <rect x="40" y="214" width="400" height="70" rx="12" fill="#061738" stroke="#3ee6ff" stroke-opacity=".3"/>
        ${[230, 250, 268].map((y, k) => `<path d="M60 ${y} H420" stroke="#94abd1" stroke-opacity=".25"/>${[90, 160, 230, 300, 370].filter((_, i) => (i + k) % 2 === 0 || k === 1).map(x => `<rect x="${x - 5 + k * 12}" y="${y - 5}" width="10" height="10" fill="${k === 1 ? '#7ff3ff' : '#1aa8ff'}" transform="rotate(45 ${x + k * 12} ${y})"/>`).join('')}`).join('')}
        <g><path d="M0 210 V288" stroke="#fff" stroke-width="2"/><path d="M-6 210 H6 L0 218Z" fill="#fff"/><animateTransform attributeName="transform" type="translate" values="70 0;410 0" dur="4s" repeatCount="indefinite"/></g>`);
    },

    // hoodie with shading and chest logo
    hood(p) {
      return wrap(p, `<rect width="480" height="300" fill="url(#ID-sky)"/>
        <ellipse cx="240" cy="280" rx="150" ry="16" fill="#000" opacity=".45" filter="url(#ID-blur)"/>
        <circle cx="240" cy="150" r="120" fill="#1a7fff" opacity=".2" filter="url(#ID-blur)"/>
        <linearGradient id="ID-hd" x1="0" x2="1"><stop offset="0" stop-color="#0a2a63"/><stop offset=".5" stop-color="#14498f"/><stop offset="1" stop-color="#071d47"/></linearGradient>
        <path d="M168 70 Q200 52 240 50 Q280 52 312 70 L372 100 Q388 108 390 124 L398 236 L360 240 L350 150 L348 266 Q240 280 132 266 L130 150 L120 240 L82 236 L90 124 Q92 108 108 100Z" fill="url(#ID-hd)" stroke="#3ee6ff" stroke-opacity=".4"/>
        <path d="M190 64 Q240 26 290 64 Q290 108 240 116 Q190 108 190 64Z" fill="#0e3d8f"/><path d="M204 70 Q240 46 276 70 Q272 100 240 106 Q208 100 204 70Z" fill="#030d24"/>
        <path d="M226 112 Q222 140 226 160 M254 112 Q258 140 254 160" stroke="#eef5ff" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="226" cy="162" r="4" fill="#eef5ff"/><circle cx="254" cy="162" r="4" fill="#eef5ff"/>
        <path d="M176 210 H304 L322 252 H158Z" fill="#071d47" stroke="#3ee6ff" stroke-opacity=".3"/>
        <circle cx="240" cy="182" r="18" fill="url(#ID-cy)" filter="url(#ID-glow)"/><path d="M248 174 A10 10 0 1 0 248 190" fill="none" stroke="#071d47" stroke-width="5" stroke-linecap="round"/>
        <path d="M130 150 Q140 200 132 266 M350 150 Q340 200 348 266" stroke="#030d24" stroke-opacity=".4" stroke-width="6" fill="none"/>
        <path d="M84 232 L120 236 M362 236 L396 232" stroke="#3ee6ff" stroke-width="5" stroke-linecap="round"/>`);
    }
  };
  return k => scenes[k]('cc' + (++n));
})();
