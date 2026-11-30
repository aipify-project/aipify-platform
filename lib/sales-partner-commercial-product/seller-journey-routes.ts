/**
 * Canonical merchant seller journey routes for owner Staging E2E (after Y1–Y7).
 * No mutations from this module.
 */

export const SELLER_JOURNEY_ROUTES = {
  merchantAdminHome: "/app/sales-partner",
  recruitmentSettings: "/app/sales-partner/settings?tab=recruitment",
  recruitmentPreviewApi: "/api/app/sales-partner/recruitment",
  recruitmentPublishApi: "/api/app/sales-partner/recruitment/publish",
  commissionRulesApi: "/api/app/sales-partner/commission-rules",
  sellersApplications: "/app/sales-partner/sellers?tab=applications",
  sellersActivateApi: "/api/app/sales-partner/sellers/activate",
  marketingHub: "/app/sales-partner/marketing",
  marketingAdminPackagesApi: "/api/shared-marketing/packages",
  marketingSellerPackagesApi: "/api/shared-marketing/seller-packages",
  marketingRegistryApi: "/api/shared-marketing/registry",
  sellerSignIn: "/login?next=%2Fapp%2Fsales-partner",
  sellerWorkspace: "/app/sales-partner",
  publicJoinPrefix: "/join/",
} as const;

/** Ordered smoke steps after Staging YES — owner session required; Agent 4 does not impersonate. */
export const SELLER_JOURNEY_SMOKE_STEPS = [
  "M-ADMIN: PATCH recruitment draft → GET reload same fields",
  "M-ADMIN: POST recruitment/publish confirmation=true → public_path set",
  "PUBLIC: open /join/{slug} → apply (separate seller identity)",
  "M-ADMIN: approve/activate via sellers activate API (capacity enforced)",
  "SELLER: login via sellerSignIn → land on seller workspace (not merchant admin settings)",
  "SELLER: GET seller-packages → published only; draft absent",
  "SELLER: personal channel link copy (aipify_sp + aipify_ch)",
  "SYNTHETIC: local_fixture payment → commission ledger view (after conversion YES)",
  "M-ADMIN: unpublish/withdraw marketing → seller list/detail/download denied",
] as const;
