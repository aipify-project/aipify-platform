/**
 * Illustrative commission split for APP previews only.
 * Never authority for paid earnings — Core verified paid net is.
 */

export type CommissionSplitPreviewInput = {
  orderNetMajor: number;
  mode: "fixed" | "percent";
  fixedAmountMajor: number | null;
  percentOfEligible: number | null;
};

export type CommissionSplitPreviewOk = {
  ok: true;
  sellerMajor: number;
  companyMajor: number;
  sellerPercent: number;
  companyPercent: number;
  orderNetMajor: number;
};

export type CommissionSplitPreviewErr = {
  ok: false;
  reason:
    | "empty"
    | "invalid_order"
    | "invalid_commission"
    | "percent_out_of_bounds"
    | "fixed_exceeds_order";
};

export type CommissionSplitPreviewResult = CommissionSplitPreviewOk | CommissionSplitPreviewErr;

export function computeCommissionSplitPreview(
  input: CommissionSplitPreviewInput,
): CommissionSplitPreviewResult {
  const order = input.orderNetMajor;
  if (!Number.isFinite(order) || order <= 0) {
    return { ok: false, reason: "invalid_order" };
  }

  let seller: number | null = null;
  if (input.mode === "fixed") {
    if (input.fixedAmountMajor == null || !Number.isFinite(input.fixedAmountMajor)) {
      return { ok: false, reason: "empty" };
    }
    if (input.fixedAmountMajor < 0) return { ok: false, reason: "invalid_commission" };
    if (input.fixedAmountMajor > order) return { ok: false, reason: "fixed_exceeds_order" };
    seller = Math.round(input.fixedAmountMajor * 100) / 100;
  } else {
    if (input.percentOfEligible == null || !Number.isFinite(input.percentOfEligible)) {
      return { ok: false, reason: "empty" };
    }
    if (input.percentOfEligible < 0 || input.percentOfEligible > 100) {
      return { ok: false, reason: "percent_out_of_bounds" };
    }
    seller = Math.round(((order * input.percentOfEligible) / 100) * 100) / 100;
  }

  const company = Math.round((order - seller) * 100) / 100;
  const sellerPercent = order > 0 ? Math.round((seller / order) * 1000) / 10 : 0;
  const companyPercent = Math.round((100 - sellerPercent) * 10) / 10;

  return {
    ok: true,
    sellerMajor: seller,
    companyMajor: company,
    sellerPercent,
    companyPercent,
    orderNetMajor: Math.round(order * 100) / 100,
  };
}

export function formatMoneyMajor(amount: number, locale: string, currency: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency || "NOK",
      maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}
