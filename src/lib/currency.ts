/**
 * Money formatting.
 *
 * Amounts arrive from the API as decimal strings, so the helpers accept
 * `string | number`, never throw on bad input, and drop the decimals when the
 * amount is a whole number.
 */

export type AmountInput = string | number | null | undefined;

/**
 * The platform's currency.
 *
 * Enfold bills in Nigerian Naira, so this is what a form starts on and what an
 * amount means when nobody recorded a code. Declared once: a screen that hard-
 * codes its own default eventually disagrees with the ledger.
 */
export const DEFAULT_CURRENCY = "NGN";

function toAmount(value: AmountInput): number | null {
  if (value === null || value === undefined || value === "") return null;
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : null;
}

/** `₦15,000` for a whole amount, `₦15,000.50` otherwise. */
export function formatMoney(amount: AmountInput, currency?: string): string {
  const value = toAmount(amount);
  if (value === null) return "—";
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, {
        style: "currency",
        currency,
        maximumFractionDigits: value % 1 === 0 ? 0 : 2,
      }).format(value);
    } catch {
      /* Unknown currency code: fall through to a plain decimal. */
    }
  }
  return value.toLocaleString(undefined, { maximumFractionDigits: 2 });
}

/** Currency code remains visible where values from multiple currencies share a view. */
export function formatMoneyWithCode(
  amount: AmountInput,
  currency: string,
): string {
  const value = toAmount(amount);
  if (value === null) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency.toUpperCase(),
      currencyDisplay: "code",
      maximumFractionDigits: value % 1 === 0 ? 0 : 2,
    }).format(value);
  } catch {
    return `${currency.toUpperCase()} ${value.toLocaleString(undefined, {
      maximumFractionDigits: 2,
    })}`;
  }
}

/**
 * Abbreviated amount for chart axes, where a full currency string would
 * collide with its neighbours: `15k`, `2.4m`.
 */
export function formatCompactAmount(amount: AmountInput): string {
  const value = toAmount(amount);
  if (value === null) return "—";
  return new Intl.NumberFormat(undefined, {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(value);
}

/** Plain decimal without a currency symbol, for inputs and totals. */
export function formatAmount(amount: AmountInput): string {
  const value = toAmount(amount);
  if (value === null) return "—";
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function sumAmounts(values: AmountInput[]): number {
  return values.reduce<number>(
    (total, value) => total + (toAmount(value) ?? 0),
    0,
  );
}

export { toAmount };
