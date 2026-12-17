/**
 * Percent commission settlement — owner-activated 2026-12-17.
 * Basis: net exclusive of VAT after discounts (same as VARIANT_COMMISSION_PERCENT_BASIS).
 * Qualification mirrors fixed Aipify program rules (monthly 2nd period, annual/one-time first,
 * no renewal commissions). Rates persist via existing variant commission Core RPCs.
 */

export const PERCENT_COMMISSION_STATUS = "activated" as const;

/** Legacy alias kept for honest historical docs; no longer returned as runtime block. */
export const PERCENT_COMMISSION_BLOCKED_REASON = "needs_core_contract" as const;

/** Decided money basis — only this option is active in settlement (matches VARIANT_COMMISSION_PERCENT_BASIS). */
export const PERCENT_COMMISSION_ACTIVE_BASIS = "net_ex_vat_after_discount" as const;

/** Historical proposal options (documentation / migration notes). */
export const PERCENT_COMMISSION_BASIS_OPTIONS = [
  "net_ex_vat_after_discount",
  "gross_incl_vat_after_discount",
  "paid_amount_captured",
] as const;

export type PercentCommissionBasisOption = (typeof PERCENT_COMMISSION_BASIS_OPTIONS)[number];

export type PercentCommissionContractProposal = {
  status: typeof PERCENT_COMMISSION_STATUS;
  activeBasis: typeof PERCENT_COMMISSION_ACTIVE_BASIS;
  currency: "must_match_paid_invoice_currency";
  minorUnits: "integer_minor_units_then_round_half_up_to_currency";
  discounts: "apply_before_percent_basis";
  vat: "excluded_from_basis";
  refundsAndChargebacks: "update_status_without_deleting_history";
  partialPayments: "accrue_only_on_captured_portion_of_selected_basis";
  priceVersion: "bind_to_invoice_line_product_and_rate_version_at_capture";
  trial: "no_commission";
  monthlyQualification: "after_second_real_paid_period";
  annualQualification: "after_first_confirmed_annual_payment";
  renewals: "no_recurring_renewal_commission";
  frontendRule: "preview_only_settlement_uses_server_ledger";
};

export const PERCENT_COMMISSION_CONTRACT_PROPOSAL: PercentCommissionContractProposal = {
  status: PERCENT_COMMISSION_STATUS,
  activeBasis: PERCENT_COMMISSION_ACTIVE_BASIS,
  currency: "must_match_paid_invoice_currency",
  minorUnits: "integer_minor_units_then_round_half_up_to_currency",
  discounts: "apply_before_percent_basis",
  vat: "excluded_from_basis",
  refundsAndChargebacks: "update_status_without_deleting_history",
  partialPayments: "accrue_only_on_captured_portion_of_selected_basis",
  priceVersion: "bind_to_invoice_line_product_and_rate_version_at_capture",
  trial: "no_commission",
  monthlyQualification: "after_second_real_paid_period",
  annualQualification: "after_first_confirmed_annual_payment",
  renewals: "no_recurring_renewal_commission",
  frontendRule: "preview_only_settlement_uses_server_ledger",
};

export function isPercentCommissionActivatable(): true {
  return true;
}
