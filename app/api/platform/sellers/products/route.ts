import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { callCspRpc, failClosedJson, validateSalesProductInput } from "@/lib/certified-sales-partner";
import {
  loadPlatformProductEnrichmentRows,
  mergeOverviewProductsWithCoreEnrichment,
} from "@/lib/certified-sales-partner/enrich-platform-products";
import { loadAuthoritativeVariantsForProducts } from "@/lib/product-catalog/authoritative-pricing";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/** Platform Admin product catalogue for sale — fail-closed without Core CSP. */
export async function GET() {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const result = await callCspRpc(supabase, "csp_get_platform_overview");
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status });
    }

    const root: Record<string, unknown> =
      result.data && typeof result.data === "object" && !Array.isArray(result.data)
        ? { ...(result.data as Record<string, unknown>) }
        : { found: true };

    // Enrich channel flags from Core when overview body omits publish_app / taxonomy.
    try {
      const admin = createServiceRoleClient();
      const enrichment = await loadPlatformProductEnrichmentRows(admin);
      if (enrichment.ok) {
        const products = mergeOverviewProductsWithCoreEnrichment(root.products, enrichment.rows);
        root.products = products;
        root.channel_schema = true;
        root.products_total = products.length;
        root.products_published = products.filter((p) => p.publish_sale === true).length;
        root.products_app_published = products.filter((p) => p.publish_app === true).length;
      }
    } catch {
      // Keep overview payload — register stays honest without invented channel flags.
    }

    // Authoritative variant price + commission ranges for Product Center register.
    const overviewProducts = Array.isArray(root.products) ? root.products : [];
    const productKeys = overviewProducts
      .map((row: unknown) => {
        if (!row || typeof row !== "object") return null;
        const key = (row as Record<string, unknown>).product_key;
        return typeof key === "string" ? key : null;
      })
      .filter((key: string | null): key is string => Boolean(key));
    if (productKeys.length > 0) {
      const variants = await loadAuthoritativeVariantsForProducts(supabase, productKeys);
      if (variants.ok) {
        root.core_variants_by_key = variants.variantsByProductKey;
        root.core_variants_resolved = true;
        root.core_variants_failed_keys = variants.failedKeys;
      } else {
        root.core_variants_by_key = null;
        root.core_variants_resolved = false;
      }
    }

    return NextResponse.json(root);
  } catch {
    return NextResponse.json({ error: "products_load_failed" }, { status: 500 });
  }
}

/**
 * Create or update a SALE product (fixed commission + publish_sale).
 * Sends canonical `p_payload` jsonb expected by Core.
 * Accepts legacy `published` and maps it to SALE channel truth.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: "invalid_json" }, { status: 400 });
    }

    const publishedRaw =
      typeof body.publish_sale === "boolean"
        ? body.publish_sale
        : typeof body.publishSale === "boolean"
          ? body.publishSale
          : body.published;

    const validated = validateSalesProductInput({
      productKey: body.product_key ?? body.productKey,
      title: body.title,
      currency: body.currency,
      fixedCommissionAmount: body.fixed_commission_amount ?? body.fixedCommissionAmount,
      published: publishedRaw,
    });
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error, field: validated.field ?? null }, { status: 400 });
    }

    const result = await callCspRpc(supabase, "csp_upsert_sales_product", {
      p_payload: {
        product_key: validated.payload.productKey,
        productKey: validated.payload.productKey,
        title: validated.payload.title,
        currency: validated.payload.currency,
        fixed_commission_amount: validated.payload.fixedCommissionAmount,
        fixedCommissionAmount: validated.payload.fixedCommissionAmount,
        // Canonical SALE flag; legacy published kept for older Core bodies.
        publish_sale: validated.payload.published,
        published: validated.payload.published,
      },
    });
    if (!result.ready) {
      const closed = failClosedJson(result);
      return NextResponse.json(closed.body, { status: closed.status });
    }
    return NextResponse.json(result.data);
  } catch {
    return NextResponse.json({ error: "product_upsert_failed" }, { status: 500 });
  }
}
