// Coastal Customs — everyone's work, across the whole site.
// Anything posted to a portfolio shows on Home, the Work page, matching Services and the Team cards,
// and pages people already have open pick it up by themselves.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
  const live = () => !!(window.CC && CC.live);
  const MATCH = { 'Model': ['Model'], 'VFX / SFX': ['VFX', 'SFX'], 'Cutscene / Animation': ['Cutscene', 'Animation'], 'Livery': ['Livery'], 'GFX': ['GFX'], 'Script': ['Scripting'] };
  let items = null, sig = '', failed = false, who = 'all', tag = 'All', max = 24;

  const media = (i, cls = '') => i.kind === 'video'
    ? `<video class="${cls}" src="${esc(i.url)}#t=0.1" muted playsinline loop preload="metadata" data-vid></video>`
    : `<img class="${cls}" src="${esc(i.url)}" alt="${esc(i.title)}" loading="lazy">`;
  const card = (i, k) => `<button type="button" class="wk ww" data-ww="${esc(i.id)}" style="animation-delay:${Math.min(k, 10) * 45}ms" aria-label="Open ${esc(i.title)} by ${esc(i.by.n)}">${media(i)}
    ${i.kind === 'video' ? `<span class="pl">${ic('play')}Video</span>` : ''}${Date.now() - i.createdAt < 3 * 864e5 ? '<span class="nw">New</span>' : ''}
    <span class="cap"><span><b>${esc(i.title)}</b><span class="byl"><img src="${esc(i.by.img)}" alt="">${esc(i.by.n)}</span></span>${i.tag ? `<span class="tg">${esc(i.tag)}</span>` : ''}</span></button>`;

  // ---------------- home: latest from the crew
  function drawHome() {
    const box = $('#fresh'); if (!box) return;
    box.hidden = !items?.length;
    if (!items?.length) return;
    $('#fresh-g').innerHTML = items.slice(0, 7).map(card).join('');
    $('#fresh-g').dataset.n = Math.min(items.length, 7);
  }
  // ---------------- the Work page
  const list = () => (items || []).filter(i => (who === 'all' || i.by.slug === who) && (tag === 'All' || (tag === 'Videos' ? i.kind === 'video' : i.tag === tag)));
  function drawPage() {
    const g = $('#work-g'); if (!g) return;
    if (!items) { g.innerHTML = failed ? `<div class="card pemp"><h2 style="font-size:28px">Couldn't load the work.</h2><p class="lead">Check your connection and try again.</p><button class="btn b" type="button" data-wretry>Try again</button></div>` : `<div class="pemp"><span class="spin" style="border-top-color:var(--cyan);width:34px;height:34px"></span></div>`; return; }
    if (!items.length) { $('#work-f').innerHTML = ''; g.innerHTML = `<div class="card pemp"><img class="cutc" src="${CCPop('suvcut')}" alt=""><h2 style="font-size:30px">Work coming soon.</h2><p class="lead">${live() ? 'Everything the crew posts lands here.' : 'This preview has no uploads. On your live site, everything the crew posts lands here.'}</p><a class="btn b" href="#request">${ic('send')}Request a custom</a></div>`; return; }
    const people = [...new Map(items.map(i => [i.by.slug, i.by])).values()], tags = [...new Set(items.map(i => i.tag).filter(Boolean))];
    if (who !== 'all' && !people.some(p => p.slug === who)) who = 'all';
    const tl = ['All', ...(items.some(i => i.kind === 'video') ? ['Videos'] : []), ...tags]; if (!tl.includes(tag)) tag = 'All';
    $('#work-f').innerHTML = (people.length > 1 ? `<div class="wfp" role="group" aria-label="Filter by person"><button type="button" data-who="all" class="${who === 'all' ? 'on' : ''}" aria-pressed="${who === 'all'}">Everyone</button>${people.map(p => `<button type="button" data-who="${esc(p.slug)}" class="${who === p.slug ? 'on' : ''}" aria-pressed="${who === p.slug}"><img src="${esc(p.img)}" alt="">${esc(p.n)}</button>`).join('')}</div>` : '')
      + `<div class="pff" role="group" aria-label="Filter by type">${tl.map(t => `<button type="button" data-wt="${esc(t)}" class="${t === tag ? 'on' : ''}" aria-pressed="${t === tag}">${esc(t)}</button>`).join('')}</div>`;
    const l = list();
    g.innerHTML = l.length ? `<div class="pgrid">${l.slice(0, max).map(card).join('')}</div>${l.length > max ? `<div style="text-align:center;margin-top:20px"><button class="btn" type="button" data-wmore>Show more</button></div>` : ''}` : `<div class="card pemp"><p class="lead">Nothing here yet. Try another filter.</p></div>`;
  }
  // ---------------- services + team cards
  function drawServices() {
    $$('#sv [data-work]').forEach(el => {
      const tags = MATCH[el.dataset.work] || [], l = (items || []).filter(i => tags.includes(i.tag));
      el.hidden = !l.length;
      el.innerHTML = l.length ? `<div class="mth">${l.slice(0, 4).map(i => `<button type="button" data-ww="${esc(i.id)}" data-in="${esc(tags.join(','))}" aria-label="Open ${esc(i.title)}">${media(i)}</button>`).join('')}</div><a href="#work" data-wgo="${esc(l[0].tag)}">See ${l.length === 1 ? 'our work' : `all ${l.length} projects`}${ic('arrow')}</a>` : '';
    });
  }
  function drawTeam() {
    $$('#tm .mem[data-slug]').forEach(c => {
      const l = (items || []).filter(i => i.by.slug === c.dataset.slug), box = c.querySelector('.mwk'); if (!box) return;
      box.innerHTML = l.length ? `${l.slice(0, 4).map(i => media(i)).join('')}<b>${l.length} project${l.length === 1 ? '' : 's'}</b>` : '';
      box.hidden = !l.length;
    });
  }
  function draw() { drawHome(); drawPage(); drawServices(); drawTeam(); }

  // ---------------- loading, and keeping open pages fresh
  const typing = () => document.querySelector('#lb.on') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  async function load() {
    if (!live()) { items = []; draw(); return items; }
    try {
      const r = await fetch('/api/work', { cache: 'no-store' }); if (!r.ok) throw 0;
      const next = (await r.json()).items; failed = false;
      const s = JSON.stringify(next);
      if (s !== sig) {
        const first = items === null, before = new Set((items || []).map(i => i.id));
        sig = s; items = next; draw();
        if (!first) {
          const fresh = next.filter(i => !before.has(i.id));
          if (location.hash.startsWith('#team-') && !document.body.classList.contains('editing') && !typing()) window.CCTeam?.refresh();
          else if (location.hash === '#team') window.CCTeam?.drawTeamGrid();
          if (fresh.length && Date.now() - mine > 8000) CC.toast(`New from ${fresh[0].by.n}: ${fresh[0].title}`);
        }
      }
    } catch { failed = true; if (!items) drawPage(); }
    return items;
  }
  let mine = 0;
  // Called right after an upload. Loads the site the way a visitor would (no login) and makes sure the new work is there.
  async function posted(id) {
    mine = Date.now(); await load();
    const seen = [], copies = new Set();
    for (let k = 0; k < 4; k++) {
      try {
        const r = await fetch('/api/work?check=' + k, { cache: 'no-store', credentials: 'omit' }), b = await r.json(); copies.add(b.boot);
        const it = b.items.find(i => i.id === id); let ok = !!it;
        if (it && k === 0) ok = (await fetch(it.url, { method: 'HEAD', credentials: 'omit', cache: 'no-store' })).ok;
        seen.push(ok);
      } catch { seen.push(false); }
    }
    if (seen.every(Boolean)) CC.toast('Posted. It’s live on the whole site.');
    else if (copies.size > 1) alert('Saved, but only some visitors can see it: your host is running several copies of the site, and each keeps its own files. Set it to run just 1 copy.');
    else CC.toast('Saved, but visitors can’t see it yet. Refresh and check again.');
  }

  document.addEventListener('click', e => {
    const q = s => e.target.closest(s); let el;
    if ((el = q('[data-ww]'))) {
      const l = el.dataset.in ? items.filter(i => el.dataset.in.split(',').includes(i.tag)) : el.closest('#fresh') ? items.slice(0, 7) : list();
      return window.CCTeam.openLb(Math.max(0, l.findIndex(i => i.id === el.dataset.ww)), l);
    }
    if ((el = q('[data-who]'))) { who = el.dataset.who; max = 24; return drawPage(); }
    if ((el = q('[data-wt]'))) { tag = el.dataset.wt; max = 24; return drawPage(); }
    if ((el = q('[data-wgo]'))) { tag = el.dataset.wgo; who = 'all'; return drawPage(); }
    if (q('[data-wmore]')) { max += 24; return drawPage(); }
    if (q('[data-wretry]')) { failed = false; drawPage(); load(); }
  });
  // A video this browser can't play (often .mov from an iPhone) gets a clean cover instead of a black box.
  document.addEventListener('error', e => { const v = e.target; if (v.tagName === 'VIDEO' && !v.closest('#lb') && v.isConnected) { const d = document.createElement('span'); d.className = 'vno'; d.innerHTML = ic('play'); v.replaceWith(d); } }, true);
  addEventListener('cc:view', () => { if (items) { drawTeam(); } });
  const again = () => { if (!document.hidden && live()) load(); };
  setInterval(again, 15000); addEventListener('visibilitychange', again); addEventListener('focus', again);

  window.CCWork = { load, posted, drawTeam, get items() { return items || []; } };
  const boot = () => window.CC && CC.ready === true && window.CCTeam ? CCTeam.ready().then(load) : setTimeout(boot, 80);
  drawPage(); boot();
})();
