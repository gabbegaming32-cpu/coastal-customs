// Orders: created from the website, marked paid by Stripe, moved along by Discord buttons.
import crypto from 'node:crypto';
import { env } from './config.js';
import { load, save } from './db.js';
import { ITEMS, newOrderId, publicOrder } from './shop.js';
import { priceNow, saleTag } from './sale.js';
import { postOrder } from './discord.js';

const str = (v, n) => String(v ?? '').trim().slice(0, n);

// Called by the website's checkout (signed-in customers).
export async function createOrder(user, body) {
  const db = await load();
  const item = ITEMS[body.item];
  if (!item) return { error: 'Unknown item.' };
  const pay = body.pay === 'robux' ? 'robux' : 'usd';
  const discord = str(body.discord || user.discord, 40).replace(/^@/, '');
  const want = str(body.want, 1500);
  if (!discord) return { error: 'Add your Discord username.' };
  if (!want) return { error: 'Tell us what you want.' };
  // Stop runaway spam: max 10 open (unpaid) orders per account.
  if (db.orders.filter(o => o.userId === user.id && (o.status === 'pending' || o.status === 'robux')).length >= 10)
    return { error: 'You have too many unpaid orders. Finish or wait on those first.' };

  const now = Date.now(), sale = saleTag();
  const order = {
    id: newOrderId(id => db.orders.some(o => o.id === id)), userId: user.id,
    item: body.item, itemName: item.name, price: priceNow(item.price), ...(sale ? { sale, was: item.price } : {}), pay, discord, want, email: user.email,
    status: pay === 'robux' ? 'robux' : 'pending', paid: false, createdAt: now,
    history: [{ status: pay === 'robux' ? 'robux' : 'pending', at: now }],
  };
  db.orders.push(order); await save();
  if (pay === 'robux') {                       // Robux orders go to Discord right away
    try { order.discordMessageId = await postOrder(order); await save(); } catch (e) { console.error(e); }
  }
  return { order: publicOrder(order) };
}

// ---- Stripe webhook ----
function verify(raw, header, secret, toleranceSec = 300) {
  if (!header || !secret) return false;
  const t = Number((header.match(/(?:^|,)t=(\d+)/) || [])[1]);
  const sigs = header.split(',').filter(p => p.startsWith('v1=')).map(p => p.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > toleranceSec) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${raw}`, 'utf8').digest('hex');
  return sigs.some(s => s.length === expected.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected)));
}
const field = (s, key) => s.custom_fields?.find(f => f.key === key)?.text?.value?.trim() || '';

async function tagPayment(session, order) {
  const key = env('STRIPE_SECRET_KEY');
  if (!key || !session.payment_intent) return;
  const body = new URLSearchParams({ 'metadata[order_id]': order.id, 'metadata[discord]': order.discord.slice(0, 450), description: `Coastal Customs order ${order.id}` });
  await fetch(`https://api.stripe.com/v1/payment_intents/${session.payment_intent}`, {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body,
  }).catch(() => {});
}

const inFlight = new Set();   // stops the same payment being handled twice at the same moment

export async function handleStripe(raw, signature) {
  if (!verify(raw, signature, env('STRIPE_WEBHOOK_SECRET'))) return { status: 400, body: 'Invalid signature' };
  const event = JSON.parse(raw);
  const s = event.data?.object;
  const paidNow = (event.type === 'checkout.session.completed' && s?.payment_status === 'paid')
    || event.type === 'checkout.session.async_payment_succeeded';
  if (!paidNow) return { status: 200, body: 'ignored' };

  if (inFlight.has(s.id)) return { status: 409, body: 'already being handled' };   // Stripe retries later
  inFlight.add(s.id);
  try { return await handlePaid(s); } finally { inFlight.delete(s.id); }
}

async function handlePaid(s) {
  const db = await load();
  if (db.orders.some(o => o.stripeSession === s.id && o.discordPosted)) return { status: 200, body: 'already handled' };
  const ref = /^CC-[A-Z0-9]{6}$/.test(s.client_reference_id || '') ? s.client_reference_id : null;
  let order = (ref && db.orders.find(o => o.id === ref)) || db.orders.find(o => o.stripeSession === s.id);
  const itemKey = s.metadata?.item;
  const now = Date.now();
  if (!order) {                                // bought straight from a Stripe link (no account)
    order = {
      id: ref || newOrderId(id => db.orders.some(o => o.id === id)), userId: null, item: itemKey,
      itemName: ITEMS[itemKey]?.name || 'Coastal Customs order', price: ITEMS[itemKey]?.price, pay: 'usd',
      createdAt: now, history: [],
    };
    db.orders.push(order);
  }
  order.discord = field(s, 'discord') || order.discord || '';
  order.want = field(s, 'request') || order.want || '';
  order.email = s.customer_details?.email || order.email || '';
  order.amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: (s.currency || 'usd').toUpperCase() }).format((s.amount_total || 0) / 100);
  if (s.total_details?.amount_discount > 0) { order.sale ||= saleTag() || { name: 'Discount' }; order.was ||= ITEMS[order.item]?.price; } else { delete order.sale; delete order.was; }
  order.price = order.amount.replace(/\.00$/, '');
  order.stripeSession = s.id; order.paid = true;
  if (order.status === 'pending' || !order.status) { order.status = 'received'; order.history.push({ status: 'received', at: now }); }
  await save();

  try {
    order.discordMessageId = await postOrder(order);
    order.discordPosted = true; await save();
  } catch (err) {
    console.error(err);
    return { status: 500, body: 'Discord post failed' };   // Stripe retries later
  }
  await tagPayment(s, order);
  return { status: 200, body: JSON.stringify({ ok: true, orderId: order.id }) };
}
