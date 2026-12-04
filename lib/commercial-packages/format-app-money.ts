/**
 * APP money display — always two fraction digits, never invent 0,00 for unknown.
 * Does not mutate Core amounts; presentation only.
 */

export function formatAppMoney(
  amount: number | null | undefined,
  currency: string | null | undefined,
  locale: string,
): string | null {
  if (amount == null || !Number.isFinite(amount)) return null;
  const code = (currency ?? "").trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) return null;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${code}`;
  }
}
