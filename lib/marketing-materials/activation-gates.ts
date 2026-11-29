/**
 * Marketing Materials activation gates — Staging owner YES (V3/V4).
 * Production Core remains fail-closed until separate Production YES pack.
 */

import {
  AIPIFY_CORE_PRODUCTION_PROJECT_REF,
  AIPIFY_CORE_STAGING_PROJECT_REF,
  resolveConfiguredSupabaseProjectRef,
} from "@/lib/platform-portal/support-center/staging-core-activation";

export {
  AIPIFY_CORE_PRODUCTION_PROJECT_REF,
  AIPIFY_CORE_STAGING_PROJECT_REF,
  resolveConfiguredSupabaseProjectRef,
};

/** Owner YES 2026-11-28 — Staging writers only (auedugihkduoaikfusqe). */
export const MARKETING_MATERIALS_STAGING_WRITES_OWNER_YES = true;

/** Owner YES 2026-11-28 — Staging storage only (auedugihkduoaikfusqe). */
export const MARKETING_MATERIALS_STAGING_STORAGE_OWNER_YES = true;

/** Production writers — require separate YES. Never flip here. */
export const MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES = false;

/** Production storage — require separate YES. Never flip here. */
export const MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES = false;

export type MarketingMaterialsGateCapability = {
  stagingBound: boolean;
  productionBound: boolean;
  projectRef: string | null;
  writersActivated: boolean;
  storageActivated: boolean;
  reason:
    | "staging_core_bound"
    | "production_fail_closed"
    | "unknown_or_unbound_core";
};

export function resolveMarketingMaterialsGateCapability(
  url: string | null | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): MarketingMaterialsGateCapability {
  const projectRef = resolveConfiguredSupabaseProjectRef(url);
  const stagingBound = projectRef === AIPIFY_CORE_STAGING_PROJECT_REF;
  const productionBound = projectRef === AIPIFY_CORE_PRODUCTION_PROJECT_REF;

  if (stagingBound) {
    return {
      stagingBound: true,
      productionBound: false,
      projectRef,
      writersActivated: MARKETING_MATERIALS_STAGING_WRITES_OWNER_YES,
      storageActivated: MARKETING_MATERIALS_STAGING_STORAGE_OWNER_YES,
      reason: "staging_core_bound",
    };
  }

  if (productionBound) {
    return {
      stagingBound: false,
      productionBound: true,
      projectRef,
      writersActivated: MARKETING_MATERIALS_PRODUCTION_WRITES_OWNER_YES,
      storageActivated: MARKETING_MATERIALS_PRODUCTION_STORAGE_OWNER_YES,
      reason: "production_fail_closed",
    };
  }

  return {
    stagingBound: false,
    productionBound: false,
    projectRef,
    writersActivated: false,
    storageActivated: false,
    reason: "unknown_or_unbound_core",
  };
}

export function isMarketingMaterialsWritesActivated(
  url: string | null | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  return resolveMarketingMaterialsGateCapability(url).writersActivated;
}

export function isMarketingMaterialsStorageActivated(
  url: string | null | undefined = process.env.NEXT_PUBLIC_SUPABASE_URL,
): boolean {
  return resolveMarketingMaterialsGateCapability(url).storageActivated;
}
