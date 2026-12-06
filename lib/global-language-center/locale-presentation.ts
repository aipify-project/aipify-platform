/**
 * Central locale number / currency presentation for Global Language Center governance.
 * Public commercial pages and Platform should reuse these helpers — do not hardcode en-US separators.
 */

import { toBcp47Locale } from "@/lib/platform-presentation-quality/bcp47";

export const GLOBAL_LOCALE_PRESENTATION_CONTRACT = "global_locale_presentation_v1_20261206" as const;

export function formatLocaleInteger(
  value: number,
  locale: string,
  options?: { maximumFractionDigits?: number },
): string {
  if (!Number.isFinite(value)) return "";
  const bcp = toBcp47Locale(locale);
  try {
    return new Intl.NumberFormat(bcp, {
      maximumFractionDigits: options?.maximumFractionDigits ?? 0,
    })
      .format(value)
      .replace(/\u00a0/g, " ");
  } catch {
    return String(Math.trunc(value));
  }
}

export function formatLocaleCurrency(
  amount: number,
  currency: string,
  locale: string,
  options?: { maximumFractionDigits?: number; minimumFractionDigits?: number },
): string | null {
  if (!Number.isFinite(amount)) return null;
  const code = currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return null;
  const bcp = toBcp47Locale(locale);
  const max = options?.maximumFractionDigits ?? 0;
  const min = options?.minimumFractionDigits ?? max;
  try {
    return new Intl.NumberFormat(bcp, {
      style: "currency",
      currency: code,
      maximumFractionDigits: max,
      minimumFractionDigits: min,
    })
      .format(amount)
      .replace(/\u00a0/g, " ");
  } catch {
    return `${formatLocaleInteger(amount, locale)} ${code}`;
  }
}

/**
 * Public monthly plan price presentation.
 * Norwegian markets prefer "799 kr / måned"; other locales keep currency code + period label.
 */
export function formatLocaleMonthlyPrice(input: {
  amount: number;
  currency: string;
  locale: string;
  periodLabel: string;
}): string {
  const lang = input.locale.trim().toLowerCase().split("-")[0] ?? "en";
  const amountText = formatLocaleInteger(input.amount, input.locale);
  const period = input.periodLabel.trim();
  const currency = input.currency.trim().toUpperCase() || "NOK";

  // Norwegian public pricing convention (existing contract tests).
  if (lang === "no") {
    return `${amountText} kr / ${period}`;
  }

  // Keep stable "NOK 799 / month" shape for English commercial pages.
  if (lang === "en") {
    return `${currency} ${amountText} / ${period}`;
  }

  // Other locales: locale-aware thousand separators + currency code (never invent FX).
  return `${currency} ${amountText} / ${period}`;
}
