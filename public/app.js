// Coastal Customs — accounts, order tracking and checkout.
// Talks to server.js. When there's no server (the claude.ai preview), it switches to
// a clearly-labelled preview mode that keeps everything in this browser only.
(() => {
  const DISC = 'https://discord.gg/coastal26';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ic = n => `<svg class="ic"><use href="#i-${n}"/></svg>`;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

  const ITEMS = {
    'beachside-hq': { name: 'Beachside HQ', price: '$15', icon: 'model', link: 'https://buy.stripe.com/6oU7sM0vkevX3nCcYSaMU09' },
    'wave-patrol-livery': { name: 'Wave Patrol livery pack', price: '$8', icon: 'livery', link: 'https://buy.stripe.com/eVq5kE3Hw4Vn1fu1gaaMU0a' },
    'logo-kit': { name: 'Server logo kit', price: '$10', icon: 'gfx', link: 'https://buy.stripe.com/7sY9AU2DsdrTaQ42keaMU0b' },
    'tide-admin': { name: 'Tide admin panel', price: '$12', icon: 'code', link: 'https://buy.stripe.com/fZueVeguibjLgaof70aMU0c' },
    'harbor-district': { name: 'Harbor district', price: '$20', icon: 'model', link: 'https://buy.stripe.com/bJe14oguievX3nC0c6aMU0d' },
  };
  const FLOW = ['robux', 'received', 'working', 'polishing', 'done'];
  const STATUS = {
    pending:   { label: 'Waiting for payment', short: 'Payment', icon: 'lock', desc: 'Finish checkout on Stripe to place your order.', c: ['rgba(148,163,184,.16)', '#cbd5e1'] },
    robux:     { label: 'Waiting for Robux payment', short: 'Robux payment', icon: 'robux', desc: 'Open a ticket in our Discord — the crew will give you the Robux price and how to pay.', c: ['rgba(245,179,1,.16)', '#ffd76a'] },
    received:  { label: 'Order received', short: 'Received', icon: 'box', desc: 'The crew has your order and will start on it soon.', c: ['rgba(26,168,255,.16)', '#7fd0ff'] },
    working:   { label: 'Working on it', short: 'Working on it', icon: 'wand', desc: 'Your order is being built right now.', c: ['rgba(62,230,255,.16)', '#7ff3ff'] },
    polishing: { label: 'Polishing up details', short: 'Polishing', icon: 'spark', desc: 'Final touches before it’s delivered.', c: ['rgba(139,123,255,.18)', '#c3b9ff'] },
    done:      { label: 'Done!', short: 'Done', icon: 'check', desc: 'Your order is ready. Open a ticket in our Discord with your order ID to get it.', c: ['rgba(34,197,94,.18)', '#86efac'] },
  };
  const minStep = o => (o.pay === 'robux' ? 0 : 1);

  // ---------------------------------------------------------------- API
  let LIVE = false, me = null;
  const http = async (path, opts = {}) => {
    const r = await fetch(path, { credentials: 'same-origin', ...opts, headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) } });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(b.error || 'Something went wrong. Try again.');
    return b;
  };

  // Preview mode: same interface, stored in this browser only.
  const P = (() => {
    let mem = {};
    const read = () => { try { return JSON.parse(localStorage.getItem('cc-preview') || '{}'); } catch { return mem; } };
    const write = d => { mem = d; try { localStorage.setItem('cc-preview', JSON.stringify(d)); } catch {} };
    const st = () => { const d = read(); d.users ||= []; d.orders ||= []; return d; };
    const id = () => { const al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = crypto.getRandomValues(new Uint32Array(6)); return 'CC-' + [...r].map(x => al[x % al.length]).join(''); };
    const pub = u => u && { username: u.username, email: u.email, discord: u.discord };
    const view = o => ({ ...o, price: o.status === 'pending' && window.CCSale ? CCSale.price(ITEMS[o.item].price) : o.price, statusLabel: STATUS[o.status].label, checkoutUrl: o.status === 'pending' && !window.CCSale?.on ? `${ITEMS[o.item].link}?client_reference_id=${o.id}` : undefined });
    return {
      async me() { const d = st(); return { user: pub(d.users.find(u => u.username === d.session)) }; },
      async signup(b) {
        const d = st();
        if (!/^[A-Za-z0-9_.]{3,20}$/.test(b.username || '')) throw new Error('Username must be 3–20 letters, numbers, _ or .');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(b.email || '')) throw new Error('Enter a valid email.');
        if (!/^[A-Za-z0-9_.]{2,32}$/.test(b.discord || '')) throw new Error('Enter your Discord username (2–32 characters).');
        if ((b.password || '').length < 8) throw new Error('Password needs at least 8 characters.');
        if (d.users.some(u => u.username.toLowerCase() === b.username.toLowerCase())) throw new Error('That username is taken.');
        d.users.push({ username: b.username, email: b.email.toLowerCase(), discord: b.discord, pw: b.password.length }); d.session = b.username; write(d);
        return this.me();
      },
      async login(b) {
        const d = st(), l = (b.login || '').toLowerCase();
        const u = d.users.find(x => x.username.toLowerCase() === l || x.email === l);
        if (!u) throw Object.assign(new Error(`No account called “${b.login}” on this device yet. Preview accounts only live in the browser you made them in.`), { noAccount: true });
        if (!b.password) throw new Error('Enter your password.');
        d.session = u.username; write(d); return this.me();
      },
      async logout() { const d = st(); delete d.session; write(d); return {}; },
      async orders() { const d = st(); return { orders: d.orders.filter(o => o.owner === d.session).sort((a, b) => b.createdAt - a.createdAt).map(view) }; },
      async create(b) {
        const d = st(), u = d.users.find(x => x.username === d.session);
        if (!u) throw new Error('Sign in first.');
        const now = Date.now(), status = b.pay === 'robux' ? 'robux' : 'pending', it = ITEMS[b.item];
        const o = { id: id(), owner: u.username, item: b.item, itemName: it.name, price: window.CCSale ? CCSale.price(it.price) : it.price, pay: b.pay, discord: b.discord || u.discord, want: b.want, status, createdAt: now, history: [{ status, at: now }] };
        d.orders.push(o); write(d); return { order: view(o) };
      },
      async track(oid, dc) {
        const o = st().orders.find(x => x.id === oid.toUpperCase() && x.discord.toLowerCase() === dc.toLowerCase());
        if (!o) throw new Error('No order found with that ID and Discord username.'); return { order: view(o) };
      },
      move(oid, dir) { // simulates the Discord Go / Back / "paid" buttons
        const d = st(), o = d.orders.find(x => x.id === oid); if (!o) return;
        let next;
        if (dir === 'paid') next = 'received';
        else { const i = FLOW.indexOf(o.status), j = i + (dir === 'go' ? 1 : -1); if (i < 0 || j < minStep(o) || j >= FLOW.length) return; next = FLOW[j]; }
        o.status = next; o.history.push({ status: next, at: Date.now(), by: dir === 'paid' ? 'Stripe' : 'Chilly (preview)' }); write(d);
      },
    };
  })();

  const API = {
    me: () => LIVE ? http('/api/auth/me') : P.me(),
    signup: b => LIVE ? http('/api/auth/signup', { method: 'POST', body: JSON.stringify(b) }) : P.signup(b),
    login: b => LIVE ? http('/api/auth/login', { method: 'POST', body: JSON.stringify(b) }) : P.login(b),
    logout: () => LIVE ? http('/api/auth/logout', { method: 'POST', body: '{}' }) : P.logout(),
    orders: () => LIVE ? http('/api/orders') : P.orders(),
    create: b => LIVE ? http('/api/orders', { method: 'POST', body: JSON.stringify(b) }) : P.create(b),
    track: (id, dc) => LIVE ? http(`/api/track?id=${encodeURIComponent(id)}&discord=${encodeURIComponent(dc)}`) : P.track(id, dc),
  };

  // ---------------------------------------------------------------- nav account chip
  const acct = $('#acct');
  function drawAcct() {
    if (!acct) return;
    if (!me) { acct.innerHTML = `<a class="btn sgn" href="#account">${ic('user')}<span>Sign in</span></a>`; return; }
    const ini = esc(me.username.slice(0, 2).toUpperCase());
    acct.innerHTML = `<button class="me" type="button" id="me-b" aria-haspopup="true" aria-expanded="false"><span class="av2">${ini}</span><span class="mn">${esc(me.username)}</span></button>
      <div class="menu" id="me-m" hidden><div class="mh"><span class="av2">${ini}</span><div><b>${esc(me.username)}</b><small>${esc(me.discord)}</small></div></div>
      <a href="#track">${ic('radar')}My orders</a><button type="button" id="me-out">${ic('logout')}Sign out</button></div>`;
    const b = $('#me-b'), m = $('#me-m');
    b.onclick = e => { e.stopPropagation(); m.hidden = !m.hidden; b.setAttribute('aria-expanded', !m.hidden); };
    m.onclick = e => e.stopPropagation();
    $('#me-out').onclick = async () => { await API.logout().catch(() => {}); me = null; drawAcct(); toast('Signed out. See you soon!'); location.hash = 'home'; };
  }
  document.addEventListener('click', () => { const m = $('#me-m'); if (m) m.hidden = true; });

  // ---------------------------------------------------------------- toast
  function toast(msg) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on');
    clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
  }
  async function copy(text, label = 'Copied!') {
    try { await navigator.clipboard.writeText(text); toast(label); } catch { toast('Press and hold to copy: ' + text); }
  }

  // ---------------------------------------------------------------- sign in / sign up
  let mode = 'in', afterAuth = null;
  function setMode(m) {
    mode = m;
    $('#seg').classList.toggle('up', m === 'up');
    $$('#seg button').forEach(b => { const on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $$('#af [data-up]').forEach(e => e.hidden = m !== 'up');
    $$('#af [data-in]').forEach(e => e.hidden = m !== 'in');
    $('#a-h').textContent = m === 'up' ? 'Join the crew.' : 'Welcome back.';
    $('#a-sub').textContent = m === 'up' ? 'Create your account in seconds.' : 'Sign in to track your orders.';
    $('#a-got').textContent = m === 'up' ? 'Create account' : 'Sign in';
    $('#a-alt').innerHTML = m === 'up' ? 'Already have an account? <button type="button" data-sw="in">Sign in</button>' : 'New here? <button type="button" data-sw="up">Create an account</button>';
    $('#a-pass').autocomplete = m === 'up' ? 'new-password' : 'current-password';
    $('#a-err').textContent = '';
  }
  function strength(pw) {
    let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
    if (pw.length < 8) s = Math.min(s, 1);
    const cols = ['#ef4444', '#f59e0b', '#3ee6ff', '#22c55e'], words = ['Too short', 'Okay', 'Strong', 'Super strong'];
    $$('#a-str i').forEach((e, i) => e.style.background = i < s ? cols[Math.max(s - 1, 0)] : '');
    $('#a-strl').textContent = pw ? words[Math.max(s - 1, 0)] : 'Use 8+ characters';
  }
  function bindAuth() {
    $('#seg').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.m); };
    $('#ac').addEventListener('click', e => { const b = e.target.closest('[data-sw]'); if (b) setMode(b.dataset.sw); });
    $('#a-eye').onclick = () => { const p = $('#a-pass'), show = p.type === 'password'; p.type = show ? 'text' : 'password'; $('#a-eye').innerHTML = ic(show ? 'eye-off' : 'eye'); $('#a-eye').setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
    $('#a-pass').oninput = e => mode === 'up' && strength(e.target.value);
    const live = () => {
      const n = (mode === 'up' ? $('#a-user').value : $('#a-login').value).trim();
      $('#pass-nm').textContent = n && !n.includes('@') ? n : (me?.username || 'your name');
      $('#pass-dc').textContent = $('#a-disc').value.trim() || me?.discord || 'discord.user';
    };
    ['#a-user', '#a-login', '#a-disc'].forEach(s => $(s).addEventListener('input', live));
    $('#af').onsubmit = async e => {
      e.preventDefault();
      const go = $('#a-go'), err = $('#a-err');
      err.textContent = '';
      const body = mode === 'up'
        ? { username: $('#a-user').value.trim(), email: $('#a-email').value.trim(), discord: $('#a-disc').value.trim().replace(/^@/, ''), password: $('#a-pass').value }
        : { login: $('#a-login').value.trim(), password: $('#a-pass').value };
      const miss = mode === 'up' ? (!body.username ? '#a-user' : !body.email ? '#a-email' : !body.discord ? '#a-disc' : !body.password ? '#a-pass' : '') : (!body.login ? '#a-login' : !body.password ? '#a-pass' : '');
      if (miss) { err.textContent = 'Fill in every field.'; $(miss).focus(); shake(); return; }
      go.disabled = true; const old = go.innerHTML; go.innerHTML = '<span class="spin"></span>';
      try {
        const r = await (mode === 'up' ? API.signup(body) : API.login(body));
        me = r.user; drawAcct(); $('#a-pass').value = '';
        try { localStorage.setItem('cc-known', '1'); } catch {}
        $('#af').hidden = true; $('#a-ok').hidden = false; $('#seg').hidden = true;
        $('#a-okh').textContent = mode === 'up' ? `Welcome, ${me.username}!` : `Welcome back, ${me.username}!`;
        $('#pass-nm').textContent = me.username; $('#pass-dc').textContent = me.discord;
        const next = afterAuth; afterAuth = null;
        $('#a-okp').textContent = next ? 'Taking you back to checkout…' : 'Taking you to your orders…';
        setTimeout(() => { if (next) { location.hash = 'market'; setTimeout(next, 650); } else location.hash = 'track'; }, 1300);
      } catch (x) {
        err.textContent = x.message; shake();
        if (mode === 'in' && (x.noAccount || /Wrong username/.test(x.message))) {
          const typed = body.login;
          err.innerHTML = `${esc(x.message)}<br><button type="button" class="swup" style="margin-top:8px;background:none;border:0;color:var(--cyan);font-weight:700;cursor:pointer;padding:8px 0;font-size:15px">New here? Create an account →</button>`;
          err.querySelector('.swup').onclick = () => { setMode('up'); if (typed.includes('@')) $('#a-email').value = typed; else $('#a-user').value = typed; $('#a-user').dispatchEvent(new Event('input')); (typed.includes('@') ? $('#a-user') : $('#a-email')).focus(); };
        }
      }
      finally { go.disabled = false; go.innerHTML = old; }
    };
    let known = false; try { known = !!localStorage.getItem('cc-known'); } catch {}
    setMode(known ? 'in' : 'up');
  }
  const shake = () => { const c = $('#ac'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); };
  function showAccount() {
    $('#a-pvw').hidden = LIVE;
    if (me) { // already signed in
      $('#af').hidden = true; $('#seg').hidden = true; $('#a-ok').hidden = false;
      $('#a-okh').textContent = `You're signed in, ${me.username}.`; $('#a-okp').innerHTML = '<a class="btn b" href="#track" style="margin-top:6px">See my orders</a>';
      $('#pass-nm').textContent = me.username; $('#pass-dc').textContent = me.discord;
    } else { $('#af').hidden = false; $('#seg').hidden = false; $('#a-ok').hidden = true; }
  }

  // ---------------------------------------------------------------- tracking
  let orders = [], sel = null, poll = null, guest = null;
  const ago = t => { const s = Math.max(1, Math.round((Date.now() - t) / 1000)); if (s < 60) return 'just now'; const m = Math.round(s / 60); if (m < 60) return m + 'm ago'; const h = Math.round(m / 60); if (h < 24) return h + 'h ago'; return new Date(t).toLocaleDateString(); };
  const PIC = { 'beachside-hq': 'build', 'tide-admin': 'code', 'harbor-district': 'harbor' }, POP = { 'wave-patrol-livery': 'pack', 'logo-kit': 'kit' };
  const iconFor = o => POP[o.item] && window.CCPop ? CCPop(POP[o.item]) : PIC[o.item] && window.CCArt ? 'data:image/svg+xml,' + encodeURIComponent(CCArt(PIC[o.item])) : `svc/${ITEMS[o.item]?.icon || 'model'}.webp`;
  const pillFor = o => { const s = STATUS[o.status] || STATUS.pending; return `<span class="spill" style="--pc:${s.c[0]};--pt:${s.c[1]}">${esc(s.label)}</span>`; };

  function detail(o) {
    const s = STATUS[o.status] || STATUS.pending;
    const steps = FLOW.slice(minStep(o));
    const idx = steps.indexOf(o.status);              // -1 while pending
    const pct = idx < 0 ? 0 : idx / (steps.length - 1);
    const ringPct = idx < 0 ? 0.04 : (idx + 1) / steps.length;
    const C = 2 * Math.PI * 56;
    const hist = [...(o.history || [])].reverse();
    const actions = [];
    if (o.status === 'pending' && o.checkoutUrl) actions.push(`<a class="btn b" href="${esc(o.checkoutUrl)}" target="_blank" rel="noopener">${ic('lock')}Finish payment · ${esc(o.price)}</a>`);
    if (o.status === 'robux' || o.status === 'done') actions.push(`<a class="btn w" href="${DISC}" target="_blank" rel="noopener">${ic('disc')}Open a ticket</a>`);
    actions.push(`<button class="btn" type="button" data-copy="${esc(o.id)}">${ic('copy')}Copy order ID</button>`);
    return `<article class="card od" id="od">
      <div class="hd"><div class="ico"><img src="${iconFor(o)}" alt=""></div>
        <div><small style="color:var(--mute)">${esc(new Date(o.createdAt).toLocaleString())}</small><h2>${esc(o.itemName)}</h2>
        <span class="idc">${esc(o.id)}<button type="button" data-copy="${esc(o.id)}" aria-label="Copy order ID">${ic('copy')}</button></span></div>
        <span class="paybadge"><img src="svc/${o.pay === 'robux' ? 'robux' : 'card'}.webp" alt="">${o.pay === 'robux' ? 'Robux' + (o.sale ? ` · ${o.sale}% off` : '') : esc(o.price) + ' USD'}</span></div>
      <div class="bd">
        <div class="bigst"><div class="sring"><svg viewBox="0 0 132 132"><circle class="tr" cx="66" cy="66" r="56"/><circle class="pg" cx="66" cy="66" r="56" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - ringPct)}"/></svg><b>${idx < 0 ? '0' : idx + 1}/${steps.length}</b></div>
          <div><div class="stl ${o.status === 'done' ? '' : 'grad'}" style="${o.status === 'done' ? 'color:#86efac' : ''}">${esc(s.label)}</div><p class="std">${esc(s.desc)}</p></div></div>
        <div class="track" style="--n:${steps.length};--p:${pct}"><span class="fill"></span>
          ${steps.map((k, i) => `<div class="sn ${i < idx || (i === idx && k === 'done') ? 'dn' : i === idx ? 'cur' : ''}"><span class="nd">${ic(i < idx || (i === idx && k === 'done') ? 'check' : STATUS[k].icon)}</span><span>${esc(STATUS[k].short)}</span></div>`).join('')}
        </div>
        ${o.status === 'done' ? `<div class="donebx"><span class="ok">${ic('check')}</span><div><h3>Your order is ready!</h3><p>Open a ticket in our Discord and send your order ID <b>${esc(o.id)}</b> to get it.</p></div></div>` : ''}
        <div class="acts">${actions.join('')}</div>
        ${!LIVE ? `<div class="pvc"><b style="color:var(--ink)">Preview controls</b> On your real site these are the Discord buttons:
          ${o.status === 'pending' ? '<button class="btn" type="button" data-mv="paid">Simulate Stripe payment</button>' : ''}
          <button class="btn" type="button" data-mv="back" ${FLOW.indexOf(o.status) <= minStep(o) ? 'disabled' : ''}>⬅ Back</button>
          <button class="btn b" type="button" data-mv="go" ${o.status === 'done' || o.status === 'pending' ? 'disabled' : ''}>Go ➡</button></div>` : ''}
        <div class="tl"><h3>Timeline</h3>${hist.map(h => `<div class="ev"><i></i><div><b>${esc(STATUS[h.status]?.label || h.status)}</b>${h.by ? `<small>by ${esc(h.by)}</small>` : ''}</div><time title="${esc(new Date(h.at).toLocaleString())}">${ago(h.at)}</time></div>`).join('')}</div>
        <details><summary style="cursor:pointer;color:var(--mute)">Order details</summary><p style="color:var(--mute);margin-top:10px;white-space:pre-wrap">Discord: ${esc(o.discord)}\nWhat you asked for: ${esc(o.want)}</p></details>
      </div></article>`;
  }

  function drawTrack(force) {
    const box = $('#tk'); if (!box) return;
    $('#tk-live').hidden = !(me || guest);
    if (!me && !guest) {
      box.innerHTML = `<div class="card emp"><img class="cutc" src="${CCPop('suvcut')}" alt=""><h2 style="font-size:32px">See where your order is.</h2>
        <p class="lead">Sign in to see all your orders live, or look one up with your order ID.</p>
        <div class="cta" style="justify-content:center"><a class="btn b" href="#account">${ic('user')}Sign in</a><a class="btn" href="#account" data-signup>Create account</a></div>
        <form class="gt" id="gt" style="width:min(100%,640px)"><input id="gt-id" placeholder="Order ID (CC-XXXXXX)" aria-label="Order ID" autocomplete="off" maxlength="9"><input id="gt-dc" placeholder="Discord username" aria-label="Discord username" autocomplete="off" maxlength="40"><button class="btn w" type="submit">${ic('search')}Track</button></form>
        <div class="err" id="gt-err" role="alert" style="color:#ff8fa0;min-height:20px"></div></div>`;
      $('#gt').onsubmit = async e => {
        e.preventDefault();
        const id = $('#gt-id').value.trim(), dc = $('#gt-dc').value.trim();
        if (!id || !dc) { $('#gt-err').textContent = 'Enter your order ID and Discord username.'; return; }
        try { const r = await API.track(id, dc); guest = { id, dc }; orders = [r.order]; sel = r.order.id; drawTrack(true); startPoll(); }
        catch (x) { $('#gt-err').textContent = x.message; }
      };
      box.querySelector('[data-signup]').onclick = () => setTimeout(() => setMode('up'), 0);
      return;
    }
    if (!orders.length) {
      box.innerHTML = `<div class="card emp"><img class="cutc" src="${CCPop('suvcut')}" alt=""><h2 style="font-size:32px">No orders yet.</h2><p class="lead">When you buy something, it shows up here and updates live.</p><a class="btn b" href="#market">${ic('bag')}Browse the market</a></div>`;
      return;
    }
    if (!orders.some(o => o.id === sel)) sel = orders[0].id;
    const o = orders.find(x => x.id === sel);
    const sig = JSON.stringify(orders.map(x => [x.id, x.status, x.history?.length]));
    if (!force && box.dataset.sig === sig) { $$('.ev time').forEach((t, i) => { const h = [...o.history].reverse()[i]; if (h) t.textContent = ago(h.at); }); return; }
    const prev = box.dataset.cur ? JSON.parse(box.dataset.cur) : null;
    box.dataset.sig = sig; box.dataset.cur = JSON.stringify([o.id, o.status]);
    box.innerHTML = `<div class="tk">
      <div class="ol" role="listbox" aria-label="Your orders">${orders.map(x => `<button class="oc ${x.id === sel ? 'on' : ''}" type="button" role="option" aria-selected="${x.id === sel}" data-o="${esc(x.id)}"><img src="${iconFor(x)}" alt=""><span><b>${esc(x.itemName)}</b><small>${esc(x.id)}</small>${pillFor(x)}</span></button>`).join('')}</div>
      ${detail(o)}</div>`;
    if (prev && prev[0] === o.id && prev[1] !== o.status) toast(`${o.id}: ${STATUS[o.status].label}`);
    if (o.status === 'done' && prev && prev[0] === o.id && prev[1] !== 'done') confetti();
  }

  async function refresh(force) {
    try {
      if (me) orders = (await API.orders()).orders;
      else if (guest) orders = [(await API.track(guest.id, guest.dc)).order];
      drawTrack(force);
    } catch (e) { if (/Sign in/.test(e.message)) { me = null; drawAcct(); drawTrack(true); } }
  }
  function startPoll() { stopPoll(); poll = setInterval(() => { if (!document.hidden) refresh(); }, LIVE ? 6000 : 1500); }
  function stopPoll() { clearInterval(poll); poll = null; }

  document.addEventListener('click', e => {
    const c = e.target.closest('[data-copy]'); if (c) { copy(c.dataset.copy, 'Order ID copied'); return; }
    const oc = e.target.closest('.oc'); if (oc) { sel = oc.dataset.o; drawTrack(true); if (innerWidth < 900) $('#od')?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' }); return; }
    const mv = e.target.closest('[data-mv]'); if (mv && !LIVE) { P.move(sel, mv.dataset.mv); refresh(); }
  });

  // ---------------------------------------------------------------- confetti
  function confetti() {
    if (calm) return;
    const c = document.createElement('canvas'); c.id = 'confetti'; document.body.append(c);
    const x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight;
    const cols = ['#7ff3ff', '#3ee6ff', '#1aa8ff', '#ffffff', '#86efac'];
    const ps = Array.from({ length: 160 }, () => ({ x: W / 2 + (Math.random() - .5) * 200, y: H * .35, vx: (Math.random() - .5) * 16, vy: -Math.random() * 14 - 4, r: Math.random() * 6 + 3, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[Math.random() * cols.length | 0] }));
    let t = 0; const step = () => {
      x.clearRect(0, 0, W, H); t++;
      for (const p of ps) { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); x.restore(); }
      t < 160 ? requestAnimationFrame(step) : c.remove();
    }; step();
  }

  // ---------------------------------------------------------------- checkout (called from the market modal)
  window.CC = {
    get user() { return me; },
    get live() { return LIVE; },
    needAuth(resume) { afterAuth = resume; location.hash = 'account'; toast('Sign in or create an account to order'); },
    async place({ item, pay, want, discord }) {
      const r = await API.create({ item, pay, want, discord });
      orders = []; sel = r.order.id; return r.order;
    },
    track(id) { sel = id; location.hash = 'track'; },
    toast, copy,
  };

  // ---------------------------------------------------------------- views
  addEventListener('cc:view', e => {
    const v = e.detail;
    if (v === 'account') showAccount();
    if (v === 'track') { drawTrack(true); refresh(true); startPoll(); } else stopPoll();
  });

  // ---------------------------------------------------------------- boot
  (async () => {
    try { const r = await fetch('/api/health', { cache: 'no-store' }); LIVE = r.ok && (await r.json()).app === 'coastal-customs'; } catch { LIVE = false; }
    try { me = (await API.me()).user || null; } catch { me = null; }
    bindAuth(); drawAcct(); window.CC.ready = true;
    const v = location.hash.slice(1);
    if (v === 'account') showAccount();
    if (v === 'track') { drawTrack(true); refresh(true); startPoll(); }
  })();
})();
