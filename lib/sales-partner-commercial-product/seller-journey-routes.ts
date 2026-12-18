/**
 * Canonical merchant seller journey routes for owner Staging E2E (after Y1–Y7).
 * No mutations from this module. Growth Partners CSP uses /platform/sellers — never mixed.
 */

export const SELLER_JOURNEY_ROUTES = {
  merchantAdminHome: "/app/sales-partner",
  sellersAdmin: "/app/sales-partner/sellers",
  sellersApplications: "/app/sales-partner/sellers?tab=applications",
  sellersActivateApi: "/api/app/sales-partner/sellers/activate",
  sellersInviteApi: "/api/app/sales-partner/sellers/invite",
  sellersInviteAcceptApi: "/api/app/sales-partner/sellers/invite/accept",
  sellersInviteAcceptPage: "/app/sales-partner/invite/accept",
  sellersInvitationsTab: "/app/sales-partner/sellers?tab=invitations",
  salesRegistration: "/app/sales-partner/sales?tab=sales",
  commissions: "/app/sales-partner/sales?tab=commissions",
  productsAndCommission: "/app/sales-partner/sales?tab=products",
  commissionRulesApi: "/api/app/sales-partner/commission-rules",
  productCommissionsApi: "/api/app/sales-partner/product-commissions",
  recruitmentSettings: "/app/sales-partner/settings?tab=recruitment",
  recruitmentPreviewApi: "/api/app/sales-partner/recruitment",
  recruitmentPublishApi: "/api/app/sales-partner/recruitment/publish",
  marketingHub: "/app/sales-partner/marketing",
  marketingMaterials: "/app/sales-partner/marketing?tab=materials",
  marketingLinks: "/app/sales-partner/marketing?tab=links",
  marketingAdminPackagesApi: "/api/shared-marketing/packages",
  marketingSellerPackagesApi: "/api/shared-marketing/seller-packages",
  marketingRegistryApi: "/api/shared-marketing/registry",
  communicationMessages: "/app/sales-partner/messages",
  communicationSettings: "/app/sales-partner/settings?tab=communication",
  sellerSignIn: "/login?next=%2Fapp%2Fsales-partner",
  sellerWorkspace: "/app/sales-partner",
  sellerProfilePayout: "/app/profile?tab=payout",
  publicJoinPrefix: "/join/",
  /** Growth Partners plane — Platform Admin only; never merchant APP admin. */
  growthPartnersSellers: "/platform/sellers",
  growthPartnersMaterials: "/platform/sellers/materials",
  growthPartnersCommissions: "/platform/sellers/commissions",
} as const;

/** Ordered smoke steps after Staging YES — owner session required; Agent 4 does not impersonate. */
export const SELLER_JOURNEY_SMOKE_STEPS = [
  "M-ADMIN: PATCH recruitment draft → GET reload same fields",
  "M-ADMIN: POST recruitment/publish confirmation=true → public_path set",
  "PUBLIC: open /join/{slug} → apply (separate seller identity)",
  "M-ADMIN: approve/activate via sellers activate API (capacity enforced)",
  "M-ADMIN: POST sellers invite → persisted invitation (delivery_status not claimed sent without transport)",
  "INVITEE: open sellersInviteAcceptPage?token=… → auth → POST sellersInviteAcceptApi (token SHA-256 only)",
  "M-ADMIN: invitations tab lists pending via list_sales_partner_seller_invitations when Core present",
  "M-ADMIN: sellers rights — seller cannot open settings/commission writers",
  "M-ADMIN: commission rule save/reload (Y6) → product commission preview",
  "M-ADMIN: sales registration ledger read; unpaid click alone earns no commission",
  "SELLER: login via sellerSignIn → land on seller workspace (not merchant admin settings)",
  "SELLER: GET seller-packages → published only; draft absent",
  "SELLER: personal channel link copy (aipify_sp + aipify_ch)",
  "COMM: Agent 3 TCM messages list/compose on /messages — no parallel mailer",
  "COMM: shared marketing publish notice uses presence adapter only (email=false)",
  "SYNTHETIC: local_fixture payment → commission ledger view (after conversion YES)",
  "M-ADMIN: unpublish/withdraw marketing → seller list/detail/download denied",
  "ISOLATION: Growth Partners /platform/sellers data never appears in merchant APP materials",
] as const;

export const SELLER_JOURNEY_DOMAIN_OWNERS = {
  sellerAdministration: "agent_4",
  commission: "agent_4",
  salesRegistration: "agent_4",
  marketingMaterials: "agent_4_core_agent_2_ui",
  sellerRights: "agent_4",
  communication: "agent_3_contracts_agent_4_emit_only",
  growthPartnersPlane: "agent_4_platform_sellers",
  paymentsEconomy: "agent_1",
} as const;
