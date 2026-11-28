/**
 * Public conversion journey contract (Agent 3 coordination with Agent 1/2).
 * Taxonomy + consent only — no Production events, no Stripe, no secrets.
 */

import {
  CORE_VALIDATED_EVENTS,
  type ProductAnalyticsEventName,
} from "@/lib/product-analytics/events";

export type ConversionJourneyStep = {
  event: ProductAnalyticsEventName;
  owner: "shared" | "agent_1" | "agent_2" | "growth";
  requiresConsent: true;
  requiresCoreValidation: boolean;
  notes: string;
};

/**
 * Ordered public journey: visit → CTA → signup → trial → checkout → purchase → support.
 * Public product/pricing discovery uses page_view on `/` (+ section anchors), not a separate
 * product_view event. APP catalog uses module_view (Agent 2). Purchases stay coreValidated.
 */
export const PUBLIC_CONVERSION_JOURNEY_V3: readonly ConversionJourneyStep[] = [
  {
    event: "page_view",
    owner: "shared",
    requiresConsent: true,
    requiresCoreValidation: false,
    notes: "MarketingAnalyticsShell; SPA dedupe; no Platform/Super. Covers / and /#product/#pricing.",
  },
  {
    event: "partner_referral_visit",
    owner: "growth",
    requiresConsent: true,
    requiresCoreValidation: false,
    notes: "/s/[code] · /p/* — code id only.",
  },
  {
    event: "sign_up",
    owner: "agent_2",
    requiresConsent: true,
    requiresCoreValidation: false,
    notes: "Workspace establish success — Core-validated identity when available.",
  },
  {
    event: "module_view",
    owner: "agent_2",
    requiresConsent: true,
    requiresCoreValidation: false,
    notes: "APP catalog product view — no prices invented for public.",
  },
  {
    event: "trial_start",
    owner: "agent_1",
    requiresConsent: true,
    requiresCoreValidation: true,
    notes: "Core trial window only.",
  },
  {
    event: "begin_checkout",
    owner: "agent_1",
    requiresConsent: true,
    requiresCoreValidation: true,
    notes: "Server-confirmed checkout start; currency/value from Core.",
  },
  {
    event: "purchase",
    owner: "agent_1",
    requiresConsent: true,
    requiresCoreValidation: true,
    notes: "Only after Core-confirmed payment — never client click.",
  },
  {
    event: "module_activate",
    owner: "agent_2",
    requiresConsent: true,
    requiresCoreValidation: true,
    notes: "Core activation success.",
  },
] as const;

export function assertConversionJourneyCoreGates(): {
  ok: true;
  coreValidatedEvents: ProductAnalyticsEventName[];
} {
  const required = PUBLIC_CONVERSION_JOURNEY_V3.filter((s) => s.requiresCoreValidation).map(
    (s) => s.event,
  );
  for (const event of required) {
    if (!CORE_VALIDATED_EVENTS.has(event)) {
      throw new Error(`missing_core_validated_gate:${event}`);
    }
  }
  return { ok: true, coreValidatedEvents: required };
}

export type ConversionJourneyFixture = {
  name: string;
  events: Array<{
    event: ProductAnalyticsEventName;
    coreValidated?: boolean;
    expectGateAllows: boolean;
  }>;
};

/**
 * Gate-only check (no GA4, no window). Used by fixtures — never fires events.
 * Mirrors trackProductEvent core-validation rule.
 */
export function conversionEventGateAllows(
  event: ProductAnalyticsEventName,
  options: { coreValidated?: boolean } = {},
): boolean {
  if (CORE_VALIDATED_EVENTS.has(event) && options.coreValidated !== true) {
    return false;
  }
  return true;
}

/** Local fixtures — never fire against Production. */
export const CONVERSION_JOURNEY_FIXTURES: readonly ConversionJourneyFixture[] = [
  {
    name: "purchase_without_core_validation_blocked",
    events: [{ event: "purchase", coreValidated: false, expectGateAllows: false }],
  },
  {
    name: "purchase_with_core_validation_allowed_in_fixture",
    events: [{ event: "purchase", coreValidated: true, expectGateAllows: true }],
  },
  {
    name: "page_view_consent_path",
    events: [{ event: "page_view", expectGateAllows: true }],
  },
];
