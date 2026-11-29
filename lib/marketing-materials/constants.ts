/**
 * Marketing Materials Master — activation gates and shared constants.
 * Global boolean flags stay false so Production never flips by accident.
 * Staging activation is env-scoped via activation-gates.ts (Core project ref).
 */

/** Existing CSP Core materials list/upsert/publish/withdraw remain the read/write spine. */
export const MARKETING_MATERIALS_CSP_LIST_RPC = "csp_list_sales_materials" as const;
export const MARKETING_MATERIALS_CSP_UPSERT_RPC = "csp_upsert_sales_material" as const;
export const MARKETING_MATERIALS_CSP_PUBLISH_RPC = "csp_publish_sales_material" as const;
export const MARKETING_MATERIALS_CSP_WITHDRAW_RPC = "csp_withdraw_sales_material" as const;

/**
 * Additive Master V1 RPCs (SQL candidate — not applied until YES).
 * App code must treat these as optional and fail closed when missing.
 */
export const MARKETING_MATERIALS_MASTER_RPCS = [
  "mm_list_categories",
  "mm_upsert_category",
  "mm_list_favorites",
  "mm_toggle_favorite",
  "mm_admin_overview_counts",
  "mm_seller_overview",
] as const;

/**
 * Global/compile-time default — always false.
 * Runtime Staging/Production decisions: isMarketingMaterialsWritesActivated().
 */
export const MARKETING_MATERIALS_WRITES_ACTIVATED = false;

/**
 * Global/compile-time default — always false.
 * Runtime Staging/Production decisions: isMarketingMaterialsStorageActivated().
 */
export const MARKETING_MATERIALS_STORAGE_ACTIVATED = false;

/** Signed URL rest lifetime after issue (seller download / admin upload). */
export const MARKETING_MATERIALS_SIGNED_URL_TTL_SECONDS = 120 as const;

/** Enterprise / licensed company programs — fail-closed until Agent 1 contract proves ready. */
export const MARKETING_MATERIALS_ENTERPRISE_PROGRAMS_ACTIVATED = false;

/** V1 candidate — Staging apply aborted (syntax). Kept for audit; do not reapply. */
export const MARKETING_MATERIALS_SQL_CANDIDATE_PATH =
  "docs/platform/sql-candidates/marketing_materials_complete_master_v1.sql" as const;

export const MARKETING_MATERIALS_SQL_CANDIDATE_SHA256 =
  "d6d955219adb5ef8b4d767b66d8ab05dda02526a6da58d702006fa983942a76e" as const;

/** V2 candidate — Staging applied 2026-11-28 (ledger marketing_materials_complete_master_v2). */
export const MARKETING_MATERIALS_SQL_CANDIDATE_V2_PATH =
  "docs/platform/sql-candidates/marketing_materials_complete_master_v2.sql" as const;

export const MARKETING_MATERIALS_SQL_CANDIDATE_V2_SHA256 =
  "1a55a80b0cc6d321e5e4f221180cf9ce96ea5da827a2b1a6e745e81d0690dd44" as const;

export const MARKETING_MATERIALS_STAGING_CORE_V2_LEDGER_VERSION = "20261128224121" as const;
export const MARKETING_MATERIALS_STAGING_STORAGE_LEDGER_VERSION = "20261128224304" as const;

/** Production Core apply V5 — schema LIVE; app Production flags remain fail-closed until E2E. */
export const MARKETING_MATERIALS_PRODUCTION_CORE_V2_LEDGER_VERSION = "20261129002137" as const;
export const MARKETING_MATERIALS_PRODUCTION_STORAGE_LEDGER_VERSION = "20261129002438" as const;

/** Documentation-only storage note (not executable DDL). */
export const MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_PATH =
  "docs/platform/sql-candidates/marketing_materials_storage_v1.sql" as const;

export const MARKETING_MATERIALS_STORAGE_SQL_CANDIDATE_SHA256 =
  "043d53b8a15d71c3d7f7296783ec19539677ab136feab9ad50e0eac74a0ed50c" as const;

/** Executable private-bucket candidate — Staging applied 2026-11-28. */
export const MARKETING_MATERIALS_STORAGE_EXECUTABLE_PATH =
  "docs/platform/sql-candidates/marketing_materials_storage_executable_v1.sql" as const;

export const MARKETING_MATERIALS_STORAGE_EXECUTABLE_SHA256 =
  "32ce6a4d8fefa7e8fa74d11905a25719687364b6a585e68e63040e4f46335b19" as const;

export const MARKETING_MATERIALS_TYPES = [
  "banner",
  "link",
  "file",
  "email",
] as const;

export type MarketingMaterialType = (typeof MARKETING_MATERIALS_TYPES)[number];

export const MARKETING_MATERIALS_STATUSES = [
  "draft",
  "approved",
  "published",
  "withdrawn",
] as const;

export type MarketingMaterialStatus = (typeof MARKETING_MATERIALS_STATUSES)[number];

/** Aipify internal CSP program — never hardcode a tenant UUID. */
export const MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY = "aipify_partner_internal" as const;

export const MARKETING_MATERIALS_PLATFORM_BASE = "/platform/sellers/materials";
export const MARKETING_MATERIALS_SELLER_BASE = "/app/sales-partner/materials";

export const MARKETING_MATERIALS_PLATFORM_TABS = [
  "overview",
  "banners",
  "links",
  "files",
  "emails",
  "categories",
  "settings",
] as const;

export type MarketingMaterialsPlatformTab =
  (typeof MARKETING_MATERIALS_PLATFORM_TABS)[number];

export const MARKETING_MATERIALS_SELLER_TABS = [
  "overview",
  "banners",
  "links",
  "files",
  "emails",
  "favorites",
] as const;

export type MarketingMaterialsSellerTab =
  (typeof MARKETING_MATERIALS_SELLER_TABS)[number];

/** Allowed downloadable file extensions after Master V1 storage YES (not active now). */
export const MARKETING_MATERIALS_ALLOWED_FILE_EXTENSIONS = [
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "pdf",
  "pptx",
  "ppt",
] as const;

export const MARKETING_MATERIALS_FORBIDDEN_EXTENSIONS = [
  "html",
  "htm",
  "svg",
  "js",
  "mjs",
  "exe",
  "sh",
  "bat",
  "cmd",
  "php",
  "wasm",
] as const;
