/**
 * Shared Sales Commission Center numeric presentation.
 * Verified zero → 0 / 0,00 + currency / 0,00 %.
 * Unknown → null (caller shows localized "unverified") — never dash placeholders,
 * never fabricate financial values.
 */

import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";

export type LedgerNumericDisplay =
  | { kind: "count"; text: string }
  | { kind: "money"; text: string }
  | { kind: "percent"; text: string }
  | { kind: "unverified" };

/** Verified count — including zero. Null/NaN → unverified. */
export function formatLedgerCount(value: number | null | undefined): LedgerNumericDisplay {
  if (value == null || !Number.isFinite(value)) return { kind: "unverified" };
  return { kind: "count", text: String(Math.trunc(value)) };
}

/**
 * Money in major units. Verified 0 → locale 0,00 + currency.
 * Missing amount or invalid currency → unverified (no fabricated money).
 */
export function formatLedgerMoneyMajor(
  amount: number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): LedgerNumericDisplay {
  const text = formatAppMoney(amount, currency, locale);
  if (text == null) return { kind: "unverified" };
  return { kind: "money", text };
}

/** Money in minor units (ISO 4217). */
export function formatLedgerMoneyMinor(
  amountMinor: number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): LedgerNumericDisplay {
  if (amountMinor == null || !Number.isFinite(amountMinor)) return { kind: "unverified" };
  return formatLedgerMoneyMajor(amountMinor / 100, currency, locale);
}

/** Percentage with two decimals. Null → unverified. */
export function formatLedgerPercent(
  value: number | null | undefined,
  locale: string,
): LedgerNumericDisplay {
  if (value == null || !Number.isFinite(value)) return { kind: "unverified" };
  try {
    const text = new Intl.NumberFormat(locale, {
      style: "percent",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 100);
    return { kind: "percent", text };
  } catch {
    return { kind: "percent", text: `${value.toFixed(2)} %` };
  }
}

export function ledgerNumericText(
  display: LedgerNumericDisplay,
  unverifiedLabel: string,
): string {
  return display.kind === "unverified" ? unverifiedLabel : display.text;
}
