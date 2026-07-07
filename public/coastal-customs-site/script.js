const header = document.querySelector("[data-header]");
const menuButton = document.querySelector("[data-menu]");
const nav = document.querySelector("[data-nav]");

menuButton?.addEventListener("click", () => {
  header.classList.toggle("nav-open");
  const isOpen = header.classList.contains("nav-open");
  menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});

nav?.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    header.classList.remove("nav-open");
    menuButton?.setAttribute("aria-label", "Open menu");
  }
});

const packageButtons = document.querySelectorAll("[data-package]");
const packagePanels = document.querySelectorAll("[data-package-panel]");

packageButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selected = button.dataset.package;

    packageButtons.forEach((item) => {
      item.classList.toggle("is-active", item === button);
    });

    packagePanels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.packagePanel === selected);
    });
  });
});

const currencySelect = document.querySelector("[data-currency-select]");
const currencyNote = document.querySelector("[data-currency-note]");
const priceItems = document.querySelectorAll("[data-price][data-gbp]");

const currencies = {
  GBP: { rate: 1, locale: "en-GB", label: "GBP" },
  USD: { rate: 1.27, locale: "en-US", label: "USD" },
  EUR: { rate: 1.17, locale: "de-DE", label: "EUR" },
  CAD: { rate: 1.73, locale: "en-US", label: "CAD" },
  AUD: { rate: 1.94, locale: "en-US", label: "AUD" },
  NZD: { rate: 2.09, locale: "en-US", label: "NZD" },
  SEK: { rate: 13.35, locale: "sv-SE", label: "SEK" },
  NOK: { rate: 13.55, locale: "nb-NO", label: "NOK" },
  DKK: { rate: 8.73, locale: "da-DK", label: "DKK" },
};

const countryCurrencies = {
  GB: "GBP",
  US: "USD",
  IE: "EUR",
  AT: "EUR",
  BE: "EUR",
  CY: "EUR",
  EE: "EUR",
  FI: "EUR",
  FR: "EUR",
  DE: "EUR",
  GR: "EUR",
  IT: "EUR",
  LV: "EUR",
  LT: "EUR",
  LU: "EUR",
  MT: "EUR",
  NL: "EUR",
  PT: "EUR",
  SK: "EUR",
  SI: "EUR",
  ES: "EUR",
  CA: "CAD",
  AU: "AUD",
  NZ: "NZD",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
};

const timezoneCurrencies = {
  "Europe/London": "GBP",
  "Europe/Dublin": "EUR",
  "America/New_York": "USD",
  "America/Detroit": "USD",
  "America/Chicago": "USD",
  "America/Denver": "USD",
  "America/Phoenix": "USD",
  "America/Los_Angeles": "USD",
  "America/Anchorage": "USD",
  "Pacific/Honolulu": "USD",
  "America/Toronto": "CAD",
  "America/Vancouver": "CAD",
  "America/Edmonton": "CAD",
  "America/Winnipeg": "CAD",
  "America/Halifax": "CAD",
  "America/St_Johns": "CAD",
  "Australia/Sydney": "AUD",
  "Australia/Melbourne": "AUD",
  "Australia/Brisbane": "AUD",
  "Australia/Adelaide": "AUD",
  "Australia/Perth": "AUD",
  "Pacific/Auckland": "NZD",
  "Europe/Stockholm": "SEK",
  "Europe/Oslo": "NOK",
  "Europe/Copenhagen": "DKK",
};

const timezonePrefixes = [
  ["Australia/", "AUD"],
  ["Pacific/Auckland", "NZD"],
  ["Europe/", "EUR"],
  ["America/", "USD"],
];

function storageGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore private browsing/storage restrictions.
  }
}

function getRegionFromLocale(locale) {
  if (!locale) return null;

  try {
    if (typeof Intl.Locale === "function") {
      return new Intl.Locale(locale).maximize().region || null;
    }
  } catch {
    // Fall back to parsing below.
  }

  const region = locale
    .split("-")
    .find((part) => /^[a-z]{2}$/i.test(part) && part.length === 2);

  return region ? region.toUpperCase() : null;
}

function detectCurrency() {
  const stored = storageGet("ccs-currency");
  if (stored && currencies[stored]) return stored;

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  if (timezoneCurrencies[timezone]) return timezoneCurrencies[timezone];

  const languages = [
    ...(navigator.languages || []),
    navigator.language,
  ].filter(Boolean);

  for (const language of languages) {
    const region = getRegionFromLocale(language);
    if (region && countryCurrencies[region]) return countryCurrencies[region];
  }

  const timezoneMatch = timezonePrefixes.find(([prefix]) => timezone.startsWith(prefix));
  if (timezoneMatch) return timezoneMatch[1];

  return "GBP";
}

function roundConvertedPrice(value, currency) {
  if (currency === "GBP") return value;
  if (value < 10) return Math.ceil(value);
  return Math.ceil(value / 5) * 5;
}

function formatPrice(gbp, suffix, currency) {
  const config = currencies[currency] || currencies.GBP;
  const converted = roundConvertedPrice(gbp * config.rate, currency);
  const amount = new Intl.NumberFormat(config.locale, {
    currency,
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
    style: "currency",
  }).format(converted);

  return `${amount}${suffix || ""}`;
}

function updateCurrency(currency, shouldSave = false) {
  if (!currencies[currency]) return;

  priceItems.forEach((item) => {
    const gbp = Number(item.dataset.gbp);
    if (!Number.isFinite(gbp)) return;
    item.textContent = formatPrice(gbp, item.dataset.suffix || "", currency);
  });

  if (currencySelect) currencySelect.value = currency;
  if (currencyNote) {
    currencyNote.textContent = `${currencies[currency].label} prices are converted from GBP estimates. Final quotes are confirmed by email.`;
  }
  if (shouldSave) storageSet("ccs-currency", currency);
}

const detectedCurrency = detectCurrency();
updateCurrency(detectedCurrency);

currencySelect?.addEventListener("change", () => {
  updateCurrency(currencySelect.value, true);
});

const revealItems = document.querySelectorAll(".section-reveal");

const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.16 }
);

revealItems.forEach((item) => revealObserver.observe(item));
