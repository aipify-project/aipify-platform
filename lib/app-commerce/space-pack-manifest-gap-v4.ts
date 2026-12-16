/**
 * V4 — Capacity addon Space Pack gap vs sealed LIVE 51-price bind.
 * LIVE price IDs located 2026-12-16 via Stripe RO (see stripe-live-space-pack-manifest-v2).
 * Core/checkout offer bind still requires YES_PRODUCTION_SPACE_PACK_LIVE_BIND — do not invent IDs.
 */

import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "./stripe-live-owner-price-manifest-v1";
import { listStripeLiveBookingRentalRowsV1 } from "./stripe-live-booking-rental-manifest-v1";
import { STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2 } from "./stripe-live-space-pack-manifest-v2";

/** Finance-master addons — not part of sealed 51 commercial+booking/rental bind. LIVE IDs located. */
export const PROPOSED_SPACE_PACK_ADDONS_V4 = [
  {
    proposalKey: "faq_space_pack_plus_3000",
    labelEn: "FAQ Space Pack +3000",
    unitAmountMonthMinor: 14900,
    unitAmountYearMinor: 149000,
    currency: "nok",
    intervalVariants: ["month", "year"] as const,
    inSealed51Bind: false as const,
    stripePriceIds: [
      "price_1UklBaJYPkrdM68VF1CsitOu",
      "price_1UklDcJYPkrdM68VlhcuTnOc",
    ] as const,
    status: "live_ids_located_core_bind_pending" as const,
  },
  {
    proposalKey: "product_space_pack_plus_50_active_parents",
    labelEn: "Product Space Pack +50 active parent products",
    unitAmountMonthMinor: 19900,
    unitAmountYearMinor: 199000,
    currency: "nok",
    intervalVariants: ["month", "year"] as const,
    inSealed51Bind: false as const,
    stripePriceIds: [
      "price_1UklGWJYPkrdM68VqcsM1NUt",
      "price_1UklGyJYPkrdM68V65wuH8Fl",
    ] as const,
    status: "live_ids_located_core_bind_pending" as const,
  },
] as const;

/** Proposed base FAQ/product quotas — UNCONFIRMED; do not enforce until owner confirms. */
export const PROPOSED_CAPACITY_QUOTAS_UNCONFIRMED_V4 = {
  faqBaseProposed: 6000,
  faqIncludesArchiveScopeProposed: true,
  productActiveParentsProposed: {
    starter: 50,
    business: 100,
    professional: 250,
    enterprise: 500,
  },
  enforcement: "blocked_until_owner_confirmation" as const,
} as const;

export function listSealed51ManifestKeys(): string[] {
  const commercial = STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1.map((r) => r.manifestKey);
  const bookingRental = listStripeLiveBookingRentalRowsV1().map((r) => r.manifestKey);
  return [...commercial, ...bookingRental];
}

export function reportSpacePackGapVsSealed51(): {
  sealedCount: number;
  spacePacksInSealed51: false;
  missingProposalKeys: readonly string[];
  locatedLivePriceIds: readonly string[];
  missingStripePriceIds: readonly never[];
  note: string;
} {
  const sealed = listSealed51ManifestKeys();
  const collision = PROPOSED_SPACE_PACK_ADDONS_V4.filter((p) =>
    sealed.some((k) => k.includes("faq_space") || k.includes("product_space") || k.includes("space_pack")),
  );
  const locatedLivePriceIds = STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2.map((r) => r.stripePriceId);
  return {
    sealedCount: sealed.length,
    spacePacksInSealed51: false,
    missingProposalKeys: PROPOSED_SPACE_PACK_ADDONS_V4.map((p) => p.proposalKey),
    locatedLivePriceIds,
    missingStripePriceIds: [],
    note:
      collision.length === 0
        ? "FAQ/Product Space Pack absent from sealed 51. LIVE price IDs located via Stripe RO 2026-12-16 — Core/checkout bind still requires YES_PRODUCTION_SPACE_PACK_LIVE_BIND (no Stripe create)."
        : "Unexpected space_pack key collision in sealed 51 — investigate before bind.",
  };
}
