// Coastal Customs — team portfolios (public) and the secret owner panel (#owner).
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
  const live = () => !!(window.CC && CC.live);
  const toast = m => window.CC ? CC.toast(m) : alert(m);
  const team = () => window.CC_TEAM || [];
  const member = slug => team().find(m => m.slug === slug);
  const TAGS = ['VFX', 'SFX', 'Model', 'Cutscene', 'Animation', 'Scripting', 'Livery', 'GFX', 'Other'];
  const dateOf = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  // iPhones show a black box for videos until they play; #t=0.1 makes them show the first frame.
  const vsrc = u => esc(u) + '#t=0.1';

  async function api(path, opts = {}) {
    const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { 'Content-Type': 'application/json', 'x-cc': '1', ...(opts.headers || {}) } });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(b.error || 'Something went wrong.'), { status: r.status });
    return b;
  }
  const getItems = async slug => (live() ? (await api(`/api/portfolio/${slug}`)).items : []);

  // ================================================================ team (loaded from the server so edits show everywhere)
  let firstLoad; let teamReady = new Promise(r => { firstLoad = r; });   // resolves after the first real load
  const E = () => window.CCEdit;                                    // edit mode (edit.js)
  const canEdit = slug => !!(E() && E().can(slug));
  const isOwnerEdit = () => !!(E() && E().scope === 'owner');
  function loadTeam() {
    teamReady = (async () => {
      if (live()) { try { const r = await api('/api/team'); if (r.team?.length) window.CC_TEAM = r.team; } catch {} }
      drawTeamGrid();
      firstLoad();
    })();
    return teamReady;
  }
  function drawTeamGrid() {
    const box = $('#tm'); if (!box) return;
    const own = isOwnerEdit(), list = team();
    box.innerHTML = list.map((m, i) => `<div class="tcw">
      <a class="card mem rv in" href="#team-${esc(m.slug)}" data-slug="${esc(m.slug)}" aria-label="${esc(m.n)}'s portfolio" data-tilt>
        <div class="ph"><img src="${esc(m.img)}" alt="${esc(m.n)}"><span class="rk">${ic('shield')}${esc(m.r)}</span>${canEdit(m.slug) ? `<span class="edb">${ic('pencil')}You can edit</span>` : ''}</div>
        <div class="bd"><div class="nm"><span class="av"><img src="${esc(m.img)}" alt=""></span><div><h3>${esc(m.n)}</h3><div class="role">${esc(m.role)}</div></div></div>
        <div class="sk">${m.sk.map(x => `<span>${esc(x)}</span>`).join('')}</div><div class="mwk" hidden></div><span class="vp">View portfolio<svg><use href="#i-arrow"/></svg></span></div><span class="glare"></span></a>
      ${own ? `<div class="tctl"><button class="ebtn" type="button" data-mvm="up" data-s="${esc(m.slug)}" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(m.n)} left">${ic('up')}</button><button class="ebtn" type="button" data-mvm="down" data-s="${esc(m.slug)}" ${i === list.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(m.n)} right">${ic('down')}</button><button class="ebtn" type="button" data-rpin="${esc(m.slug)}">${ic('key')}New PIN</button><button class="ebtn red" type="button" data-rmm="${esc(m.slug)}">${ic('trash')}Remove</button></div>` : ''}
    </div>`).join('')
      + (own ? `<button type="button" class="card addm rv in" id="add-member"><i>+</i><b>Add a team member</b><small>They get their own PIN to edit their profile</small></button>` : '')
      + `<div class="card hire rv in"><div><h3 style="font-size:26px">Want to work with us?</h3><p style="color:var(--mute)">Open a ticket in the Discord and tell us what you make.</p></div><a class="btn w" href="https://discord.gg/coastal26" target="_blank" rel="noopener"><svg><use href="#i-disc"/></svg>Open a ticket</a></div>`;
    window.ccBindTilt?.(); window.CCWork?.drawTeam();
  }

  // ================================================================ public portfolio page
  let pfItems = [], pfFilter = 'All', pfSlug = null, pfErr = false;
  async function showMember(slug, keep) {
    await teamReady;
    const m = member(slug), box = $('#pf');
    if (!m) { location.hash = 'team'; return; }
    if (!keep) pfFilter = 'All';
    pfSlug = slug;
    document.title = `${m.n} · Portfolio · Coastal Customs`;
    if (!keep) box.innerHTML = head(m, null) + `<div class="pfb wrap"><div class="pemp"><span class="spin" style="border-top-color:var(--cyan);width:34px;height:34px"></span></div></div>`;
    if (keep) window.CCWork?.load();
    try { pfItems = await getItems(slug); pfErr = false; } catch { if (!keep) pfItems = []; pfErr = !pfItems.length; }
    if (pfSlug !== slug) return;
    box.innerHTML = head(m, pfItems) + `<div class="pfb wrap"><div class="pff" id="pff" role="group" aria-label="Filter work"></div><div id="pgrid"></div></div>`;
    drawGrid();
  }
  function head(m, items) {
    const n = items ? items.length : '–', v = items ? items.filter(i => i.kind === 'video').length : '–', im = items ? items.filter(i => i.kind === 'image').length : '–';
    const ed = canEdit(m.slug);
    return `<div class="pfh"><div class="wrap">
      <div class="pfp ${ed ? 'ed' : ''}"><img src="${esc(m.img)}" alt="${esc(m.n)}"><span class="rk2">${ic('shield')}${esc(m.r)}</span>${ed ? `<button type="button" class="cam" data-photo="${esc(m.slug)}" aria-label="Change photo">${ic('camera')}<span>Change photo</span></button>` : ''}</div>
      <div><a class="back" href="#team">${ic('arrow')}All team</a>
        <span class="chip">Portfolio</span>
        <h1><span class="grad" id="pf-n">${esc(m.n)}.</span></h1>
        <div class="rl" id="pf-r">${esc(m.role)}</div>
        ${m.bio ? `<p class="bio" id="pf-b">${esc(m.bio)}</p>` : '<p class="bio" id="pf-b" hidden></p>'}
        <div class="sks" id="pf-s">${m.sk.map(s => `<span>${esc(s)}</span>`).join('')}</div>
        <div class="pst"><div><b>${n}</b><small>Projects</small></div><div><b>${v}</b><small>Videos</small></div><div><b>${im}</b><small>Images</small></div></div>
        ${ed ? `<button class="btn b" type="button" data-prof="${esc(m.slug)}" style="margin-top:22px">${ic('pencil')}Edit profile</button>` : ''}
      </div></div></div>`;
  }
  function drawGrid() {
    const ed = canEdit(pfSlug);
    const tags = [...new Set(pfItems.map(i => i.tag).filter(Boolean))];
    const filters = ['All', ...(pfItems.some(i => i.kind === 'video') ? ['Videos'] : []), ...(pfItems.some(i => i.kind === 'image') ? ['Images'] : []), ...tags];
    if (!pfItems.length) pfFilter = 'All'; else if (!filters.includes(pfFilter)) pfFilter = 'All';
    $('#pff').innerHTML = pfItems.length ? filters.map(f => `<button type="button" class="${f === pfFilter ? 'on' : ''}" aria-pressed="${f === pfFilter}" data-pf="${esc(f)}">${esc(f)}</button>`).join('') : '';
    const list = shown();
    const add = ed ? `<button type="button" class="wk addw" data-addw="${esc(pfSlug)}"><i>+</i><b>Add work</b><small>Picture or video</small></button>` : '';
    $('#pgrid').innerHTML = pfErr ? `<div class="card pemp"><h2 style="font-size:28px">Couldn't load this portfolio.</h2><p class="lead">Check your connection and try again.</p><button class="btn b" type="button" data-pfr>Try again</button></div>` : !pfItems.length && !ed
      ? `<div class="card pemp"><img class="cutc" src="${CCPop('suvcut')}" alt=""><h2 style="font-size:30px">Work coming soon.</h2><p class="lead">${esc(member(pfSlug).n)}'s projects will show up here.</p><a class="btn b" href="#request">${ic('send')}Request a custom</a></div>`
      : `<div class="pgrid">${add}${list.map((i, k) => card(i, k, ed)).join('')}</div>`;
  }
  const shown = () => pfItems.filter(i => pfFilter === 'All' || (pfFilter === 'Videos' && i.kind === 'video') || (pfFilter === 'Images' && i.kind === 'image') || i.tag === pfFilter);
  const card = (i, k, ed) => `<div class="wkw ${i.featured ? 'feat' : ''}" data-id="${esc(i.id)}"><button type="button" class="wk" data-wk="${k}" style="animation-delay:${Math.min(k, 12) * 50}ms" aria-label="Open ${esc(i.title)}">
      ${i.kind === 'video' ? `<video src="${vsrc(i.url)}" muted playsinline loop preload="metadata"></video><span class="pl">${ic('play')}Video</span>` : `<img src="${esc(i.url)}" alt="${esc(i.title)}" loading="lazy">`}
      ${i.featured ? `<span class="fbadge">${ic('star')}Featured</span>` : ''}
      <span class="cap"><span><b>${esc(i.title)}</b><small>${dateOf(i.createdAt)}</small></span>${i.tag ? `<span class="tg">${esc(i.tag)}</span>` : ''}</span></button>
      ${ed ? `<div class="wctl"><button type="button" class="ebtn ${i.featured ? 'on' : ''}" data-feat="${esc(i.id)}" aria-label="${i.featured ? 'Unfeature' : 'Feature'} ${esc(i.title)}">${ic('star')}</button><button type="button" class="ebtn" data-editw="${esc(i.id)}" aria-label="Edit ${esc(i.title)}">${ic('pencil')}</button><button type="button" class="ebtn red" data-delw="${esc(i.id)}" aria-label="Delete ${esc(i.title)}">${ic('trash')}</button></div>` : ''}</div>`;

  document.addEventListener('click', e => {
    const f = e.target.closest('[data-pf]'); if (f) { pfFilter = f.dataset.pf; drawGrid(); return; }
    if (e.target.closest('[data-pfr]')) return showMember(pfSlug);
    const w = e.target.closest('[data-wk]'); if (w) openLb(+w.dataset.wk);
  });
  // play video previews on hover (desktop)
  document.addEventListener('pointerover', e => { const v = e.target.closest('.wk')?.querySelector('video'); if (v && e.pointerType === 'mouse') v.play().catch(() => {}); });
  document.addEventListener('pointerout', e => { const w = e.target.closest('.wk'); if (w && !w.contains(e.relatedTarget)) { const v = w.querySelector('video'); if (v) v.pause(); } });

  // ---------------- lightbox
  let lbIdx = 0, lbLast = null, lbFrom = null;       // lbFrom: the list being browsed (null = this portfolio)
  const lbList = () => lbFrom || shown();
  const lb = document.createElement('div'); lb.id = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Viewer');
  document.body.append(lb);
  function openLb(k, from) { lbFrom = from || null; lbLast = document.activeElement; lbIdx = k; lb.classList.add('on'); document.body.style.overflow = 'hidden'; drawLb(); $('#lb .x')?.focus(); }
  function closeLb() { lb.classList.remove('on'); lb.innerHTML = ''; document.body.style.overflow = ''; lbLast?.focus?.(); }
  function drawLb() {
    const list = lbList(), i = list[lbIdx]; if (!i) return closeLb();
    lb.innerHTML = `<div class="lbt"><div><b>${esc(i.title)}</b><small> · ${esc(i.tag || (i.kind === 'video' ? 'Video' : 'Image'))} · ${dateOf(i.createdAt)}</small></div><button class="lbb x" type="button" aria-label="Close">${ic('x')}</button></div>
      <div class="lbm">${i.kind === 'video' ? `<video src="${esc(i.url)}" controls autoplay playsinline></video>` : `<img src="${esc(i.url)}" alt="${esc(i.title)}">`}
      ${list.length > 1 ? `<button class="lbb pv" type="button" aria-label="Previous">${ic('arrow')}</button><button class="lbb nx" type="button" aria-label="Next">${ic('arrow')}</button>` : ''}</div>
      <div class="lbd">${esc(i.desc || '')}${i.by ? `<div><a class="lby" href="#team-${esc(i.by.slug)}">By ${esc(i.by.n)}</a></div>` : ''}<div style="margin-top:6px;font-size:13px">${lbIdx + 1} / ${list.length}</div></div>`;
  }
  const step = d => { const n = lbList().length; lbIdx = (lbIdx + d + n) % n; drawLb(); };
  lb.addEventListener('click', e => {
    if (e.target.closest('.x') || e.target.closest('.lby') || e.target === lb || e.target.classList.contains('lbm')) closeLb();
    else if (e.target.closest('.pv')) step(-1); else if (e.target.closest('.nx')) step(1);
  });
  addEventListener('keydown', e => { if (!lb.classList.contains('on')) return; if (e.key === 'Escape') closeLb(); if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
  let sx = null; // swipe on phones
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (sx == null) return; const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 60 && lbList().length > 1) step(dx < 0 ? 1 : -1); sx = null; });

  // ================================================================ owner panel
  let owner = false, oState = { tab: 'team', slug: null, page: 'list', newId: null }, file = null, fileUrl = null;
  const own = () => $('#own');

  async function checkOwner() {
    if (!live()) { owner = false; return; }
    try { owner = (await api('/api/owner/me')).owner; } catch { owner = false; }
    drawOwnerChip();
  }
  function drawOwnerChip() {
    let a = $('#ownchip');
    if (owner && !a) { a = document.createElement('a'); a.id = 'ownchip'; a.href = '#owner'; a.className = 'btn sgn'; a.innerHTML = `${ic('key')}<span>Owner</span>`; $('#acct')?.before(a); }
    if (!owner && a) a.remove();
  }

  function ownerLogin() {
    own().innerHTML = `<div class="owl"><div class="ac">
      <div class="lk">${ic('key')}</div><h2>Owner panel</h2><p class="sub">Only for the Coastal Customs owners.</p>
      <form id="ol" novalidate>
        <div class="fld"><svg><use href="#i-mail"/></svg><input id="ol-e" type="email" autocomplete="username" autocapitalize="none" placeholder=" "><label for="ol-e">Owner email</label></div>
        <div class="fld"><svg><use href="#i-lock"/></svg><input id="ol-p" type="password" autocomplete="current-password" placeholder=" "><label for="ol-p">Password</label><button class="eye" type="button" id="ol-eye" aria-label="Show password"><svg><use href="#i-eye"/></svg></button></div>
        <div class="err" id="ol-err" role="alert"></div>
        <button class="btn b" type="submit" id="ol-go">${ic('key')}<span>Open owner panel</span></button>
        ${live() ? '' : '<p class="pvw">The owner panel needs your server, so it only works on your live site (free-wren.boxd.sh) — not in this preview.</p>'}
      </form></div></div>`;
    $('#ol-eye').onclick = () => { const p = $('#ol-p'), s = p.type === 'password'; p.type = s ? 'text' : 'password'; $('#ol-eye').innerHTML = ic(s ? 'eye-off' : 'eye'); };
    $('#ol').onsubmit = async e => {
      e.preventDefault();
      const err = $('#ol-err'), go = $('#ol-go');
      if (!live()) { err.textContent = 'Open your live site to use the owner panel.'; return; }
      const email = $('#ol-e').value.trim(), password = $('#ol-p').value;
      if (!email || !password) { err.textContent = 'Enter the owner email and password.'; return; }
      go.disabled = true; const old = go.innerHTML; go.innerHTML = '<span class="spin"></span>';
      try { await api('/api/owner/login', { method: 'POST', body: JSON.stringify({ email, password }) }); owner = true; drawOwnerChip(); $('#ol-p').value = ''; toast('Welcome back, owner'); drawOwner(); }
      catch (x) { err.textContent = x.message; const c = $('#own .ac'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
      finally { go.disabled = false; go.innerHTML = old; }
    };
  }

  async function drawOwner() {
    if (!owner) return ownerLogin();
    document.title = 'Owner panel · Coastal Customs';
    const tabs = `<div class="owh"><div><span class="badgeO">${ic('key')}Owner only</span><h1 style="margin-top:10px">Owner <span class="grad">panel.</span></h1></div><button class="btn" type="button" id="o-out">${ic('logout')}Sign out</button></div>
      <div class="otabs" role="tablist"><button type="button" role="tab" data-ot="team" class="${oState.tab === 'team' ? 'on' : ''}">${ic('users')}Team</button><button type="button" role="tab" data-ot="orders" class="${oState.tab === 'orders' ? 'on' : ''}">${ic('box')}Orders</button></div>
      <div id="obody"></div>`;
    own().innerHTML = tabs;
    $('#o-out').onclick = async () => { await api('/api/owner/logout', { method: 'POST', body: '{}' }).catch(() => {}); owner = false; drawOwnerChip(); toast('Signed out of the owner panel'); ownerLogin(); };
    if (oState.tab === 'orders') return drawOrders();
    if (oState.page === 'add' && oState.slug) return drawAdd();
    if (oState.slug) return drawManage();
    drawTeam();
  }

  async function drawTeam() {
    const body = $('#obody');
    body.innerHTML = `<div class="otm">${team().map(m => `<button type="button" class="otc" data-om="${m.slug}"><img src="${esc(m.img)}" alt=""><span><b>${esc(m.n)}</b><small id="cnt-${m.slug}">Portfolio</small></span><svg class="ic go2"><use href="#i-arrow"/></svg></button>`).join('')}</div>`;
    for (const m of team()) getItems(m.slug).then(it => { const c = $(`#cnt-${m.slug}`); if (c) c.textContent = `${it.length} item${it.length === 1 ? '' : 's'} in portfolio`; }).catch(() => {});
  }

  const crumbs = parts => `<nav class="crumb" aria-label="Breadcrumb">${parts.map((p, i) => i < parts.length - 1 ? `<button type="button" data-cr="${p[1]}">${esc(p[0])}</button><span class="sep">/</span>` : `<span>${esc(p[0])}</span>`).join('')}</nav>`;

  async function drawManage() {
    const m = member(oState.slug), body = $('#obody');
    body.innerHTML = crumbs([['Team', 'team'], [m.n, '']]) + `<div class="ogrid"><div class="oi" style="display:grid;place-items:center"><span class="spin" style="border-top-color:var(--cyan)"></span></div></div>`;
    let items = [];
    try { items = await getItems(m.slug); } catch (x) { toast(x.message); }
    body.innerHTML = crumbs([['Team', 'team'], [m.n, '']]) +
      `<div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:16px"><h2 style="font-size:34px">${esc(m.n)}'s portfolio</h2><a class="btn" href="#team-${m.slug}" target="_blank" rel="noopener">${ic('eye')}View public page</a></div>
      <div class="ogrid"><button type="button" class="add" id="o-add" aria-label="Add work to ${esc(m.n)}'s portfolio"><i>+</i>Add work</button>
      ${items.map(i => `<div class="oi ${i.id === oState.newId ? 'new' : ''}" data-oi="${i.id}">${i.kind === 'video' ? `<video src="${vsrc(i.url)}" muted playsinline preload="metadata"></video>` : `<img src="${esc(i.url)}" alt="" loading="lazy">`}
        <div class="t"><b title="${esc(i.title)}">${esc(i.title)}</b>${i.tag ? `<span class="tg" style="font-size:12px;font-weight:700;padding:3px 8px;border-radius:8px;background:rgba(62,230,255,.15);color:var(--hot)">${esc(i.tag)}</span>` : ''}</div>
        <button type="button" class="del" data-del="${i.id}" aria-label="Delete ${esc(i.title)}">${ic('trash')}</button></div>`).join('')}</div>`;
    oState.newId = null;
    $('#o-add').onclick = () => { oState.page = 'add'; file = null; drawAdd(); };
  }

  function drawAdd() {
    const m = member(oState.slug), body = $('#obody');
    body.innerHTML = crumbs([['Team', 'team'], [m.n, 'member'], ['Add work', '']]) + `<div class="upl">
      <div><input type="file" id="up-f" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" hidden>
        <div class="drop" id="drop" tabindex="0" role="button" aria-label="Choose a picture or video">
          <span class="di">${ic('upload')}</span><b style="font-size:20px">Drop a picture or video here</b><span style="color:var(--mute)">or tap to choose · JPG, PNG, WebP, GIF, MP4, MOV, WebM · up to 300 MB</span>
        </div></div>
      <form class="card uf" id="uf" novalidate>
        <h3 style="font-size:24px">Add to ${esc(m.n)}'s portfolio</h3>
        <label>Title<input id="up-t" maxlength="80" placeholder="e.g. Ice aura ability VFX" autocomplete="off"></label>
        <label>Category<select id="up-g">${TAGS.map(t => `<option>${t}</option>`).join('')}</select></label>
        <label>Description <small style="color:var(--mute);font-weight:400">(optional)</small><textarea id="up-d" maxlength="400" placeholder="What is it, what was it for?"></textarea></label>
        <div class="err" id="up-err" role="alert" style="color:#ff8fa0;min-height:20px"></div>
        <div id="up-pr" hidden><div class="prog"><i id="up-bar"></i></div><small style="color:var(--mute)" id="up-pct">Uploading…</small></div>
        <button class="btn b" type="submit" id="up-go">${ic('check')}Confirm</button>
        <button class="btn" type="button" data-cr="member">Cancel</button>
      </form></div>`;
    const inp = $('#up-f'), drop = $('#drop');
    const pick = f => {
      if (!f) return;
      if (!/^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/.test(f.type)) { $('#up-err').textContent = 'Use a JPG, PNG, WebP, GIF, MP4, MOV or WebM file.'; return; }
      if (f.size > 300 * 1024 * 1024) { $('#up-err').textContent = 'That file is over 300 MB.'; return; }
      file = f; $('#up-err').textContent = '';
      if (fileUrl) URL.revokeObjectURL(fileUrl); fileUrl = URL.createObjectURL(f);
      drop.innerHTML = (f.type.startsWith('video') ? `<video src="${fileUrl}" controls playsinline muted></video>` : `<img src="${fileUrl}" alt="Preview">`) + `<button class="btn chg" type="button" id="up-chg">Change</button>`;
      if (!$('#up-t').value) $('#up-t').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80);
    };
    drop.onclick = e => { if (e.target.closest('video')) return; inp.click(); };
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } };
    inp.onchange = () => pick(inp.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); pick(e.dataTransfer.files[0]); };
    $('#uf').onsubmit = e => {
      e.preventDefault();
      const title = $('#up-t').value.trim(), err = $('#up-err');
      if (!file) { err.textContent = 'Choose a picture or video first.'; return; }
      if (!title) { err.textContent = 'Give it a title.'; $('#up-t').focus(); return; }
      const go = $('#up-go'); go.disabled = true; $('#up-pr').hidden = false; err.textContent = '';
      const x = new XMLHttpRequest();                       // XHR so we can show upload progress
      x.open('POST', '/api/owner/portfolio');
      x.setRequestHeader('Content-Type', file.type); x.setRequestHeader('x-cc', '1');
      x.setRequestHeader('x-member', oState.slug); x.setRequestHeader('x-title', encodeURIComponent(title));
      x.setRequestHeader('x-tag', encodeURIComponent($('#up-g').value)); x.setRequestHeader('x-desc', encodeURIComponent($('#up-d').value.trim()));
      x.upload.onprogress = ev => { if (ev.lengthComputable) { const p = Math.round(ev.loaded / ev.total * 100); $('#up-bar').style.width = p + '%'; $('#up-pct').textContent = p < 100 ? `Uploading… ${p}%` : 'Saving…'; } };
      x.onload = () => {
        let b = {}; try { b = JSON.parse(x.responseText); } catch {}
        if (x.status === 200) { window.CCWork?.posted(b.item?.id); oState.newId = b.item?.id; oState.page = 'list'; file = null; drawManage(); }
        else { if (x.status === 401) { owner = false; drawOwnerChip(); return ownerLogin(); } err.textContent = b.error || 'Upload failed — try again.'; go.disabled = false; $('#up-pr').hidden = true; }
      };
      x.onerror = () => { err.textContent = 'Upload failed — check your connection and try again.'; go.disabled = false; $('#up-pr').hidden = true; };
      x.send(file);
    };
  }

  const STAT = { robux: 'Waiting for Robux', received: 'Order received', working: 'Working on it', polishing: 'Polishing up details', done: 'Done' };
  const FLOW = ['robux', 'received', 'working', 'polishing', 'done'];
  async function drawOrders() {
    const body = $('#obody');
    body.innerHTML = '<div class="olist"><div class="orow"><span class="spin" style="border-top-color:var(--cyan)"></span></div></div>';
    let orders = [];
    try { orders = (await api('/api/owner/orders')).orders; } catch (x) { if (x.status === 401) { owner = false; drawOwnerChip(); return ownerLogin(); } }
    body.innerHTML = !orders.length ? `<div class="card pemp"><img class="cutc" src="${CCPop('suvcut')}" alt=""><h2 style="font-size:28px">No orders yet.</h2><p class="lead">Paid and Robux orders show up here.</p></div>`
      : `<div class="olist">${orders.map(o => { const i = FLOW.indexOf(o.status), min = o.pay === 'robux' ? 0 : 1; return `<div class="orow">
        <div><span class="mono">${esc(o.id)}</span><b>${esc(o.itemName)}</b><small>${esc(o.discord)} · ${o.pay === 'robux' ? 'Robux' : esc(o.amount || o.price)} · ${dateOf(o.createdAt)}</small></div>
        <div><span class="spill" style="--pc:rgba(62,230,255,.14);--pt:var(--hot)">${esc(STAT[o.status] || o.status)}</span></div>
        <div class="ctl"><button class="btn" type="button" data-mvo="back" data-id="${esc(o.id)}" ${i <= min ? 'disabled' : ''}>⬅ Back</button><button class="btn b" type="button" data-mvo="go" data-id="${esc(o.id)}" ${o.status === 'done' ? 'disabled' : ''}>Go ➡</button><button class="btn" type="button" data-cpy="${esc(o.discord)} ${esc(o.id)}" aria-label="Copy Discord user and order ID">${ic('copy')}</button></div></div>`; }).join('')}</div>`;
  }

  document.addEventListener('click', async e => {
    if (!$('#own')?.contains(e.target)) return;
    const t = e.target.closest('[data-ot]'); if (t) { oState = { tab: t.dataset.ot, slug: null, page: 'list' }; return drawOwner(); }
    const om = e.target.closest('[data-om]'); if (om) { oState.slug = om.dataset.om; oState.page = 'list'; return drawManage(); }
    const cr = e.target.closest('[data-cr]');
    if (cr) { if (cr.dataset.cr === 'team') { oState.slug = null; oState.page = 'list'; drawTeam(); } else { oState.page = 'list'; drawManage(); } return; }
    const del = e.target.closest('[data-del]');
    if (del) {
      const card = del.closest('.oi'); if (card.querySelector('.cf')) return;
      card.insertAdjacentHTML('beforeend', `<div class="cf"><b>Delete this from the portfolio?</b><div><button class="btn red" type="button" data-yes="${del.dataset.del}">Delete</button><button class="btn" type="button" data-no>Keep</button></div></div>`);
      return;
    }
    const no = e.target.closest('[data-no]'); if (no) { no.closest('.cf').remove(); return; }
    const yes = e.target.closest('[data-yes]');
    if (yes) { yes.disabled = true; try { await api(`/api/owner/portfolio/${yes.dataset.yes}`, { method: 'DELETE' }); toast('Deleted'); window.CCWork?.load(); drawManage(); } catch (x) { toast(x.message); yes.disabled = false; } return; }
    const mv = e.target.closest('[data-mvo]');
    if (mv) { mv.disabled = true; try { await api(`/api/owner/orders/${mv.dataset.id}/${mv.dataset.mvo}`, { method: 'POST', body: '{}' }); drawOrders(); } catch (x) { toast(x.message); mv.disabled = false; } return; }
    const cp = e.target.closest('[data-cpy]'); if (cp && window.CC) CC.copy(cp.dataset.cpy, 'Copied Discord user + order ID');
  });

  // ================================================================ routing hooks
  addEventListener('cc:view', e => {
    const h = location.hash.slice(1);
    if (e.detail === 'member') showMember(h.replace(/^team-/, ''));
    if (e.detail === 'team') drawTeamGrid();
    if (e.detail === 'owner') { if (live()) checkOwner().then(drawOwner); else ownerLogin(); }
  });
  window.CCTeam = {
    showMember, drawTeamGrid, loadTeam, member, getItems, api, openLb,
    get slug() { return pfSlug; }, get items() { return pfItems; }, ready: () => teamReady,
    refresh() { drawTeamGrid(); if (location.hash.startsWith('#team-') && pfSlug) showMember(pfSlug, true); },
  };
  // Boot: wait for app.js to learn whether the server is there.
  const boot = () => {
    if (!window.CC || window.CC.ready !== true) return setTimeout(boot, 80);
    loadTeam();
    checkOwner().then(() => { const h = location.hash.slice(1); if (/^team-/.test(h)) showMember(h.slice(5)); if (h === 'owner') live() ? drawOwner() : ownerLogin(); });
  };
  boot();
})();
