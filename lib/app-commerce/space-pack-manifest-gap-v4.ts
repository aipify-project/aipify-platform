/**
 * V4 — Capacity addon Space Pack gap vs sealed LIVE 51-price bind.
 * Do not invent Stripe price IDs. Report absence only; bind requires separate YES.
 */

import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "./stripe-live-owner-price-manifest-v1";
import { listStripeLiveBookingRentalRowsV1 } from "./stripe-live-booking-rental-manifest-v1";

/** Finance-master proposed addons — not part of sealed 51 commercial+booking/rental bind. */
export const PROPOSED_SPACE_PACK_ADDONS_V4 = [
  {
    proposalKey: "faq_space_pack_plus_3000",
    labelEn: "FAQ Space Pack +3000",
    unitAmountMonthMinor: 14900,
    unitAmountYearMinor: 149000,
    currency: "nok",
    intervalVariants: ["month", "year"] as const,
    inSealed51Bind: false as const,
    stripePriceIds: [] as const,
    status: "absent_from_sealed_51" as const,
  },
  {
    proposalKey: "product_space_pack_plus_50_active_parents",
    labelEn: "Product Space Pack +50 active parent products",
    unitAmountMonthMinor: 19900,
    unitAmountYearMinor: 199000,
    currency: "nok",
    intervalVariants: ["month", "year"] as const,
    inSealed51Bind: false as const,
    stripePriceIds: [] as const,
    status: "absent_from_sealed_51" as const,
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
  missingStripePriceIds: readonly never[];
  note: string;
} {
  const sealed = listSealed51ManifestKeys();
  const collision = PROPOSED_SPACE_PACK_ADDONS_V4.filter((p) =>
    sealed.some((k) => k.includes("faq_space") || k.includes("product_space") || k.includes("space_pack")),
  );
  return {
    sealedCount: sealed.length,
    spacePacksInSealed51: false,
    missingProposalKeys: PROPOSED_SPACE_PACK_ADDONS_V4.map((p) => p.proposalKey),
    missingStripePriceIds: [],
    note:
      collision.length === 0
        ? "FAQ/Product Space Pack variants are absent from sealed 51. No LIVE price IDs available — authorized restricted RO + separate bind YES required before Core bind."
        : "Unexpected space_pack key collision in sealed 51 — investigate before bind.",
  };
}
