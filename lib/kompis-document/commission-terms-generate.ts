/**
 * Kompis one-click seller & commission terms generation.
 * Uses only server-resolved facts — never invents rates, payouts, or legal guarantees.
 * Reuses existing seller-commission-terms document contract (Agent 1 Core).
 */

import { assertTermsAreNotCommissionEngine } from "@/lib/sales-partner-commercial-product/seller-commission-terms";
import {
  fillCommissionTermsCopy,
  getCommissionTermsCopy,
} from "./commission-terms-copy";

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

export type CommissionTermsRateGap =
  | "missing_products"
  | "unpublished_rates"
  | "unconfigured_rates"
  | "retrieve_failed"
  | null;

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
  futurePurchaseSummary?: string | null;
  rateGap?: CommissionTermsRateGap;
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

function variantRatesClarificationKey(gap: CommissionTermsRateGap | undefined): string {
  if (gap === "unpublished_rates") return "variant_rates_unpublished";
  if (gap === "unconfigured_rates") return "variant_rates_unconfigured";
  if (gap === "retrieve_failed") return "core_facts_unavailable";
  return "variant_rates";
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
        key: f.key === "variant_rates" ? variantRatesClarificationKey(input.rateGap) : f.key,
        question: f.key,
      })),
    };
  }

  const copy = getCommissionTermsCopy(input.sourceLocale);
  const company = input.companyDisplayName!.trim();
  const paying = (input.payingEntityName || company).trim();
  const rates = input.variantRateSummaries.map((r) => r.trim()).filter(Boolean);
  const freeTrial =
    input.freeTrialQualifies === null
      ? copy.freeTrialUnknown
      : input.freeTrialQualifies
        ? copy.freeTrialMayQualify
        : copy.freeTrialDoesNotQualify;
  const renewal =
    input.oneTimeCommissionOnly === true
      ? copy.renewalOneTime
      : input.oneTimeCommissionOnly === false
        ? copy.renewalFollowsRules
        : copy.renewalUnknown;

  const title = fillCommissionTermsCopy(copy.title, { company });
  const bodyHtml = [
    section(copy.sellerRelationship, [
      fillCommissionTermsCopy(copy.sellerRelationshipBody, { company }),
      copy.sellerRelationshipIndependence,
    ]),
    section(copy.commission, [
      fillCommissionTermsCopy(copy.monthlyLead, { rule: input.monthlyQualificationRule ?? "" }),
      fillCommissionTermsCopy(copy.annualLead, { rule: input.annualQualificationRule ?? "" }),
      fillCommissionTermsCopy(copy.ratesLead, { rates: rates.join(" · ") }),
      freeTrial,
      renewal,
      input.futurePurchaseSummary?.trim() || copy.futurePurchaseNotConfigured,
    ]),
    section(copy.settlement, [
      input.payoutPolicySummary ? input.payoutPolicySummary : copy.payoutMissing,
      fillCommissionTermsCopy(copy.paidBy, { paying }),
    ]),
    section(copy.refunds, [
      input.refundPolicySummary ? input.refundPolicySummary : copy.refundMissing,
    ]),
    section(copy.marketing, [copy.marketingApproval, copy.marketingMaterials]),
    section(copy.termination, [copy.terminationBody]),
    section(copy.other, [copy.otherBody, copy.otherReview]),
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
