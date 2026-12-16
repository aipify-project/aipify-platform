/**
 * Sealed manifest ↔ canonical catalog reconciliation (display authority).
 * Compares sealed LIVE owner manifests to catalog builders — never invents amounts.
 * Optional Core snapshot can attach observed amount mismatches when available.
 */

import {
  getCommercialProductKnowledge,
  type CommercialPlanKnowledge,
} from "@/lib/app-commerce/commercial-product-knowledge";
import {
  STRIPE_LIVE_BOOKING_PRICE_MANIFEST_V1,
  STRIPE_LIVE_RENTAL_PRICE_MANIFEST_V1,
} from "@/lib/app-commerce/stripe-live-booking-rental-manifest-v1";
import { STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1 } from "@/lib/app-commerce/stripe-live-owner-price-manifest-v1";
import { STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2 } from "@/lib/app-commerce/stripe-live-space-pack-manifest-v2";
import { STRIPE_LIVE_STORAGE_PRICE_MANIFEST_V2 } from "@/lib/app-commerce/stripe-live-storage-manifest-v2";
import { listPresentInCatalogSealedFamilies } from "./sealed-family-display";
import { buildSealedAddonCatalogProducts } from "./sealed-addon-catalog";

export type CatalogReconcileSeverity = "info" | "warning" | "blocker";

export type CatalogReconcileFinding = {
  code:
    | "family_plans_ok"
    | "addon_matrix_ok"
    | "missing_interval_pair"
    | "unbound_stripe_price"
    | "knowledge_manifest_drift"
    | "core_amount_mismatch"
    | "duplicate_manifest_key";
  severity: CatalogReconcileSeverity;
  scope: string;
  detail: string;
};

export type CatalogReconcileReport = {
  generatedAt: string;
  ok: boolean;
  findings: CatalogReconcileFinding[];
  familyPlanCount: number;
  addonPlanCount: number;
};

export type CoreObservedPrice = {
  productKey: string;
  variantKey: string;
  interval: "month" | "year" | "one_time";
  amountMajor: number;
  currency: string;
};

function tierKey(manifestKey: string): string {
  return manifestKey.replace(/_month$|_year$|_one_time$/, "");
}

function findIntervalPairs(
  rows: ReadonlyArray<{ manifestKey: string; interval: string }>,
  scope: string,
): CatalogReconcileFinding[] {
  const byTier = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = tierKey(row.manifestKey);
    const set = byTier.get(key) ?? new Set<string>();
    set.add(row.interval);
    byTier.set(key, set);
  }
  const out: CatalogReconcileFinding[] = [];
  for (const [tier, intervals] of byTier) {
    if (intervals.has("month") && !intervals.has("year") && !intervals.has("one_time")) {
      out.push({
        code: "missing_interval_pair",
        severity: "warning",
        scope: `${scope}:${tier}`,
        detail: "Month price present without year pair in sealed manifest.",
      });
    }
    if (intervals.has("year") && !intervals.has("month") && !intervals.has("one_time")) {
      out.push({
        code: "missing_interval_pair",
        severity: "warning",
        scope: `${scope}:${tier}`,
        detail: "Year price present without month pair in sealed manifest.",
      });
    }
  }
  return out;
}

function uniqueKeys(
  rows: ReadonlyArray<{ manifestKey: string }>,
  scope: string,
): CatalogReconcileFinding[] {
  const seen = new Set<string>();
  const out: CatalogReconcileFinding[] = [];
  for (const row of rows) {
    if (seen.has(row.manifestKey)) {
      out.push({
        code: "duplicate_manifest_key",
        severity: "blocker",
        scope: `${scope}:${row.manifestKey}`,
        detail: "Duplicate manifestKey in sealed source.",
      });
    }
    seen.add(row.manifestKey);
  }
  return out;
}

function knowledgeMatchesManifest(
  family: string,
  plans: CommercialPlanKnowledge[],
  manifestByKey: Map<string, { unitAmountMinor: number; currency: string }>,
): CatalogReconcileFinding[] {
  const out: CatalogReconcileFinding[] = [];
  for (const plan of plans) {
    const row = manifestByKey.get(plan.manifestKey);
    if (!row) {
      out.push({
        code: "knowledge_manifest_drift",
        severity: "blocker",
        scope: `${family}:${plan.manifestKey}`,
        detail: "Knowledge plan missing from sealed manifest map.",
      });
      continue;
    }
    if (row.unitAmountMinor !== plan.unitAmountMinor || row.currency !== plan.currency) {
      out.push({
        code: "knowledge_manifest_drift",
        severity: "blocker",
        scope: `${family}:${plan.manifestKey}`,
        detail: "Knowledge amount/currency differs from sealed manifest.",
      });
    }
  }
  return out;
}

/**
 * Pure reconciliation of sealed manifests ↔ catalog display builders.
 * Pass `coreObserved` only when Core SALE variants were loaded for the tenant.
 */
export function reconcileSealedCatalogAgainstCanonical(input?: {
  coreObserved?: CoreObservedPrice[];
}): CatalogReconcileReport {
  const findings: CatalogReconcileFinding[] = [];
  const manifestByKey = new Map<string, { unitAmountMinor: number; currency: string }>();

  const ownerRows = [...STRIPE_LIVE_OWNER_PRICE_MANIFEST_V1];
  const bookingRows = [...STRIPE_LIVE_BOOKING_PRICE_MANIFEST_V1];
  const rentalRows = [...STRIPE_LIVE_RENTAL_PRICE_MANIFEST_V1];
  const storageRows = [...STRIPE_LIVE_STORAGE_PRICE_MANIFEST_V2];
  const spaceRows = [...STRIPE_LIVE_SPACE_PACK_PRICE_MANIFEST_V2];

  for (const row of [...ownerRows, ...bookingRows, ...rentalRows, ...storageRows, ...spaceRows]) {
    manifestByKey.set(row.manifestKey, {
      unitAmountMinor: row.unitAmountMinor,
      currency: row.currency,
    });
  }

  findings.push(...uniqueKeys(ownerRows, "owner"));
  findings.push(...uniqueKeys(bookingRows, "booking"));
  findings.push(...uniqueKeys(rentalRows, "rental"));
  findings.push(...uniqueKeys(storageRows, "storage"));
  findings.push(...uniqueKeys(spaceRows, "space_pack"));

  findings.push(...findIntervalPairs(ownerRows, "owner"));
  findings.push(...findIntervalPairs(bookingRows, "booking"));
  findings.push(...findIntervalPairs(rentalRows, "rental"));
  findings.push(...findIntervalPairs(storageRows, "storage"));
  findings.push(...findIntervalPairs(spaceRows, "space_pack"));

  let familyPlanCount = 0;
  for (const family of listPresentInCatalogSealedFamilies()) {
    const knowledge = getCommercialProductKnowledge(family);
    familyPlanCount += knowledge.plans.length;
    findings.push(...knowledgeMatchesManifest(family, knowledge.plans, manifestByKey));
    if (knowledge.plans.length > 0) {
      findings.push({
        code: "family_plans_ok",
        severity: "info",
        scope: family,
        detail: `${knowledge.plans.length} sealed plan rows mapped for catalog display.`,
      });
    }
  }

  const addons = buildSealedAddonCatalogProducts(new Set());
  let addonPlanCount = 0;
  for (const product of addons) {
    addonPlanCount += product.plans?.length ?? 0;
  }
  findings.push({
    code: "addon_matrix_ok",
    severity: "info",
    scope: "addons",
    detail: `${addons.length} add-on catalog products · ${addonPlanCount} plan tiers.`,
  });

  for (const row of spaceRows) {
    if (!row.stripePriceId) {
      findings.push({
        code: "unbound_stripe_price",
        severity: "info",
        scope: row.manifestKey,
        detail: "Space pack display price has no stripePriceId until owner bind YES.",
      });
    }
  }

  if (input?.coreObserved?.length) {
    for (const observed of input.coreObserved) {
      const candidates = [...manifestByKey.entries()].filter(([key]) =>
        key.includes(observed.variantKey) || key.includes(observed.productKey),
      );
      for (const [key, row] of candidates) {
        if (!key.includes(observed.interval === "one_time" ? "one_time" : observed.interval)) {
          continue;
        }
        const major = row.unitAmountMinor / 100;
        if (Math.abs(major - observed.amountMajor) > 0.009) {
          findings.push({
            code: "core_amount_mismatch",
            severity: "blocker",
            scope: `${observed.productKey}:${observed.variantKey}:${observed.interval}`,
            detail: `Core ${observed.amountMajor} ${observed.currency} ≠ sealed ${major} (${key}).`,
          });
        }
      }
    }
  }

  const ok = !findings.some((f) => f.severity === "blocker");
  return {
    generatedAt: new Date().toISOString(),
    ok,
    findings,
    familyPlanCount,
    addonPlanCount,
  };
}
