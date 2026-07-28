// ponytail: static rate table, refresh manually if it drifts. Rates are "1 unit of
// currency = N EUR" — toEur multiplies, fromEur (display conversion) divides.
export const EUR_RATES: Record<string, number> = {
  EUR: 1,
  PLN: 0.235,
  USD: 0.92,
  GBP: 1.17,
};

export const SUPPORTED_DISPLAY_CURRENCIES = ["EUR", "USD", "PLN"] as const;
export type DisplayCurrency = (typeof SUPPORTED_DISPLAY_CURRENCIES)[number];

// shared between BottomBar (writes on selection) and CurrencyRestore (reads on mount)
export const CURRENCY_STORAGE_KEY = "currency";

export const CURRENCY_SYMBOLS: Record<DisplayCurrency, string> = {
  EUR: "€",
  USD: "$",
  PLN: "zł",
};

export function toEur(amount: number, currency: string): number | null {
  const rate = EUR_RATES[currency.toUpperCase()];
  return rate ? Math.round(amount * rate * 100) / 100 : null;
}

export function fromEur(amountEur: number, currency: DisplayCurrency): number {
  return Math.round((amountEur / EUR_RATES[currency]) * 100) / 100;
}

export function formatPrice(amountEur: number, currency: DisplayCurrency): string {
  const amount = fromEur(amountEur, currency);
  const symbol = CURRENCY_SYMBOLS[currency];
  return currency === "PLN" ? `${amount} ${symbol}` : `${symbol}${amount}`;
}
