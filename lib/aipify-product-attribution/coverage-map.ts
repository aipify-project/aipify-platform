/**
 * Verified Product of Aipify integration points — honest coverage, not claimed global.
 * Update when surfaces actually render the shared footer / email block.
 */

export type AttributionCoverageStatus =
  | "wired"
  | "partial"
  | "not_verified"
  | "frozen_out_of_scope";

export type AttributionCoverageRow = {
  surface: string;
  module: string;
  status: AttributionCoverageStatus;
  evidence: string;
  note: string;
};

export const PRODUCT_OF_AIPIFY_COVERAGE_MAP: AttributionCoverageRow[] = [
  {
    surface: "Sales Partner commercial sales page",
    module: "sales_partner",
    status: "wired",
    evidence: "components/app/sales-partner-commercial/SalesPartnerCommercialSalesPage.tsx",
    note: "ProductOfAipifyFooter with click redirect.",
  },
  {
    surface: "Sales Partner branding settings",
    module: "sales_partner",
    status: "wired",
    evidence: "components/app/sales-partner-commercial/SalesPartnerBrandingSettingsPanel.tsx",
    note: "Preview footer; vendor lock enforced in validation.",
  },
  {
    surface: "Sales Partner email HTML renderer",
    module: "sales_partner",
    status: "wired",
    evidence: "lib/sales-partner-commercial-product/email-templates.ts",
    note: "renderAipifySystemEmailFooter in HTML/text; send fail-closed.",
  },
  {
    surface: "Shared Aipify system email footer",
    module: "system_email",
    status: "wired",
    evidence: "lib/aipify-product-attribution/email-system-footer.ts",
    note: "Approved footer + marketing eligibility gate; transport still OFF.",
  },
  {
    surface: "Email Sales Partner track redirect",
    module: "system_email",
    status: "wired",
    evidence: "app/r/email-salepartner/route.ts",
    note: "Fixed allowlist redirect to growth-partners#apply; no open redirect.",
  },
  {
    surface: "Aipify twice-monthly newsletter draft",
    module: "system_email",
    status: "partial",
    evidence: "lib/communication/aipify-newsletter.ts",
    note: "Draft renderer + schedule contract; schedule/audience/transport gated.",
  },
  {
    surface: "Growth Partner communications email",
    module: "partners",
    status: "wired",
    evidence: "lib/partner-communications-email/render-html.ts",
    note: "Shared system footer; recruitment CTA gated by marketingEligible.",
  },
  {
    surface: "Attribution click API",
    module: "aipify_product_attribution",
    status: "wired",
    evidence: "app/api/aipify/product-attribution/click/route.ts",
    note: "Fixed aipify.ai destination; persistence fail-closed.",
  },
  {
    surface: "Seller portal shell",
    module: "certified_sales_partner",
    status: "not_verified",
    evidence: "pending Agent 3 / portal host audit",
    note: "Do not claim global coverage.",
  },
  {
    surface: "Kompis Bedrift system emails",
    module: "kompis_bedrift",
    status: "not_verified",
    evidence: "coordinate Agent 2",
    note: "Shared contract exists; surface wiring not verified here.",
  },
  {
    surface: "Website Kompis public widget",
    module: "website_kompis",
    status: "frozen_out_of_scope",
    evidence: "docs/integrations/website-kompis-public-chain-frozen-contract.md",
    note: "Frozen public chain — no edits without named owner YES.",
  },
  {
    surface: "Platform Analytics aggregates",
    module: "platform_analytics",
    status: "partial",
    evidence: "app/platform/analytics/product-of-aipify/page.tsx",
    note: "Analytics overview returns unavailable until persistence YES.",
  },
  {
    surface: "Sales Partner product admin",
    module: "sales_partner",
    status: "wired",
    evidence: "components/app/sales-partner-commercial/SalesPartnerProductAdminPanel.tsx",
    note: "ProductOfAipifyFooter; catalog writes fail-closed.",
  },
  {
    surface: "Sales Partner onboarding",
    module: "sales_partner",
    status: "wired",
    evidence: "components/app/sales-partner-commercial/SalesPartnerOnboardingPanel.tsx",
    note: "Footer + checklist; never claims complete without Core license.",
  },
];

export function summarizeProductOfAipifyCoverage(): {
  wired: number;
  partial: number;
  notVerified: number;
  frozen: number;
  globalClaimAllowed: false;
} {
  const wired = PRODUCT_OF_AIPIFY_COVERAGE_MAP.filter((r) => r.status === "wired").length;
  const partial = PRODUCT_OF_AIPIFY_COVERAGE_MAP.filter((r) => r.status === "partial").length;
  const notVerified = PRODUCT_OF_AIPIFY_COVERAGE_MAP.filter(
    (r) => r.status === "not_verified",
  ).length;
  const frozen = PRODUCT_OF_AIPIFY_COVERAGE_MAP.filter(
    (r) => r.status === "frozen_out_of_scope",
  ).length;
  return {
    wired,
    partial,
    notVerified,
    frozen,
    globalClaimAllowed: false,
  };
}
