/**
 * Stable sales-guide catalog. Article text lives in locale packs.
 * IDs never change with language. Actions point at existing seller routes.
 */

export const SALES_GUIDE_ROUTE = "/app/sales-partner/tools";
export const SALES_GUIDE_SOURCE_REVISION = "2026-12-23";

export const SALES_GUIDE_CATEGORY_IDS = [
  "find",
  "prospect",
  "contact",
  "needs",
  "present",
  "objections",
  "marketing",
  "convert",
  "retain",
  "plan",
  "rules",
] as const;

export type SalesGuideCategoryId = (typeof SALES_GUIDE_CATEGORY_IDS)[number];

export const SALES_GUIDE_ACTION_HREFS = {
  products: "/app/sales-partner/products",
  academy: "/app/sales-partner/academy",
  materials: "/app/sales-partner/materials",
  email: "/app/sales-partner/email-templates",
  campaigns: "/app/sales-partner/links",
  landing: "/app/sales-partner/sales-page",
  leads: "/app/sales-partner/leads",
  customers: "/app/sales-partner/customers",
  sales: "/app/sales-partner/pipeline",
  certificates: "/app/sales-partner/certificates",
  commission: "/app/sales-partner/help/commission",
  support: "/app/sales-partner/help/contact",
} as const;

export type SalesGuideActionId = keyof typeof SALES_GUIDE_ACTION_HREFS;

export type SalesGuideArticleMeta = {
  id: string;
  categoryId: SalesGuideCategoryId;
  action: SalesGuideActionId;
  related: string[];
  product: "kompis_web" | "kompis_bedrift" | "sales_partner" | "general";
};

export const SALES_GUIDE_START_PATH = ["SG01", "SG02", "SG06", "SG11", "SG16", "SG21", "SG46"] as const;

export const SALES_GUIDE_ARTICLES: SalesGuideArticleMeta[] = [
  { id: "SG01", categoryId: "find", action: "products", related: ["SG02", "SG03"], product: "general" },
  { id: "SG02", categoryId: "find", action: "products", related: ["SG01", "SG06"], product: "general" },
  { id: "SG03", categoryId: "find", action: "products", related: ["SG01", "SG16"], product: "kompis_web" },
  { id: "SG04", categoryId: "find", action: "academy", related: ["SG03", "SG20"], product: "kompis_bedrift" },
  { id: "SG05", categoryId: "find", action: "academy", related: ["SG54", "SG31"], product: "sales_partner" },
  { id: "SG06", categoryId: "prospect", action: "leads", related: ["SG02", "SG10"], product: "general" },
  { id: "SG07", categoryId: "prospect", action: "leads", related: ["SG06", "SG51"], product: "general" },
  { id: "SG08", categoryId: "prospect", action: "materials", related: ["SG11", "SG43"], product: "general" },
  { id: "SG09", categoryId: "prospect", action: "materials", related: ["SG32", "SG53"], product: "general" },
  { id: "SG10", categoryId: "prospect", action: "leads", related: ["SG06", "SG19"], product: "general" },
  { id: "SG11", categoryId: "contact", action: "materials", related: ["SG12", "SG51"], product: "general" },
  { id: "SG12", categoryId: "contact", action: "leads", related: ["SG11", "SG18"], product: "general" },
  { id: "SG13", categoryId: "contact", action: "email", related: ["SG51", "SG37"], product: "general" },
  { id: "SG14", categoryId: "contact", action: "products", related: ["SG11", "SG36"], product: "general" },
  { id: "SG15", categoryId: "contact", action: "products", related: ["SG22", "SG16"], product: "general" },
  { id: "SG16", categoryId: "needs", action: "products", related: ["SG17", "SG20"], product: "general" },
  { id: "SG17", categoryId: "needs", action: "academy", related: ["SG16", "SG21"], product: "general" },
  { id: "SG18", categoryId: "needs", action: "leads", related: ["SG12", "SG19"], product: "general" },
  { id: "SG19", categoryId: "needs", action: "products", related: ["SG18", "SG27"], product: "general" },
  { id: "SG20", categoryId: "needs", action: "products", related: ["SG16", "SG54"], product: "general" },
  { id: "SG21", categoryId: "present", action: "materials", related: ["SG22", "SG24"], product: "general" },
  { id: "SG22", categoryId: "present", action: "products", related: ["SG21", "SG37"], product: "general" },
  { id: "SG23", categoryId: "present", action: "products", related: ["SG02", "SG21"], product: "general" },
  { id: "SG24", categoryId: "present", action: "products", related: ["SG27", "SG54"], product: "general" },
  { id: "SG25", categoryId: "present", action: "campaigns", related: ["SG34", "SG54"], product: "general" },
  { id: "SG26", categoryId: "objections", action: "academy", related: ["SG27", "SG55"], product: "general" },
  { id: "SG27", categoryId: "objections", action: "products", related: ["SG24", "SG26"], product: "general" },
  { id: "SG28", categoryId: "objections", action: "products", related: ["SG26", "SG20"], product: "general" },
  { id: "SG29", categoryId: "objections", action: "support", related: ["SG26", "SG55"], product: "general" },
  { id: "SG30", categoryId: "objections", action: "leads", related: ["SG36", "SG39"], product: "general" },
  { id: "SG31", categoryId: "marketing", action: "certificates", related: ["SG05", "SG53"], product: "general" },
  { id: "SG32", categoryId: "marketing", action: "materials", related: ["SG09", "SG33"], product: "general" },
  { id: "SG33", categoryId: "marketing", action: "materials", related: ["SG32", "SG25"], product: "general" },
  { id: "SG34", categoryId: "marketing", action: "campaigns", related: ["SG25", "SG49"], product: "general" },
  { id: "SG35", categoryId: "marketing", action: "campaigns", related: ["SG33", "SG34"], product: "general" },
  { id: "SG36", categoryId: "convert", action: "leads", related: ["SG37", "SG30"], product: "general" },
  { id: "SG37", categoryId: "convert", action: "email", related: ["SG36", "SG13"], product: "general" },
  { id: "SG38", categoryId: "convert", action: "campaigns", related: ["SG25", "SG40"], product: "general" },
  { id: "SG39", categoryId: "convert", action: "leads", related: ["SG36", "SG51"], product: "general" },
  { id: "SG40", categoryId: "convert", action: "sales", related: ["SG48", "SG54"], product: "general" },
  { id: "SG41", categoryId: "retain", action: "customers", related: ["SG42", "SG55"], product: "general" },
  { id: "SG42", categoryId: "retain", action: "customers", related: ["SG41", "SG45"], product: "general" },
  { id: "SG43", categoryId: "retain", action: "materials", related: ["SG08", "SG42"], product: "general" },
  { id: "SG44", categoryId: "retain", action: "products", related: ["SG20", "SG54"], product: "general" },
  { id: "SG45", categoryId: "retain", action: "support", related: ["SG41", "SG53"], product: "general" },
  { id: "SG46", categoryId: "plan", action: "products", related: ["SG01", "SG47"], product: "general" },
  { id: "SG47", categoryId: "plan", action: "leads", related: ["SG46", "SG50"], product: "general" },
  { id: "SG48", categoryId: "plan", action: "campaigns", related: ["SG40", "SG49"], product: "general" },
  { id: "SG49", categoryId: "plan", action: "campaigns", related: ["SG34", "SG48"], product: "general" },
  { id: "SG50", categoryId: "plan", action: "academy", related: ["SG47", "SG55"], product: "general" },
  { id: "SG51", categoryId: "rules", action: "support", related: ["SG13", "SG52"], product: "general" },
  { id: "SG52", categoryId: "rules", action: "support", related: ["SG51", "SG07"], product: "general" },
  { id: "SG53", categoryId: "rules", action: "materials", related: ["SG31", "SG32"], product: "general" },
  { id: "SG54", categoryId: "rules", action: "certificates", related: ["SG05", "SG25"], product: "general" },
  { id: "SG55", categoryId: "rules", action: "support", related: ["SG50", "SG29"], product: "general" },
];

export const SALES_GUIDE_FAQ_IDS = [
  "F01", "F02", "F03", "F04", "F05", "F06", "F07", "F08", "F09", "F10",
  "F11", "F12", "F13", "F14", "F15", "F16", "F17", "F18", "F19", "F20",
  "F21", "F22", "F23", "F24", "F25", "F26", "F27", "F28", "F29", "F30",
] as const;

export function salesGuideArticleHref(id: string): string {
  return `${SALES_GUIDE_ROUTE}?article=${encodeURIComponent(id)}`;
}

export function salesGuideFaqHref(id: string): string {
  return `${SALES_GUIDE_ROUTE}?faq=${encodeURIComponent(id)}`;
}
