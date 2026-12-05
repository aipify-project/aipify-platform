/**
 * Sales Partner public interest / commercial CTA contract.
 * Checkout remains Agent 1-owned — this module only builds interest intake links
 * with server-validated module + package context when purchaseUiAllowed is false.
 */

import {
  SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS,
  type SalesPartnerCommercialLevelKey,
} from "@/lib/sales-partner-commercial-product/constants";

export const PUBLIC_SALES_PARTNER_INTEREST_INTENT = "sales_partner_interest" as const;
export const PUBLIC_SALES_PARTNER_MODULE = "sales_partner" as const;

export const PUBLIC_SALES_PARTNER_LEVEL_KEYS = [
  "starter",
  "business",
  "professional",
  "enterprise",
] as const satisfies ReadonlyArray<Exclude<SalesPartnerCommercialLevelKey, "custom">>;

export type PublicSalesPartnerLevelKey = (typeof PUBLIC_SALES_PARTNER_LEVEL_KEYS)[number];

export function isPublicSalesPartnerLevelKey(value: unknown): value is PublicSalesPartnerLevelKey {
  return (
    typeof value === "string" &&
    (PUBLIC_SALES_PARTNER_LEVEL_KEYS as readonly string[]).includes(value)
  );
}

export function publicSalesPartnerCapacityForLevel(level: PublicSalesPartnerLevelKey): number {
  return SALES_PARTNER_COMMERCIAL_LEVEL_REQUIREMENTS[level].maxActiveSellers;
}

export function publicSalesPartnerInterestHref(levelKey?: string | null): string {
  const params = new URLSearchParams({
    intent: PUBLIC_SALES_PARTNER_INTEREST_INTENT,
    module: PUBLIC_SALES_PARTNER_MODULE,
  });
  if (isPublicSalesPartnerLevelKey(levelKey)) {
    params.set("level", levelKey);
    params.set("capacity", String(publicSalesPartnerCapacityForLevel(levelKey)));
  }
  return `/contact/support?${params.toString()}`;
}

export type PublicSalesPartnerInterestPrefill = {
  intent: typeof PUBLIC_SALES_PARTNER_INTEREST_INTENT;
  module: typeof PUBLIC_SALES_PARTNER_MODULE;
  level: PublicSalesPartnerLevelKey | null;
  capacity: number | null;
  subject: string;
  message: string;
};

const LEVEL_DISPLAY: Record<PublicSalesPartnerLevelKey, string> = {
  starter: "Starter",
  business: "Business",
  professional: "Professional",
  enterprise: "Enterprise",
};

/**
 * Build interest intake defaults from public query params.
 * Never invent purchase or license state — interest only.
 */
export function buildPublicSalesPartnerInterestPrefill(input: {
  intent?: string | null;
  module?: string | null;
  level?: string | null;
  capacity?: string | null;
  localeLabels?: {
    subjectWithPackage: string;
    subjectGeneral: string;
    messageWithPackage: string;
    messageGeneral: string;
  };
}): PublicSalesPartnerInterestPrefill | null {
  const intent = (input.intent ?? "").trim();
  const moduleKey = (input.module ?? "").trim();
  const isInterest =
    intent === PUBLIC_SALES_PARTNER_INTEREST_INTENT ||
    intent === "sales_partner" ||
    moduleKey === PUBLIC_SALES_PARTNER_MODULE;
  if (!isInterest) return null;

  const level = isPublicSalesPartnerLevelKey(input.level) ? input.level : null;
  const capacity = level
    ? publicSalesPartnerCapacityForLevel(level)
    : null;

  const labels = input.localeLabels ?? {
    subjectWithPackage: "Sales Partner interest — {package} ({capacity} sellers)",
    subjectGeneral: "Sales Partner access interest",
    messageWithPackage:
      "I am interested in Sales Partner {package} ({capacity} active sellers). Please confirm availability and next steps. This is an interest request, not a purchase.",
    messageGeneral:
      "I am interested in Sales Partner access. Please confirm available capacity packages and next steps. This is an interest request, not a purchase.",
  };

  if (level && capacity != null) {
    const packageName = LEVEL_DISPLAY[level];
    return {
      intent: PUBLIC_SALES_PARTNER_INTEREST_INTENT,
      module: PUBLIC_SALES_PARTNER_MODULE,
      level,
      capacity,
      subject: labels.subjectWithPackage
        .replace("{package}", packageName)
        .replace("{capacity}", String(capacity)),
      message: labels.messageWithPackage
        .replace("{package}", packageName)
        .replace("{capacity}", String(capacity)),
    };
  }

  return {
    intent: PUBLIC_SALES_PARTNER_INTEREST_INTENT,
    module: PUBLIC_SALES_PARTNER_MODULE,
    level: null,
    capacity: null,
    subject: labels.subjectGeneral,
    message: labels.messageGeneral,
  };
}
