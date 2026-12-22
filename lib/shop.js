import { checkoutLink, priceNow } from './sale.js';
// Products and order statuses — the single source of truth for the server.
export const ITEMS = {
  'beachside-hq': { name: 'Beachside HQ', price: '$15', link: 'https://buy.stripe.com/6oU7sM0vkevX3nCcYSaMU09' },
  'wave-patrol-livery': { name: 'Wave Patrol livery pack', price: '$8', link: 'https://buy.stripe.com/eVq5kE3Hw4Vn1fu1gaaMU0a' },
  'logo-kit': { name: 'Server logo kit', price: '$10', link: 'https://buy.stripe.com/7sY9AU2DsdrTaQ42keaMU0b' },
  'tide-admin': { name: 'Tide admin panel', price: '$12', link: 'https://buy.stripe.com/fZueVeguibjLgaof70aMU0c' },
  'harbor-district': { name: 'Harbor district', price: '$20', link: 'https://buy.stripe.com/bJe14oguievX3nC0c6aMU0d' },
};

// Order of the steps the Go / Back buttons move through.
export const FLOW = ['robux', 'received', 'working', 'polishing', 'done'];
export const STATUS = {
  pending:   { label: 'Waiting for payment',        emoji: '⏳', color: 0x64748b },
  robux:     { label: 'Waiting for Robux payment',  emoji: '🪙', color: 0xf5b301 },
  received:  { label: 'Order received',             emoji: '📥', color: 0x1aa8ff },
  working:   { label: 'Working on it',              emoji: '🛠️', color: 0x3ee6ff },
  polishing: { label: 'Polishing up details',       emoji: '✨', color: 0x8b7bff },
  done:      { label: 'Done — open a ticket',       emoji: '✅', color: 0x22c55e },
};

// USD orders start at "received" once paid; Robux orders start at "robux".
export const minStep = order => (order.pay === 'robux' ? 0 : 1);

export function newOrderId(taken) {
  const al = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id;
  do { id = 'CC-' + Array.from(crypto.getRandomValues(new Uint32Array(6)), x => al[x % al.length]).join(''); } while (taken(id));
  return id;
}

// What a customer is allowed to see about their order.
export const publicOrder = o => o && ({
  id: o.id, item: o.item, itemName: o.itemName, price: o.status === 'pending' ? priceNow(ITEMS[o.item]?.price || o.price) : o.price, was: o.was, sale: o.sale?.percent, pay: o.pay, discord: o.discord, want: o.want,
  status: o.status, statusLabel: STATUS[o.status]?.label, history: o.history, createdAt: o.createdAt,
  checkoutUrl: o.status === 'pending' && ITEMS[o.item] ? checkoutLink(ITEMS[o.item].link, o.id) : undefined,
});
