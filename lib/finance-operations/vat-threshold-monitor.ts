/**
 * VAT threshold monitoring — rolling 12-month qualifying turnover (not cash receipts).
 * 40k warn · 45k push/email intent · 50k critical. No automatic VAT registration.
 */

export const VAT_THRESHOLD_MONITOR_CONTRACT_ID =
  "aipify.finance.vat_threshold_monitor.v4" as const;

/** NOK minor units (øre). Thresholds are 40_000 / 45_000 / 50_000 NOK. */
export const VAT_THRESHOLD_MINOR_NOK = {
  warn: 40_000_00,
  pushEmailIntent: 45_000_00,
  critical: 50_000_00,
} as const;

export type VatThresholdLevel = "none" | "warn" | "push_email_intent" | "critical";

export type VatThresholdAssessment = {
  currency: "nok";
  qualifyingTurnoverMinor: number;
  level: VatThresholdLevel;
  autoRegistrationForbidden: true;
  dedupeKey: string;
  /** Agent 3 owns sends — emit intent only. */
  communicationIntent:
    | null
    | "vat_threshold_warn"
    | "vat_threshold_push_email"
    | "vat_threshold_critical";
  coverageNote: string;
};

export function assessVatThresholdRolling12mo(input: {
  qualifyingTurnoverMinor: number;
  currency?: string;
  organizationId: string;
  periodEndIsoDate: string;
}): VatThresholdAssessment {
  const currency = (input.currency ?? "nok").trim().toLowerCase();
  const amount = Math.max(0, Math.trunc(input.qualifyingTurnoverMinor));
  if (currency !== "nok") {
    return {
      currency: "nok",
      qualifyingTurnoverMinor: amount,
      level: "none",
      autoRegistrationForbidden: true,
      dedupeKey: `vat_threshold:${input.organizationId}:${input.periodEndIsoDate}:fx_unmapped`,
      communicationIntent: null,
      coverageNote:
        "Non-NOK qualifying turnover requires accountant-approved FX/basis before threshold mapping — fail-closed level=none.",
    };
  }

  let level: VatThresholdLevel = "none";
  let communicationIntent: VatThresholdAssessment["communicationIntent"] = null;
  if (amount >= VAT_THRESHOLD_MINOR_NOK.critical) {
    level = "critical";
    communicationIntent = "vat_threshold_critical";
  } else if (amount >= VAT_THRESHOLD_MINOR_NOK.pushEmailIntent) {
    level = "push_email_intent";
    communicationIntent = "vat_threshold_push_email";
  } else if (amount >= VAT_THRESHOLD_MINOR_NOK.warn) {
    level = "warn";
    communicationIntent = "vat_threshold_warn";
  }

  return {
    currency: "nok",
    qualifyingTurnoverMinor: amount,
    level,
    autoRegistrationForbidden: true,
    dedupeKey: `vat_threshold:${input.organizationId}:${input.periodEndIsoDate}:${level}`,
    communicationIntent,
    coverageNote:
      "Use authoritative qualifying turnover across invoice/subscription sources — not cash receipts. Deduplicate before Agent 3 send.",
  };
}
