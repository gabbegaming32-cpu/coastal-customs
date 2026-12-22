// Discord: order embed with Back / Go / Copy buttons, and the interactions endpoint that handles clicks.
//
// Buttons need a Discord bot (DISCORD_BOT_TOKEN + DISCORD_CHANNEL_ID + DISCORD_PUBLIC_KEY).
// Without a bot, orders still post through DISCORD_WEBHOOK_URL, just without buttons.
import crypto from 'node:crypto';
import { env } from './config.js';
import { FLOW, STATUS, minStep } from './shop.js';
import { load, save } from './db.js';

const API = () => env('DISCORD_API') || 'https://discord.com/api/v10';
const clip = (s, n) => (String(s || '').length > n ? String(s).slice(0, n - 1) + '…' : String(s || '')) || '—';

function bar(order) {
  const steps = FLOW.slice(minStep(order)), i = steps.indexOf(order.status);
  return steps.map((s, k) => (k <= i ? '🟦' : '⬛')).join('') + `  ${i + 1}/${steps.length}`;
}

export function orderMessage(order) {
  const st = STATUS[order.status] || STATUS.pending;
  const site = env('SITE_URL') || 'https://coastalcustoms.uk';
  const last = order.history?.[order.history.length - 1];
  const embed = {
    title: `🌊  Order  •  ${order.id}`,
    color: st.color,
    description: `**${clip(order.discord, 80)}** ordered **${clip(order.itemName, 80)}**.`,
    fields: [
      { name: '🧾 Order ID', value: `\`${order.id}\``, inline: true },
      { name: '👤 Discord user', value: `\`${clip(order.discord, 80)}\``, inline: true },
      { name: order.pay === 'robux' ? '🪙 Paying with' : '💵 Paid', value: order.pay === 'robux' ? (order.sale ? `Robux, **${order.sale.percent}% off** (${order.sale.name})` : 'Robux (price in ticket)') : (order.amount || order.price || '—') + (order.sale && order.was ? ` 🎄 was ${order.was}` : ''), inline: true },
      { name: '📦 Item', value: clip(order.itemName, 100), inline: true },
      { name: '📧 Email', value: clip(order.email, 100), inline: true },
      { name: '\u200b', value: '\u200b', inline: true },
      { name: `${st.emoji} Status: ${st.label}`, value: bar(order) },
      { name: '📝 What they want', value: clip(order.want, 1000) },
    ],
    thumbnail: { url: `${site}/logo.png` },
    footer: { text: last?.by ? `Last update by ${last.by}` : 'Coastal Customs orders' },
    timestamp: new Date(last?.at || order.createdAt).toISOString(),
  };
  const i = FLOW.indexOf(order.status), next = STATUS[FLOW[i + 1]];
  const components = [{
    type: 1, components: [
      { type: 2, style: 2, label: 'Back', emoji: { name: '⬅️' }, custom_id: `cc:back:${order.id}`, disabled: i <= minStep(order) },
      { type: 2, style: 3, label: next ? `Go → ${next.label.replace(' — open a ticket', '')}` : 'Done', emoji: { name: '➡️' }, custom_id: `cc:go:${order.id}`, disabled: !next },
      { type: 2, style: 1, label: 'Copy', emoji: { name: '📋' }, custom_id: `cc:copy:${order.id}` },
    ],
  }];
  return { embeds: [embed], components, allowed_mentions: { parse: [] } };
}

// Post a new order. Returns the Discord message id (bot) or null.
export async function postOrder(order) {
  const token = env('DISCORD_BOT_TOKEN'), channel = env('DISCORD_CHANNEL_ID');
  const msg = orderMessage(order);
  if (token && channel) {
    const r = await fetch(`${API()}/channels/${channel}/messages`, {
      method: 'POST', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(msg),
    });
    if (!r.ok) throw new Error(`Discord bot ${r.status}: ${await r.text()}`);
    return (await r.json()).id;
  }
  const hook = env('DISCORD_WEBHOOK_URL');
  if (!hook) return null;
  const { components, ...plain } = msg;           // plain webhooks can't have buttons
  plain.embeds[0].footer.text += ' • add the bot for Go/Back buttons';
  const r = await fetch(hook, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'Coastal Customs Orders', avatar_url: `${env('SITE_URL') || 'https://coastalcustoms.uk'}/logo.png`, ...plain }),
  });
  if (!r.ok) throw new Error(`Discord webhook ${r.status}: ${await r.text()}`);
  return null;
}

// Update the order's Discord message after a change made on the website (owner panel).
export async function editOrder(order) {
  const token = env('DISCORD_BOT_TOKEN'), channel = env('DISCORD_CHANNEL_ID');
  if (!token || !channel || !order.discordMessageId) return;
  await fetch(`${API()}/channels/${channel}/messages/${order.discordMessageId}`, {
    method: 'PATCH', headers: { Authorization: `Bot ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(orderMessage(order)),
  }).catch(() => {});
}

// ---- interactions (button clicks) ----
const SPKI_ED25519 = Buffer.from('302a300506032b6570032100', 'hex');
export function verifyInteraction(raw, sig, ts) {
  const key = env('DISCORD_PUBLIC_KEY');
  if (!key || !sig || !ts) return false;
  try {
    const pub = crypto.createPublicKey({ key: Buffer.concat([SPKI_ED25519, Buffer.from(key, 'hex')]), format: 'der', type: 'spki' });
    return crypto.verify(null, Buffer.from(ts + raw), pub, Buffer.from(sig, 'hex'));
  } catch { return false; }
}

const ADMIN = 1n << 3n, MANAGE_MESSAGES = 1n << 13n;
function isStaff(interaction) {
  const staffRoles = env('STAFF_ROLE_IDS').split(',').map(s => s.trim()).filter(Boolean);
  const staffUsers = env('STAFF_USER_IDS').split(',').map(s => s.trim()).filter(Boolean);
  const m = interaction.member, uid = m?.user?.id || interaction.user?.id;
  if (staffUsers.includes(uid)) return true;
  if (m?.roles?.some(r => staffRoles.includes(r))) return true;
  try { const p = BigInt(m?.permissions || '0'); return (p & ADMIN) === ADMIN || (p & MANAGE_MESSAGES) === MANAGE_MESSAGES; } catch { return false; }
}

const reply = (content) => ({ type: 4, data: { content, flags: 64 } }); // 64 = only you can see it

export async function handleInteraction(raw, sig, ts) {
  if (!verifyInteraction(raw, sig, ts)) return { status: 401, body: 'invalid request signature' };
  const it = JSON.parse(raw);
  if (it.type === 1) return { status: 200, json: { type: 1 } };                      // Discord's PING
  if (it.type !== 3) return { status: 200, json: reply('Unsupported.') };
  const [, action, id] = String(it.data?.custom_id || '').split(':');
  const db = await load();
  const order = db.orders.find(o => o.id === id);
  if (!order) return { status: 200, json: reply(`Order \`${id}\` not found.`) };

  if (action === 'copy') {
    // Bots can't write to your clipboard, so this sends a clean message:
    // on mobile, long-press it → Copy Text.
    return { status: 200, json: { type: 4, data: { content: `${order.discord} ${order.id}`, flags: 64 } } };
  }
  if (!isStaff(it)) return { status: 200, json: reply('Only staff can change order status.') };

  const i = FLOW.indexOf(order.status);
  const j = action === 'go' ? i + 1 : i - 1;
  if (i < 0 || j < minStep(order) || j >= FLOW.length) return { status: 200, json: { type: 7, data: orderMessage(order) } };
  order.status = FLOW[j];
  if (order.status !== 'robux') order.paid = true;
  const by = it.member?.user?.global_name || it.member?.user?.username || it.user?.username || 'staff';
  order.history.push({ status: order.status, at: Date.now(), by });
  await save();
  return { status: 200, json: { type: 7, data: orderMessage(order) } };            // 7 = update the message in place
}
