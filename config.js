// Coastal Customs — settings. Secrets are NOT in this copy: they are set in Render → Environment.
// PRIVATE: this file is never served to visitors (only the "public" folder is).
// Don't post it anywhere and don't put it in a public GitHub repo.
// If your host lets you set environment variables, those override these values.

export default {
  // Your live site address
  SITE_URL: '',   // change to https://coastalcustoms.uk once the domain points here

  // Stripe → Developers → Webhooks → coastalcustoms.uk endpoint → Signing secret
  STRIPE_WEBHOOK_SECRET: '',

  // Optional: Stripe restricted key with "PaymentIntents: Write" — also saves the order ID onto the payment
  STRIPE_SECRET_KEY: '',

  // ---- Discord ----
  // Fallback: orders post here (no buttons) until the bot below is filled in.
  DISCORD_WEBHOOK_URL: '',

  // Bot for the Back / Go / Copy buttons — see "DISCORD BOT SETUP" in HOW TO GO LIVE.txt
  DISCORD_BOT_TOKEN: '',      // Developer Portal → your app → Bot → Reset Token
  DISCORD_PUBLIC_KEY: '',     // Developer Portal → your app → General Information → Public Key
  DISCORD_CHANNEL_ID: '',     // right-click your orders channel → Copy Channel ID

  // Who can press Back / Go. Anyone with Admin or Manage Messages can already.
  STAFF_ROLE_IDS: '',         // optional, comma-separated role IDs
  STAFF_USER_IDS: '',         // optional, comma-separated user IDs (e.g. Chilly's and Vanta's)

  // ---- Owner panel (secret page: yoursite/#owner) ----
  OWNER_EMAIL: '',
  OWNER_PASSWORD: '',

  // ---- Hidden edit mode (long-press the logo, or tap it 5 times) ----
  // Owner PIN: edit everyone + add/remove team members. Member PINs: edit only their own profile & portfolio.
  // People you add later get their own PIN shown once in the app (you can reset it there).
  OWNER_PIN: '',
  PINS: {
    chilly: '',
    vanta: '',
  },

  // Where accounts and orders are saved (default: ./data). Must be a disk that persists.
  DATA_DIR: '',
};
