/**
 * Google Search Console — read-only readiness + owner setup.
 * GSC_WRITES=NO until separate exact owner YES.
 */

export const GSC_INTEGRATION_POLICY = {
  readsPrepared: true,
  writesAllowed: false,
  sitemapSubmitRequiresYes: true,
  urlInspectionWriteRequiresYes: true,
  propertyHostSuggested: "https://aipify.ai",
} as const;

export type GscReadOnlyStatus = {
  checkedAt: string;
  configured: boolean;
  property: string | null;
  lastSitemapSubmitAt: string | null;
  lastReadAt: string | null;
  coverageStatus: "unavailable" | "ready_for_owner_connect";
  writesAllowed: false;
  setupInstructions: string[];
};

export function getGscReadOnlyStatus(input?: {
  property?: string | null;
  credentialsPresent?: boolean;
}): GscReadOnlyStatus {
  const configured = Boolean(input?.credentialsPresent && input?.property);
  return {
    checkedAt: new Date().toISOString(),
    configured,
    property: input?.property ?? null,
    lastSitemapSubmitAt: null,
    lastReadAt: null,
    coverageStatus: configured ? "ready_for_owner_connect" : "unavailable",
    writesAllowed: false,
    setupInstructions: [
      "Verify Search Console property ownership for https://aipify.ai (DNS or HTML file).",
      "Store OAuth / service credentials only in server secret manager — never in repo or browser.",
      "Enable read-only sitemap list + URL inspection GET after credential YES.",
      "Sitemap submit / indexing writes require a separate exact owner YES (Y3 write pack).",
      "Do not scrape Search Console HTML; use official API only.",
    ],
  };
}

/** Public sitemap paths currently emitted by app/sitemap.ts (inventory for SEO tab). */
export const CURRENT_PUBLIC_SITEMAP_PATHS = [
  "",
  "/privacy",
  "/terms",
  "/growth-partners",
  "/certified-sales-partner",
  "/contact/support",
] as const;
