/**
 * Annual savings from approved month + year amounts for the same plan/tier.
 * Never invents prices — returns null when either amount is missing or year is not cheaper.
 */

export type AnnualSavingsResult = {
  /** Major units saved vs paying monthly for 12 months. */
  savingsMajor: number;
  monthlyEquivalentMajor: number;
  yearlyMajor: number;
};

/**
 * Compare one-year prepaid price to 12× monthly for the same capacity/tier.
 * Both amounts must be finite major units from the same approved pricing model.
 */
export function computeAnnualSavings(
  monthlyMajor: number | null | undefined,
  yearlyMajor: number | null | undefined,
): AnnualSavingsResult | null {
  if (
    monthlyMajor == null ||
    yearlyMajor == null ||
    !Number.isFinite(monthlyMajor) ||
    !Number.isFinite(yearlyMajor) ||
    monthlyMajor < 0 ||
    yearlyMajor < 0
  ) {
    return null;
  }
  const monthlyEquivalentMajor = monthlyMajor * 12;
  const savingsMajor = monthlyEquivalentMajor - yearlyMajor;
  if (savingsMajor <= 0) return null;
  return { savingsMajor, monthlyEquivalentMajor, yearlyMajor };
}
