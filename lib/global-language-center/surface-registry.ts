/**
 * Monitored product surfaces for Global Language Center governance.
 * Coverage and English-leak scans report status per surface — not invented percentages.
 */

export const GLOBAL_LANGUAGE_GOVERNANCE_CONTRACT = "global_language_governance_v1_20261206" as const;

export type LanguageSurfaceId =
  | "public_marketing"
  | "public_pricing"
  | "sales_partner"
  | "kompis_web"
  | "customer_app"
  | "platform_admin";

export type LanguageSurfaceDefinition = {
  id: LanguageSurfaceId;
  labelKey: string;
  namespaces: readonly string[];
  /** Dot-path prefixes inside marketing.json (when namespace includes marketing). */
  marketingPathPrefixes: readonly string[];
  customerFacing: boolean;
};

export const LANGUAGE_SURFACE_REGISTRY: readonly LanguageSurfaceDefinition[] = [
  {
    id: "public_marketing",
    labelKey: "publicMarketing",
    namespaces: ["marketing", "landing", "common"],
    marketingPathPrefixes: ["publicPages", "productPageRedesign", "implementationCta", "websiteCompanion"],
    customerFacing: true,
  },
  {
    id: "public_pricing",
    labelKey: "publicPricing",
    namespaces: ["marketing"],
    marketingPathPrefixes: ["pricingPage", "pricing", "packages", "kompisWebSales.pricing"],
    customerFacing: true,
  },
  {
    id: "sales_partner",
    labelKey: "salesPartner",
    namespaces: ["marketing"],
    marketingPathPrefixes: ["publicPlatform.salesPartner", "salesPartner"],
    customerFacing: true,
  },
  {
    id: "kompis_web",
    labelKey: "kompisWeb",
    namespaces: ["marketing"],
    marketingPathPrefixes: ["kompisWebSales", "websiteCompanion"],
    customerFacing: true,
  },
  {
    id: "customer_app",
    labelKey: "customerApp",
    namespaces: ["customerApp", "dashboard", "assistant"],
    marketingPathPrefixes: [],
    customerFacing: true,
  },
  {
    id: "platform_admin",
    labelKey: "platformAdmin",
    namespaces: ["platform"],
    marketingPathPrefixes: [],
    customerFacing: false,
  },
] as const;
