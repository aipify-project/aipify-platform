/**
 * Customer Success record classification — distinguish real customers from
 * test/internal rows without deleting or silently excluding unclassified rows.
 * Seller suspension is Agent 4 — not handled here.
 */

export const CUSTOMER_SUCCESS_RECORD_CLASSES = [
  "real",
  "test",
  "internal",
  "unclassified",
] as const;

export type CustomerSuccessRecordClass = (typeof CUSTOMER_SUCCESS_RECORD_CLASSES)[number];

export type CustomerSuccessSuspensionCategory =
  | "customer_suspended"
  | "not_suspended"
  | "unknown";

const TEST_KEY_PATTERN =
  /\b(test|synthetic|demo|fixture|smoke|probe|layout.?test|qa)\b/i;
const INTERNAL_KEY_PATTERN =
  /\b(internal|aipify.?group|platform.?admin|staff.?only)\b/i;
const EXAMPLE_DOMAIN_PATTERN = /\b(example\.com|example\.org|\.invalid)\b/i;

export function classifyCustomerSuccessRecord(input: {
  customerKey?: string | null;
  companyName?: string | null;
  organizationNumber?: string | null;
  primaryDomain?: string | null;
}): CustomerSuccessRecordClass {
  const blob = [
    input.customerKey,
    input.companyName,
    input.organizationNumber,
    input.primaryDomain,
  ]
    .filter(Boolean)
    .join(" ");

  if (!blob.trim()) return "unclassified";

  if (EXAMPLE_DOMAIN_PATTERN.test(blob) || TEST_KEY_PATTERN.test(blob)) {
    return "test";
  }
  if (INTERNAL_KEY_PATTERN.test(blob)) {
    return "internal";
  }
  // Known real-looking commercial identifiers — still unclassified until Core marks class.
  if ((input.organizationNumber ?? "").trim().length >= 5) {
    return "real";
  }
  return "unclassified";
}

/**
 * Customer suspension category only — never seller/partner suspension.
 */
export function classifyCustomerSuspension(input: {
  lifecycleStatus?: string | null;
  agreementStatus?: string | null;
  reasonCodes?: string[] | null;
}): CustomerSuccessSuspensionCategory {
  const lifecycle = (input.lifecycleStatus ?? "").trim().toLowerCase();
  const agreement = (input.agreementStatus ?? "").trim().toLowerCase();
  const reasons = (input.reasonCodes ?? []).map((c) => c.toLowerCase());

  if (
    lifecycle === "suspended" ||
    agreement === "suspended" ||
    reasons.includes("agreement_suspended") ||
    reasons.includes("license_suspended")
  ) {
    return "customer_suspended";
  }

  if (!lifecycle && !agreement && reasons.length === 0) {
    return "unknown";
  }

  return "not_suspended";
}
