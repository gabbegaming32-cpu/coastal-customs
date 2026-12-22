// Coastal Customs — hidden edit mode.
// Secret ways in: long-press the Coastal Customs logo (top or bottom of the page), tap it 5 times fast,
// or on a computer just type "edit" anywhere. A PIN pad slides up.
//   • Member PIN → edit your own profile + portfolio.
//   • Owner PIN  → edit everyone, add / remove / reorder team members, reset PINs.
(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
  const live = () => !!(window.CC && CC.live);
  const toast = m => window.CC?.toast(m);
  const T = () => window.CCTeam;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const TAGS = ['VFX', 'SFX', 'Model', 'Cutscene', 'Animation', 'Scripting', 'Livery', 'GFX', 'Other'];
  const RANKS = ['Owner', 'Co-owner', 'Team'];
  let edit = null;                       // { scope: 'owner' | 'member', slug }

  const api = (path, opts = {}) => T().api(path, opts).catch(e => { if (e.status === 401 && edit && !path.endsWith('/unlock')) relock(); throw e; });
  window.CCEdit = {
    get scope() { return edit?.scope; },
    can: slug => !!edit && (edit.scope === 'owner' || edit.slug === slug),
  };

  // ================================================================ secret triggers
  let taps = [], pressT = null, typed = '';
  const isTrigger = el => !el?.closest?.('.cam') && el?.closest?.('.brand img, .ft .brand, .pfp');
  document.addEventListener('pointerdown', e => {
    if (!isTrigger(e.target)) return;
    pressT = setTimeout(() => { pressT = null; openPin(); }, 750);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => document.addEventListener(t, () => { clearTimeout(pressT); pressT = null; }, true));
  document.addEventListener('click', e => {
    if (!isTrigger(e.target)) return;
    const now = Date.now(); taps = taps.filter(t => now - t < 3500); taps.push(now);
    if (taps.length >= 5) { taps = []; e.preventDefault(); openPin(); }
  }, true);
  document.addEventListener('contextmenu', e => { if (isTrigger(e.target)) e.preventDefault(); });
  addEventListener('keydown', e => {
    if (e.target.closest('input,textarea,select,[contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    typed = (typed + e.key.toLowerCase()).slice(-4);
    if (typed === 'edit') { typed = ''; openPin(); }
  });

  // ================================================================ PIN pad
  const pin = document.createElement('div'); pin.id = 'pin'; pin.setAttribute('role', 'dialog'); pin.setAttribute('aria-modal', 'true'); pin.setAttribute('aria-label', 'Enter PIN');
  pin.innerHTML = `<div class="pbg"><i></i><i></i><i></i></div>
    <button class="lbb px" type="button" aria-label="Close">${ic('x')}</button>
    <div class="pcore">
      <div class="plock" id="plock"><svg viewBox="0 0 64 64" aria-hidden="true"><path class="shk" d="M20 28V20a12 12 0 0 1 24 0v8" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><rect x="12" y="28" width="40" height="28" rx="8" fill="currentColor"/><circle cx="32" cy="42" r="4" fill="#04122e"/></svg></div>
      <h2 id="ptitle">Enter PIN</h2><p class="psub" id="psub">Unlock edit mode</p>
      <div class="pdots" id="pdots">${'<i></i>'.repeat(6)}</div>
      <div class="perr" id="perr" role="alert"></div>
      <div class="pkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button type="button" data-k="${n}">${n}<small>${['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ'][n - 1]}</small></button>`).join('')}
        <span></span><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Delete">${ic('back')}</button></div>
    </div>`;
  document.body.append(pin);
  let code = '', busy = false, pinLast = null;

  function openPin() {
    if (edit) { toast(edit.scope === 'owner' ? 'Owner edit mode is already on' : `You're already editing, ${T()?.member(edit.slug)?.n || ''}`); return; }
    pinLast = document.activeElement;
    code = ''; busy = false; dots(); $('#perr').textContent = ''; pin.classList.remove('ok', 'bad');
    $('#ptitle').textContent = 'Enter PIN'; $('#psub').textContent = 'Unlock edit mode';
    pin.classList.add('on'); document.body.style.overflow = 'hidden';
    navigator.vibrate?.(10);
    setTimeout(() => pin.querySelector('[data-k="5"]').focus(), 50);
  }
  function closePin() { pin.classList.remove('on', 'ok', 'bad'); document.body.style.overflow = ''; pinLast?.focus?.(); }
  function dots() { $$('#pdots i').forEach((d, i) => d.classList.toggle('on', i < code.length)); }
  function press(k) {
    if (busy) return;
    if (k === 'del') code = code.slice(0, -1);
    else if (code.length < 6) code += k;
    $('#perr').textContent = ''; pin.classList.remove('bad'); dots();
    navigator.vibrate?.(5);
    if (code.length === 6) submit();
  }
  async function submit() {
    busy = true;
    if (!live()) { fail('Edit mode works on your live site (it needs your server).'); return; }
    try {
      const r = await api('/api/edit/unlock', { method: 'POST', body: JSON.stringify({ pin: code }) });
      edit = r.edit; success();
    } catch (x) { fail(x.status === 429 ? x.message : 'Wrong PIN'); }
  }
  function fail(msg) {
    pin.classList.remove('bad'); void pin.offsetWidth; pin.classList.add('bad');
    navigator.vibrate?.([40, 40, 40]);
    $('#perr').textContent = msg;
    setTimeout(() => { code = ''; dots(); busy = false; }, 650);
  }
  function success() {
    pin.classList.add('ok'); navigator.vibrate?.(30);
    const who = edit.scope === 'owner' ? null : T().member(edit.slug);
    $('#ptitle').textContent = 'Unlocked';
    $('#psub').textContent = who ? `Editing as ${who.n}` : 'Owner edit mode';
    setTimeout(() => {
      closePin(); enter();
      const target = edit.scope === 'owner' ? 'team' : `team-${edit.slug}`;
      if (location.hash.slice(1) !== target) location.hash = target; else T().refresh();
      toast(who ? `Edit mode on — you can edit your profile, ${who.n}` : 'Owner edit mode on');
    }, calm ? 200 : 900);
  }
  pin.addEventListener('click', e => {
    const k = e.target.closest('[data-k]'); if (k) return press(k.dataset.k);
    if (e.target.closest('.px')) closePin();
  });
  addEventListener('keydown', e => {
    if (!pin.classList.contains('on')) return;
    if (/^\d$/.test(e.key)) { press(e.key); e.preventDefault(); }
    else if (e.key === 'Backspace') { press('del'); e.preventDefault(); }
    else if (e.key === 'Escape') closePin();
  });

  // ================================================================ edit mode on / off + dock
  const dock = document.createElement('div'); dock.id = 'dock'; dock.setAttribute('role', 'toolbar'); dock.setAttribute('aria-label', 'Edit mode');
  document.body.append(dock);
  function enter() { document.body.classList.add('editing'); drawDock(); T()?.refresh(); }
  function drawDock() {
    if (!edit) { dock.classList.remove('on'); return; }
    const m = edit.scope === 'member' ? T().member(edit.slug) : null;
    const onOwn = edit.scope === 'member' ? location.hash === `#team-${edit.slug}` : location.hash.startsWith('#team-');
    const slug = edit.scope === 'member' ? edit.slug : (location.hash.startsWith('#team-') ? location.hash.slice(6) : null);
    dock.innerHTML = `<span class="dav">${m ? `<img src="${esc(m.img)}" alt="">` : ic('key')}</span>
      <span class="dtx"><b>${m ? `Editing as ${esc(m.n)}` : 'Owner edit mode'}</b><small><i></i>Changes go live instantly</small></span>
      ${slug && onOwn ? `<button class="dbtn" type="button" data-prof="${esc(slug)}">${ic('user')}<span>Profile</span></button><button class="dbtn" type="button" data-addw="${esc(slug)}">${ic('upload')}<span>Add work</span></button>`
        : edit.scope === 'member' ? `<a class="dbtn" href="#team-${esc(edit.slug)}">${ic('user')}<span>My page</span></a>` : `<a class="dbtn" href="#team">${ic('users')}<span>Team</span></a>`}
      <button class="dbtn dok" type="button" id="d-done">${ic('check')}<span>Done</span></button>`;
    dock.classList.add('on');
  }
  addEventListener('hashchange', () => setTimeout(drawDock, 450));
  dock.addEventListener('click', async e => {
    if (!e.target.closest('#d-done')) return;
    await api('/api/edit/lock', { method: 'POST', body: '{}' }).catch(() => {});
    edit = null; document.body.classList.remove('editing'); drawDock(); T()?.refresh(); toast('Edit mode off — locked');
  });

  // ================================================================ drawer (side sheet) + modal helpers
  const dr = document.createElement('div'); dr.id = 'drawer'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-modal', 'true');
  dr.innerHTML = '<div class="dsh"></div>'; document.body.append(dr);
  let drLast = null;
  function openDrawer(html, label) {
    drLast = document.activeElement; dr.setAttribute('aria-label', label);
    dr.querySelector('.dsh').innerHTML = `<div class="dhd"><h2>${esc(label)}</h2><button class="lbb dx" type="button" aria-label="Close">${ic('x')}</button></div><div class="dbd">${html}</div>`;
    dr.classList.add('on'); document.body.style.overflow = 'hidden';
    setTimeout(() => dr.querySelector('input,textarea,select,button:not(.dx)')?.focus(), 80);
  }
  function closeDrawer() { dr.classList.remove('on'); document.body.style.overflow = ''; drLast?.focus?.(); }
  dr.addEventListener('click', e => { if (e.target === dr || e.target.closest('.dx') || e.target.closest('[data-cancel]')) closeDrawer(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && dr.classList.contains('on') && !$('#crop.on')) closeDrawer(); });

  function confirmBox(title, text, yes = 'Delete') {
    return new Promise(res => {
      const m = document.createElement('div'); m.className = 'cbox on'; m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true');
      m.innerHTML = `<div class="cbi"><span class="cbic">${ic('trash')}</span><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="cta" style="justify-content:center"><button class="btn" type="button" data-n>Cancel</button><button class="btn red" type="button" data-y>${esc(yes)}</button></div></div>`;
      document.body.append(m); m.querySelector('[data-n]').focus();
      const done = v => { m.remove(); res(v); };
      m.addEventListener('click', e => { if (e.target.closest('[data-y]')) done(true); else if (e.target.closest('[data-n]') || e.target === m) done(false); });
      m.addEventListener('keydown', e => { if (e.key === 'Escape') done(false); });
    });
  }
  function showPin(name, p) {
    const m = document.createElement('div'); m.className = 'cbox on'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true');
    m.innerHTML = `<div class="cbi"><span class="cbic ok">${ic('key')}</span><h3>${esc(name)}'s PIN</h3>
      <div class="bigpin">${p.split('').map((d, i) => `<span style="animation-delay:${i * 70}ms">${d}</span>`).join('')}</div>
      <p>Give this to ${esc(name)} privately. It's only shown now — you can make a new one any time from the Team page.</p>
      <div class="cta" style="justify-content:center"><button class="btn" type="button" data-cp>${ic('copy')}Copy PIN</button><button class="btn b" type="button" data-y>Got it</button></div></div>`;
    document.body.append(m); m.querySelector('[data-y]').focus();
    m.addEventListener('click', e => { if (e.target.closest('[data-cp]')) CC.copy(p, 'PIN copied'); if (e.target.closest('[data-y]')) m.remove(); });
  }

  // ================================================================ photo cropper (square, drag + zoom)
  const crop = document.createElement('div'); crop.id = 'crop'; crop.setAttribute('role', 'dialog'); crop.setAttribute('aria-modal', 'true'); crop.setAttribute('aria-label', 'Crop photo');
  crop.innerHTML = `<div class="cpi"><h3>Position your photo</h3><p style="color:var(--mute);margin:0 0 14px">Drag to move · slide to zoom</p>
    <div class="cvp" id="cvp"><img id="cimg" alt="" draggable="false"><span class="cring"></span></div>
    <label class="czm">${ic('search')}<input type="range" id="czoom" min="1" max="3" step="0.01" value="1" aria-label="Zoom"></label>
    <div class="cta" style="justify-content:center"><button class="btn" type="button" data-cc>Cancel</button><button class="btn b" type="button" data-cok>${ic('check')}Use photo</button></div></div>`;
  document.body.append(crop);
  function cropImage(file) {
    return new Promise(resolve => {
      const img = $('#cimg'), vp = $('#cvp'), url = URL.createObjectURL(file);
      let z = 1, x = 0, y = 0, base = 1, drag = null;
      const S = () => vp.clientWidth;
      const clamp = () => { const w = img.naturalWidth * base * z, h = img.naturalHeight * base * z, s = S(); x = Math.min(0, Math.max(s - w, x)); y = Math.min(0, Math.max(s - h, y)); };
      const draw = () => { clamp(); img.style.width = img.naturalWidth * base * z + 'px'; img.style.transform = `translate(${x}px,${y}px)`; };
      img.onload = () => { base = S() / Math.min(img.naturalWidth, img.naturalHeight); z = 1; $('#czoom').value = 1; x = (S() - img.naturalWidth * base) / 2; y = (S() - img.naturalHeight * base) / 2; draw(); };
      img.src = url; crop.classList.add('on');
      $('#czoom').oninput = e => { const s = S(), cx = (s / 2 - x) / z, cy = (s / 2 - y) / z; z = +e.target.value; x = s / 2 - cx * z; y = s / 2 - cy * z; draw(); };
      vp.onpointerdown = e => { drag = { sx: e.clientX - x, sy: e.clientY - y }; vp.setPointerCapture(e.pointerId); };
      vp.onpointermove = e => { if (!drag) return; x = e.clientX - drag.sx; y = e.clientY - drag.sy; draw(); };
      vp.onpointerup = vp.onpointercancel = () => { drag = null; };
      const finish = ok => {
        const size = S(), sc = base * z;               // measure BEFORE hiding the cropper
        crop.classList.remove('on'); crop.onclick = null;
        if (!ok) { URL.revokeObjectURL(url); return resolve(null); }
        const out = document.createElement('canvas'); out.width = out.height = 640;
        const g = out.getContext('2d'); g.imageSmoothingQuality = 'high';
        g.fillStyle = '#04122e'; g.fillRect(0, 0, 640, 640);
        g.drawImage(img, -x / sc, -y / sc, size / sc, size / sc, 0, 0, 640, 640);
        URL.revokeObjectURL(url);
        out.toBlob(b => resolve(b), 'image/jpeg', 0.9);
      };
      crop.onclick = e => { if (e.target.closest('[data-cok]')) finish(true); else if (e.target.closest('[data-cc]')) finish(false); };
    });
  }
  async function pickPhoto() {
    const f = await new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/jpeg,image/png,image/webp'; i.onchange = () => r(i.files[0] || null); i.click(); });
    if (!f) return null;
    if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Use a JPG, PNG or WebP picture'); return null; }
    return cropImage(f);
  }
  const putPhoto = (slug, blob) => fetch(`/api/edit/member/${encodeURIComponent(slug)}/photo`, { method: 'POST', body: blob, headers: { 'Content-Type': 'image/jpeg', 'x-cc': '1' } })
    .then(async r => { const b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error || 'Upload failed'); return b.member; });

  // ================================================================ forms
  const chipsField = (id, list) => `<div class="chips" id="${id}">${list.map(s => `<span class="chp">${esc(s)}<button type="button" aria-label="Remove ${esc(s)}">×</button></span>`).join('')}<input placeholder="Add a skill + Enter" maxlength="24" aria-label="Add a skill"></div>`;
  const chipsVal = id => $$(`#${id} .chp`).map(c => c.firstChild.textContent);
  function bindChips(id, onChange) {
    const box = $(`#${id}`), inp = box.querySelector('input');
    const add = () => { const v = inp.value.trim().replace(/,$/, ''); if (!v || chipsVal(id).length >= 12 || chipsVal(id).includes(v)) { inp.value = ''; return; } inp.insertAdjacentHTML('beforebegin', `<span class="chp">${esc(v)}<button type="button" aria-label="Remove ${esc(v)}">×</button></span>`); inp.value = ''; onChange?.(); };
    inp.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(); } else if (e.key === 'Backspace' && !inp.value) { box.querySelectorAll('.chp').forEach((c, i, a) => i === a.length - 1 && c.remove()); onChange?.(); } });
    inp.addEventListener('blur', add);
    box.addEventListener('click', e => { if (e.target.closest('.chp button')) { e.target.closest('.chp').remove(); onChange?.(); } else inp.focus(); });
  }

  // ---- profile
  function profileForm(slug) {
    const m = T().member(slug), owner = edit.scope === 'owner';
    openDrawer(`<form id="pfm" class="dform" novalidate>
      <div class="dphoto"><img id="dp-img" src="${esc(m.img)}" alt=""><button class="btn" type="button" id="dp-ph">${ic('camera')}Change photo</button></div>
      <label>Name<input id="dp-n" value="${esc(m.n)}" maxlength="24" autocomplete="off"></label>
      <label>Title<input id="dp-r" value="${esc(m.role)}" maxlength="60" placeholder="e.g. VFX artist & animator"></label>
      ${owner ? `<label>Rank<select id="dp-k">${RANKS.map(r => `<option ${r === m.r ? 'selected' : ''}>${r}</option>`).join('')}</select></label>` : ''}
      <label>Skills${chipsField('dp-s', m.sk)}</label>
      <label>Bio <small class="cnt" id="dp-bc">${(m.bio || '').length}/600</small><textarea id="dp-b" maxlength="600" placeholder="A few lines about you and what you make">${esc(m.bio || '')}</textarea></label>
      <div class="err" id="dp-err" role="alert"></div>
      <div class="dact"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn b" type="submit" id="dp-go">${ic('check')}Save profile</button></div></form>`, `Edit ${m.n}'s profile`);
    // live preview on the page while typing
    const pv = () => { const n = $('#pf-n'), r = $('#pf-r'), b = $('#pf-b'), s = $('#pf-s'); if (n) n.textContent = ($('#dp-n').value.trim() || m.n) + '.'; if (r) r.textContent = $('#dp-r').value; if (b) { b.textContent = $('#dp-b').value; b.hidden = !$('#dp-b').value.trim(); } if (s) s.innerHTML = chipsVal('dp-s').map(x => `<span>${esc(x)}</span>`).join(''); $('#dp-bc').textContent = `${$('#dp-b').value.length}/600`; };
    ['#dp-n', '#dp-r', '#dp-b'].forEach(s => $(s).addEventListener('input', pv));
    bindChips('dp-s', pv);
    $('#dp-ph').onclick = async () => {
      const blob = await pickPhoto(); if (!blob) return;
      const b = $('#dp-ph'); b.disabled = true; b.innerHTML = '<span class="spin"></span>';
      try { const mem = await putPhoto(slug, blob); Object.assign(m, mem); $('#dp-img').src = mem.img; $$('.pfp img').forEach(i => i.src = mem.img); toast('Photo updated'); drawDock(); }
      catch (x) { toast(x.message); } finally { b.disabled = false; b.innerHTML = `${ic('camera')}Change photo`; }
    };
    $('#pfm').onsubmit = async e => {
      e.preventDefault();
      const body = { n: $('#dp-n').value.trim(), role: $('#dp-r').value.trim(), sk: chipsVal('dp-s'), bio: $('#dp-b').value.trim() };
      if (owner) body.r = $('#dp-k').value;
      if (!body.n) { $('#dp-err').textContent = 'Name can’t be empty.'; return; }
      const go = $('#dp-go'); go.disabled = true;
      try { const r = await api(`/api/edit/member/${slug}`, { method: 'PATCH', body: JSON.stringify(body) }); Object.assign(m, r.member); closeDrawer(); toast('Profile saved'); T().refresh(); drawDock(); }
      catch (x) { $('#dp-err').textContent = x.message; } finally { go.disabled = false; }
    };
  }

  // ---- add work
  function addWork(slug) {
    const m = T().member(slug);
    openDrawer(`<form id="awf" class="dform" novalidate>
      <input type="file" id="aw-f" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime" hidden>
      <div class="drop" id="aw-drop" tabindex="0" role="button" aria-label="Choose a picture or video" style="min-height:240px"><span class="di">${ic('upload')}</span><b style="font-size:18px">Drop a picture or video</b><span style="color:var(--mute);font-size:14px">or tap to choose · up to 300 MB</span></div>
      <label>Title<input id="aw-t" maxlength="80" placeholder="e.g. Ice aura ability VFX" autocomplete="off"></label>
      <label>Category<select id="aw-g">${TAGS.map(t => `<option>${t}</option>`).join('')}</select></label>
      <label>Description <small style="color:var(--mute);font-weight:400">(optional)</small><textarea id="aw-d" maxlength="400" placeholder="What is it, what was it for?"></textarea></label>
      <label class="tgl"><input type="checkbox" id="aw-ft"><span class="sw"></span>Feature it at the top</label>
      <div class="err" id="aw-err" role="alert"></div>
      <div id="aw-pr" hidden><div class="prog"><i id="aw-bar"></i></div><small style="color:var(--mute)" id="aw-pct">Uploading…</small></div>
      <div class="dact"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn b" type="submit" id="aw-go">${ic('check')}Confirm</button></div></form>`, `Add to ${m.n}'s portfolio`);
    let file = null, url = null;
    const drop = $('#aw-drop'), inp = $('#aw-f');
    const pick = f => {
      if (!f) return;
      if (!/^(image\/(jpeg|png|webp|gif)|video\/(mp4|webm|quicktime))$/.test(f.type)) { $('#aw-err').textContent = 'Use a JPG, PNG, WebP, GIF, MP4, MOV or WebM file.'; return; }
      if (f.size > 300 * 1024 * 1024) { $('#aw-err').textContent = 'That file is over 300 MB.'; return; }
      file = f; $('#aw-err').textContent = ''; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f);
      drop.innerHTML = (f.type.startsWith('video') ? `<video src="${url}" controls playsinline muted></video>` : `<img src="${url}" alt="Preview">`) + `<button class="btn chg" type="button">Change</button>`;
      if (!$('#aw-t').value) $('#aw-t').value = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80);
    };
    drop.onclick = e => { if (!e.target.closest('video')) inp.click(); };
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inp.click(); } };
    inp.onchange = () => pick(inp.files[0]);
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); pick(e.dataTransfer.files[0]); };
    $('#awf').onsubmit = e => {
      e.preventDefault();
      const title = $('#aw-t').value.trim(), err = $('#aw-err');
      if (!file) { err.textContent = 'Choose a picture or video first.'; return; }
      if (!title) { err.textContent = 'Give it a title.'; $('#aw-t').focus(); return; }
      const go = $('#aw-go'); go.disabled = true; $('#aw-pr').hidden = false; err.textContent = '';
      const x = new XMLHttpRequest();
      x.open('POST', '/api/edit/portfolio');
      x.setRequestHeader('Content-Type', file.type); x.setRequestHeader('x-cc', '1');
      x.setRequestHeader('x-member', slug); x.setRequestHeader('x-title', encodeURIComponent(title));
      x.setRequestHeader('x-tag', encodeURIComponent($('#aw-g').value)); x.setRequestHeader('x-desc', encodeURIComponent($('#aw-d').value.trim()));
      x.upload.onprogress = ev => { if (ev.lengthComputable) { const p = Math.round(ev.loaded / ev.total * 100); $('#aw-bar').style.width = p + '%'; $('#aw-pct').textContent = p < 100 ? `Uploading… ${p}%` : 'Saving…'; } };
      x.onload = async () => {
        let b = {}; try { b = JSON.parse(x.responseText); } catch {}
        if (x.status === 200) {
          if ($('#aw-ft').checked) await api(`/api/edit/portfolio/${b.item.id}`, { method: 'PATCH', body: JSON.stringify({ featured: true }) }).catch(() => {});
          closeDrawer(); window.CCWork ? CCWork.posted(b.item.id) : toast('Added to the portfolio'); await T().showMember(slug, true);
          const el = $(`.wkw[data-id="${b.item.id}"]`); el?.classList.add('fresh'); el?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
        } else { if (x.status === 401) return relock(); err.textContent = b.error || 'Upload failed — try again.'; go.disabled = false; $('#aw-pr').hidden = true; }
      };
      x.onerror = () => { err.textContent = 'Upload failed — check your connection and try again.'; go.disabled = false; $('#aw-pr').hidden = true; };
      x.send(file);
    };
  }

  // ---- edit a work item
  function editWork(id) {
    const it = T().items.find(i => i.id === id); if (!it) return;
    openDrawer(`<form id="ewf" class="dform" novalidate>
      <div class="dprev">${it.kind === 'video' ? `<video src="${esc(it.url)}#t=0.1" muted playsinline controls preload="metadata"></video>` : `<img src="${esc(it.url)}" alt="">`}</div>
      <label>Title<input id="ew-t" value="${esc(it.title)}" maxlength="80"></label>
      <label>Category<select id="ew-g">${TAGS.map(t => `<option ${t === it.tag ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Description<textarea id="ew-d" maxlength="400">${esc(it.desc || '')}</textarea></label>
      <label class="tgl"><input type="checkbox" id="ew-ft" ${it.featured ? 'checked' : ''}><span class="sw"></span>Feature it at the top</label>
      <div class="err" id="ew-err" role="alert"></div>
      <div class="dact"><button class="btn red" type="button" id="ew-del">${ic('trash')}Delete</button><button class="btn b" type="submit" id="ew-go">${ic('check')}Save</button></div></form>`, 'Edit work');
    $('#ewf').onsubmit = async e => {
      e.preventDefault();
      const title = $('#ew-t').value.trim(); if (!title) { $('#ew-err').textContent = 'Give it a title.'; return; }
      try { await api(`/api/edit/portfolio/${id}`, { method: 'PATCH', body: JSON.stringify({ title, tag: $('#ew-g').value, desc: $('#ew-d').value.trim(), featured: $('#ew-ft').checked }) }); closeDrawer(); toast('Saved'); T().showMember(T().slug, true); }
      catch (x) { $('#ew-err').textContent = x.message; }
    };
    $('#ew-del').onclick = async () => { closeDrawer(); delWork(id); };
  }
  async function delWork(id) {
    const it = T().items.find(i => i.id === id); if (!it) return;
    if (!(await confirmBox('Delete this?', `“${it.title}” will be removed from the portfolio for good.`))) return;
    const el = $(`.wkw[data-id="${id}"]`); el?.classList.add('gone');
    try { await api(`/api/edit/portfolio/${id}`, { method: 'DELETE' }); toast('Deleted'); setTimeout(() => T().showMember(T().slug, true), 300); }
    catch (x) { el?.classList.remove('gone'); toast(x.message); }
  }

  // ---- team (owner)
  function addMemberForm() {
    let photo = null;
    openDrawer(`<form id="amf" class="dform" novalidate>
      <div class="dphoto"><img id="am-img" src="logo.png" alt=""><button class="btn" type="button" id="am-ph">${ic('camera')}Add photo</button></div>
      <label>Name<input id="am-n" maxlength="24" placeholder="Their creator name" autocomplete="off"></label>
      <label>Title<input id="am-r" maxlength="60" placeholder="e.g. Scripter"></label>
      <label>Rank<select id="am-k">${RANKS.map(r => `<option ${r === 'Team' ? 'selected' : ''}>${r}</option>`).join('')}</select></label>
      <label>Skills${chipsField('am-s', [])}</label>
      <label>Bio <small style="color:var(--mute);font-weight:400">(optional)</small><textarea id="am-b" maxlength="600"></textarea></label>
      <div class="err" id="am-err" role="alert"></div>
      <div class="dact"><button class="btn" type="button" data-cancel>Cancel</button><button class="btn b" type="submit" id="am-go">${ic('check')}Add to team</button></div></form>`, 'Add a team member');
    bindChips('am-s');
    $('#am-ph').onclick = async () => { const b = await pickPhoto(); if (b) { photo = b; $('#am-img').src = URL.createObjectURL(b); } };
    $('#amf').onsubmit = async e => {
      e.preventDefault();
      const n = $('#am-n').value.trim(); if (!n) { $('#am-err').textContent = 'Give them a name.'; return; }
      const go = $('#am-go'); go.disabled = true;
      try {
        const r = await api('/api/edit/team', { method: 'POST', body: JSON.stringify({ n, role: $('#am-r').value.trim(), r: $('#am-k').value, sk: chipsVal('am-s'), bio: $('#am-b').value.trim() }) });
        if (photo) await putPhoto(r.member.slug, photo).catch(() => toast('Member added, but the photo didn’t upload'));
        closeDrawer(); await T().loadTeam(); showPin(r.member.n, r.pin);
      } catch (x) { $('#am-err').textContent = x.message; go.disabled = false; }
    };
  }

  // ================================================================ clicks on edit controls
  document.addEventListener('click', async e => {
    if (!edit) return;
    const t = e.target;
    const q = s => t.closest(s);
    let el;
    if ((el = q('[data-prof]'))) return profileForm(el.dataset.prof);
    if ((el = q('[data-addw]'))) return addWork(el.dataset.addw);
    if ((el = q('[data-photo]'))) { e.preventDefault(); const slug = el.dataset.photo; const b = await pickPhoto(); if (!b) return; try { const mem = await putPhoto(slug, b); Object.assign(T().member(slug), mem); toast('Photo updated'); T().refresh(); drawDock(); } catch (x) { toast(x.message); } return; }
    if ((el = q('[data-editw]'))) { e.stopPropagation(); return editWork(el.dataset.editw); }
    if ((el = q('[data-delw]'))) { e.stopPropagation(); return delWork(el.dataset.delw); }
    if ((el = q('[data-feat]'))) { e.stopPropagation(); const it = T().items.find(i => i.id === el.dataset.feat); try { await api(`/api/edit/portfolio/${it.id}`, { method: 'PATCH', body: JSON.stringify({ featured: !it.featured }) }); toast(it.featured ? 'Unfeatured' : 'Featured at the top'); T().showMember(T().slug, true); } catch (x) { toast(x.message); } return; }
    if (q('#add-member')) return addMemberForm();
    if ((el = q('[data-mvm]'))) { try { await api(`/api/edit/member/${el.dataset.s}/move`, { method: 'POST', body: JSON.stringify({ dir: el.dataset.mvm }) }); T().loadTeam(); } catch (x) { toast(x.message); } return; }
    if ((el = q('[data-rpin]'))) {
      const m = T().member(el.dataset.rpin);
      if (!(await confirmBox(`New PIN for ${m.n}?`, 'Their old PIN stops working right away.', 'Make new PIN'))) return;
      try { const r = await api(`/api/edit/member/${m.slug}/pin`, { method: 'POST', body: '{}' }); showPin(m.n, r.pin); } catch (x) { toast(x.message); } return;
    }
    if ((el = q('[data-rmm]'))) {
      const m = T().member(el.dataset.rmm);
      if (!(await confirmBox(`Remove ${m.n}?`, `${m.n} and everything in their portfolio will be deleted. This can’t be undone.`, 'Remove'))) return;
      try { await api(`/api/edit/member/${m.slug}`, { method: 'DELETE' }); toast(`${m.n} removed`); T().loadTeam(); } catch (x) { toast(x.message); } return;
    }
  });
  // make the edit card buttons inside links not follow the link
  document.addEventListener('click', e => { if (edit && e.target.closest('.mem .cam')) e.preventDefault(); }, true);

  function relock() { edit = null; document.body.classList.remove('editing'); drawDock(); closeDrawer(); T()?.refresh(); toast('Edit mode timed out — enter your PIN again'); }

  // ================================================================ boot
  const boot = async () => {
    if (!window.CC?.ready || !T()) return setTimeout(boot, 80);
    if (!live()) return;
    try { edit = (await api('/api/edit/me')).edit; } catch { edit = null; }
    await T().ready();
    if (edit) enter();
  };
  boot();
})();
