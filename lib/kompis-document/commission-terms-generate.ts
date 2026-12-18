/**
 * Kompis one-click seller & commission terms generation.
 * Uses only server-resolved facts — never invents rates, payouts, or legal guarantees.
 * Reuses existing seller-commission-terms document contract (Agent 1 Core).
 */

import { assertTermsAreNotCommissionEngine } from "@/lib/sales-partner-commercial-product/seller-commission-terms";

export type CommissionTermsFactSource =
  | "organization_identity"
  | "product_variant_commission_core"
  | "settlement_configuration_core"
  | "owner_instruction"
  | "missing";

export type CommissionTermsFact = {
  key: string;
  label: string;
  value: string | null;
  source: CommissionTermsFactSource;
  requiredForGeneration: boolean;
};

export type CommissionTermsGenerationFacts = {
  sourceLocale: string;
  companyDisplayName: string | null;
  payingEntityName: string | null;
  monthlyQualificationRule: string | null;
  annualQualificationRule: string | null;
  variantRateSummaries: readonly string[];
  payoutPolicySummary: string | null;
  refundPolicySummary: string | null;
  freeTrialQualifies: boolean | null;
  oneTimeCommissionOnly: boolean | null;
};

export type CommissionTermsClarification = {
  key: string;
  question: string;
};

export type CommissionTermsGenerationResult =
  | {
      ok: true;
      title: string;
      bodyHtml: string;
      sourceLocale: string;
      usedFacts: CommissionTermsFact[];
      legalReviewRecommended: true;
      financialSeparation: ReturnType<typeof assertTermsAreNotCommissionEngine>;
    }
  | {
      ok: false;
      reason: "missing_required_facts";
      clarifications: CommissionTermsClarification[];
      usedFacts: CommissionTermsFact[];
    };

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function section(heading: string, paragraphs: string[]): string {
  const body = paragraphs
    .filter((p) => p.trim())
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("");
  return `<h2>${escapeHtml(heading)}</h2>${body}`;
}

export function collectCommissionTermsFacts(
  input: CommissionTermsGenerationFacts,
): CommissionTermsFact[] {
  return [
    {
      key: "company_display_name",
      label: "Company display name",
      value: input.companyDisplayName,
      source: input.companyDisplayName ? "organization_identity" : "missing",
      requiredForGeneration: true,
    },
    {
      key: "paying_entity",
      label: "Paying entity",
      value: input.payingEntityName,
      source: input.payingEntityName ? "organization_identity" : "missing",
      requiredForGeneration: false,
    },
    {
      key: "monthly_qualification",
      label: "Monthly qualification rule",
      value: input.monthlyQualificationRule,
      source: input.monthlyQualificationRule
        ? "product_variant_commission_core"
        : "missing",
      requiredForGeneration: true,
    },
    {
      key: "annual_qualification",
      label: "Annual qualification rule",
      value: input.annualQualificationRule,
      source: input.annualQualificationRule
        ? "product_variant_commission_core"
        : "missing",
      requiredForGeneration: true,
    },
    {
      key: "variant_rates",
      label: "Configured variant rates",
      value:
        input.variantRateSummaries.length > 0
          ? input.variantRateSummaries.join("; ")
          : null,
      source:
        input.variantRateSummaries.length > 0
          ? "product_variant_commission_core"
          : "missing",
      requiredForGeneration: true,
    },
    {
      key: "payout_policy",
      label: "Payout policy",
      value: input.payoutPolicySummary,
      source: input.payoutPolicySummary ? "settlement_configuration_core" : "missing",
      requiredForGeneration: false,
    },
    {
      key: "refund_policy",
      label: "Refund / cancellation policy",
      value: input.refundPolicySummary,
      source: input.refundPolicySummary ? "settlement_configuration_core" : "missing",
      requiredForGeneration: false,
    },
  ];
}

export function generateCommissionTermsDocument(
  input: CommissionTermsGenerationFacts,
): CommissionTermsGenerationResult {
  const usedFacts = collectCommissionTermsFacts(input);
  const missing = usedFacts.filter((f) => f.requiredForGeneration && !f.value);
  if (missing.length > 0) {
    return {
      ok: false,
      reason: "missing_required_facts",
      usedFacts,
      clarifications: missing.map((f) => ({
        key: f.key,
        question: `Confirm ${f.label} in Sales Partner commercial settings before generating terms.`,
      })),
    };
  }

  const company = input.companyDisplayName!.trim();
  const paying = (input.payingEntityName || company).trim();
  const rates = input.variantRateSummaries.map((r) => r.trim()).filter(Boolean);
  const freeTrial =
    input.freeTrialQualifies === null
      ? "Free registration or trial periods follow the configured product rules and do not create commission unless those rules explicitly qualify them."
      : input.freeTrialQualifies
        ? "Free registration or trial periods may qualify only where the configured product rules say so."
        : "Free registration and trial periods do not qualify for commission.";
  const renewal =
    input.oneTimeCommissionOnly === true
      ? "Ordinary renewal commission is not paid where the configured product rules specify a one-time commission only."
      : input.oneTimeCommissionOnly === false
        ? "Renewal commission follows the configured product rules for each billing interval."
        : "Renewal commission follows the configured product rules; this document does not invent renewal amounts.";

  const title = `${company} — seller and commission terms`;
  const bodyHtml = [
    section("Seller relationship", [
      `${company} engages independent sellers through the Aipify Sales Partner program to introduce eligible customers to configured products.`,
      "Sellers act under these terms and the permissions granted in the seller workspace. These terms do not transfer employment status.",
    ]),
    section("Commission and qualification", [
      `Monthly plans: ${input.monthlyQualificationRule}`,
      `Annual plans: ${input.annualQualificationRule}`,
      `Configured rates (from product commission settings only): ${rates.join(" · ")}`,
      freeTrial,
      renewal,
    ]),
    section("Settlement and payouts", [
      input.payoutPolicySummary
        ? input.payoutPolicySummary
        : "Payout timing and methods follow the company's settlement configuration in Aipify Core. Missing payout settings must be completed before sellers are paid.",
      `Commission is paid by ${paying} according to verified settlement configuration.`,
    ]),
    section("Refunds and cancellations", [
      input.refundPolicySummary
        ? input.refundPolicySummary
        : "If a qualifying order is refunded or cancelled according to product and settlement rules, related commission may be adjusted or withheld as configured. Exact refund windows come from commercial settings — not from this prose alone.",
    ]),
    section("Marketing rules", [
      "Sellers must use truthful claims, respect brand and advertising rules, and must not present Aipify-generated drafts as certified legal advice.",
      "Marketing materials remain subject to company approval where the program requires it.",
    ]),
    section("Termination", [
      "Either party may end the seller relationship according to program rules. Outstanding qualified commission follows settlement configuration at the time of termination.",
    ]),
    section("Company-specific terms", [
      "These terms are company-owned. Rates, qualification triggers, and payouts remain controlled by product and settlement configuration in Aipify — this document is not a calculation engine.",
      "Have a qualified person review before publish. Generated drafts are never auto-published.",
    ]),
  ].join("");

  return {
    ok: true,
    title,
    bodyHtml,
    sourceLocale: input.sourceLocale,
    usedFacts,
    legalReviewRecommended: true,
    financialSeparation: assertTermsAreNotCommissionEngine(),
  };
}
