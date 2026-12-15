/**
 * Stripe LIVE reconcile status V2 — manifest snapshot without secret access.
 * Actual price retrieve requires owner-authorized STRIPE_SECRET_KEY (never logged).
 */

import {
  listConfiguredCommercialPriceVariantsV1,
  summarizeStripeLiveOwnerManifestV1,
  STRIPE_LIVE_OWNER_MANIFEST_V1_DATE,
  STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1,
} from "./stripe-live-owner-price-manifest-v1";

export type StripeLiveReconcileStatusV2 = {
  manifestDate: string;
  expectedVariants: number;
  rowCount: number;
  explicitPriceIds: number;
  missingPriceIds: number;
  missingKeys: string[];
  /** Explicit ID present in repo ≠ verified against LIVE retrieve. */
  stripeSecretPresent: boolean;
  verifiedAgainstLive: false;
  designPackOneTimeConfigured: boolean;
  starterMonthMissing: boolean;
  displayRows: ReturnType<typeof listConfiguredCommercialPriceVariantsV1>;
  ownerActionIfBlocked: string;
};

export function getStripeLiveReconcileStatusV2(input?: {
  secretPresent?: boolean;
}): StripeLiveReconcileStatusV2 {
  const summary = summarizeStripeLiveOwnerManifestV1();
  const design = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.find(
    (r) => r.manifestKey === "design_pack_one_time",
  );
  const secretPresent =
    input?.secretPresent ?? Boolean(process.env.STRIPE_SECRET_KEY?.trim());

  return {
    manifestDate: STRIPE_LIVE_OWNER_MANIFEST_V1_DATE,
    expectedVariants: summary.expected,
    rowCount: summary.rowCount,
    explicitPriceIds: summary.explicitPriceIds,
    missingPriceIds: summary.missingPriceIds,
    missingKeys: summary.missingKeys,
    stripeSecretPresent: secretPresent,
    verifiedAgainstLive: false,
    designPackOneTimeConfigured: Boolean(design?.stripePriceId),
    starterMonthMissing: summary.missingKeys.includes("sales_partner_starter_month"),
    displayRows: listConfiguredCommercialPriceVariantsV1(),
    ownerActionIfBlocked:
      "Place a restricted LIVE read key in local shell (never paste in chat), then re-run Agent 1 reconcile with STRIPE_SECRET_KEY set — see docs/platform/AIPIFY_STRIPE_LIVE_READONLY_OWNER_ACCESS_INSTRUCTIONS_V1.text",
  };
}
