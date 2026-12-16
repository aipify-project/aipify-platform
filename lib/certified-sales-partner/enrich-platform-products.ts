/**
 * Enrich Platform overview products[] with live Core channel/taxonomy columns.
 * Overview RPC may omit publish_app / title / taxonomy until a later body revision —
 * Platform Admin product register must not invent zeros from missing fields.
 *
 * Feature owner: PLATFORM ADMIN. Service-role read after privileged session gate.
 */
import type { createServiceRoleClient } from "@/lib/supabase/service-role";

type ServiceClient = ReturnType<typeof createServiceRoleClient>;

export type PlatformProductEnrichRow = {
  product_key: string;
  /** Present only when Core table exposes title; otherwise null (registry locale wins). */
  title: string | null;
  sku: string | null;
  currency: string | null;
  fixed_commission_amount: number | null;
  published: boolean | null;
  publish_app: boolean | null;
  publish_sale: boolean | null;
  master_active: boolean | null;
  product_type: string | null;
  category_id: string | null;
  depends_on_product_keys: string[] | null;
  updated_at: string | null;
};

const ENRICH_SELECT_WITH_TITLE =
  "product_key, title, sku, currency, fixed_commission_amount, published, publish_app, publish_sale, master_active, product_type, category_id, depends_on_product_keys, updated_at";

const ENRICH_SELECT_BASE =
  "product_key, sku, currency, fixed_commission_amount, published, publish_app, publish_sale, master_active, product_type, category_id, depends_on_product_keys, updated_at";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function asBool(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))) {
    return Number(value);
  }
  return null;
}

function productKeyOf(row: Record<string, unknown>): string | null {
  const key = asString(row.product_key) ?? asString(row.productKey);
  return key ? key.toLowerCase() : null;
}

/**
 * Merge overview products with Core table rows. Core boolean/taxonomy/title win when present.
 * Preserves overview-only products that lack a Core match (never drop list rows).
 */
export function mergeOverviewProductsWithCoreEnrichment(
  overviewProducts: unknown,
  coreRows: PlatformProductEnrichRow[],
): Record<string, unknown>[] {
  const byKey = new Map(
    coreRows
      .map((row) => [row.product_key.toLowerCase(), row] as const)
      .filter(([key]) => Boolean(key)),
  );

  const overviewList = Array.isArray(overviewProducts) ? overviewProducts : [];
  const seen = new Set<string>();
  const out: Record<string, unknown>[] = [];

  for (const raw of overviewList) {
    const row = asRecord(raw);
    const key = productKeyOf(row);
    if (!key) continue;
    seen.add(key);
    const core = byKey.get(key);
    if (!core) {
      out.push(row);
      continue;
    }
    out.push({
      ...row,
      product_key: key,
      title: core.title ?? asString(row.title),
      sku: core.sku ?? asString(row.sku),
      currency: core.currency ?? asString(row.currency),
      fixed_commission_amount:
        core.fixed_commission_amount ?? asNumber(row.fixed_commission_amount ?? row.fixedCommissionAmount),
      published: core.published ?? asBool(row.published),
      publish_app: core.publish_app,
      publish_sale: core.publish_sale,
      master_active: core.master_active,
      product_type: core.product_type ?? asString(row.product_type ?? row.productType),
      category_id: core.category_id ?? asString(row.category_id ?? row.categoryId),
      depends_on_product_keys:
        core.depends_on_product_keys ??
        (Array.isArray(row.depends_on_product_keys) ? row.depends_on_product_keys : null),
      updated_at: core.updated_at ?? asString(row.updated_at ?? row.updatedAt),
    });
  }

  // Core rows not yet present in overview — include so register matches Core identities.
  for (const core of coreRows) {
    const key = core.product_key.toLowerCase();
    if (seen.has(key)) continue;
    out.push({
      id: key,
      product_key: key,
      title: core.title,
      sku: core.sku,
      currency: core.currency,
      fixed_commission_amount: core.fixed_commission_amount,
      published: core.published === true,
      publish_app: core.publish_app,
      publish_sale: core.publish_sale,
      master_active: core.master_active,
      product_type: core.product_type,
      category_id: core.category_id,
      depends_on_product_keys: core.depends_on_product_keys,
      updated_at: core.updated_at,
    });
  }

  return out;
}

function mapEnrichRows(data: unknown[] | null): PlatformProductEnrichRow[] {
  const rows: PlatformProductEnrichRow[] = [];
  for (const raw of data ?? []) {
    const row = asRecord(raw);
    const productKey = productKeyOf(row);
    if (!productKey) continue;
    const depends = row.depends_on_product_keys;
    rows.push({
      product_key: productKey,
      title: asString(row.title),
      sku: asString(row.sku),
      currency: asString(row.currency),
      fixed_commission_amount: asNumber(row.fixed_commission_amount),
      published: asBool(row.published),
      publish_app: asBool(row.publish_app),
      publish_sale: asBool(row.publish_sale),
      master_active: asBool(row.master_active),
      product_type: asString(row.product_type)?.toLowerCase() ?? null,
      category_id: asString(row.category_id)?.toLowerCase() ?? null,
      depends_on_product_keys: Array.isArray(depends)
        ? depends.filter((d): d is string => typeof d === "string")
        : null,
      updated_at: asString(row.updated_at),
    });
  }
  return rows;
}

/** Service-role read of Core commercial product channel columns. */
export async function loadPlatformProductEnrichmentRows(
  admin: ServiceClient,
): Promise<{ ok: true; rows: PlatformProductEnrichRow[] } | { ok: false; detail: string }> {
  const withTitle = await admin
    .from("csp_sales_products")
    .select(ENRICH_SELECT_WITH_TITLE)
    .order("product_key", { ascending: true });

  if (!withTitle.error) {
    return { ok: true, rows: mapEnrichRows(withTitle.data) };
  }

  // Older Core bodies may lack title on csp_sales_products — retry without it.
  const base = await admin
    .from("csp_sales_products")
    .select(ENRICH_SELECT_BASE)
    .order("product_key", { ascending: true });

  if (base.error) {
    return { ok: false, detail: base.error.message };
  }

  return { ok: true, rows: mapEnrichRows(base.data) };
}
