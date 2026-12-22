// The Christmas sale. Turns itself on and off by date, so nobody has to do anything.
// The code below is what gives the discount on Stripe. It stays on the server: the site only
// adds it to a customer's checkout link while the sale is running.
const SALE = {
  id: 'xmas26', name: 'Christmas sale', dates: 'Dec 23 – 26', percent: 80,
  start: Date.parse('2026-12-23T00:00:00-05:00'),   // midnight Eastern, start of Dec 23
  end: Date.parse('2026-12-27T00:00:00-05:00'),     // midnight Eastern, end of Dec 26
  themeEnd: Date.parse('2027-01-02T00:00:00-05:00'), // snow and lights come down
  code: 'XMAS80-6H3G2VUP',
};
export const now = () => Number(process.env.CC_NOW) || Date.now();   // CC_NOW is only for testing
export const saleOn = () => now() >= SALE.start && now() < SALE.end;
const usd = n => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
// "$15" → "$3" while the sale runs, otherwise the same price back.
export function priceNow(price) {
  const n = Number(String(price || '').replace(/[^0-9.]/g, ''));
  return saleOn() && n ? usd(Math.round(n * (100 - SALE.percent)) / 100) : price;
}
export const checkoutLink = (link, orderId) =>
  `${link}?client_reference_id=${orderId}` + (saleOn() ? `&prefilled_promo_code=${SALE.code}` : '');
export const saleTag = () => (saleOn() ? { id: SALE.id, name: SALE.name, percent: SALE.percent } : null);
// What the website is told. Never includes the code.
export const publicSale = () => ({ id: SALE.id, name: SALE.name, dates: SALE.dates, percent: SALE.percent, start: SALE.start, end: SALE.end, themeEnd: SALE.themeEnd, active: saleOn(), now: now() });
