/**
 * Localize Platform dashboard latest-sale product and payment labels.
 * Never surface raw product keys or provider codes as primary UI text.
 */

export type DashboardSaleProductLabelMap = Record<string, string>;

const PRODUCT_KEY_ALIASES: Record<string, string> = {
  sales_partner_commercial: "sales_partner",
  sales_partner: "sales_partner",
  kompis_web: "kompis_web",
  website_kompis: "kompis_web",
  kompis_web_extra_domain: "kompis_web",
  kompis_bedrift: "kompis_bedrift",
  kompis_bedrift_extra_employee: "kompis_bedrift",
  design_pack: "design_pack",
  app_subscription: "app_subscription",
  app_license: "app_subscription",
};

const PAYMENT_STATUS_ALIASES: Record<string, string> = {
  paid: "paid",
  succeeded: "paid",
  complete: "paid",
  pending: "pending",
  processing: "pending",
  failed: "failed",
  refunded: "refunded",
  cancelled: "cancelled",
  canceled: "cancelled",
};

export function normalizeDashboardSaleProductKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  if (PRODUCT_KEY_ALIASES[key]) return PRODUCT_KEY_ALIASES[key];
  if (key.startsWith("kompis_web_")) return "kompis_web";
  if (key.startsWith("kompis_bedrift_")) return "kompis_bedrift";
  if (key.startsWith("sales_partner_")) return "sales_partner";
  return key;
}

export function localizeDashboardSaleProduct(input: {
  productKey: string | null | undefined;
  labels: DashboardSaleProductLabelMap;
  unknownLabel: string;
}): string {
  const normalized = normalizeDashboardSaleProductKey(input.productKey);
  if (!normalized) return input.unknownLabel;
  return input.labels[normalized] ?? input.labels[input.productKey?.trim() ?? ""] ?? input.unknownLabel;
}

export function localizeDashboardSalePaymentStatus(input: {
  paymentStatus: string | null | undefined;
  labels: Record<string, string>;
  unknownLabel: string;
}): string {
  const raw = (input.paymentStatus ?? "").trim().toLowerCase();
  if (!raw) return input.unknownLabel;
  const alias = PAYMENT_STATUS_ALIASES[raw] ?? raw;
  return input.labels[alias] ?? input.labels[raw] ?? input.unknownLabel;
}
