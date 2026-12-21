import { NextResponse } from "next/server";
import { buildAdminGrantCatalog } from "@/lib/app-commerce/admin-grant-from-registry";
import { createClient } from "@/lib/supabase/server";
import { loadAuthoritativeVariantsForProducts } from "@/lib/product-catalog/authoritative-pricing";
import { resolveProductCatalogLocale } from "@/lib/product-catalog/catalog-locale";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import { parsePlatformOverviewProducts } from "@/lib/product-catalog/core-products";
import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";
import { getLocale } from "@/lib/i18n/get-locale";

const headers = { "Cache-Control": "no-store" };

/**
 * PLATFORM ADMIN — administrative grant catalog from Canonical Product Registry.
 * Never invents a page-local product list. Optional Core variants enrich plans.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized", code: "unauthorized" }, { status: 401, headers });
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "Forbidden", code: "forbidden" }, { status: 403, headers });
    }

    const url = new URL(request.url);
    const requestedRaw = (url.searchParams.get("locale") ?? "").trim();
    const locale = requestedRaw
      ? resolveProductCatalogLocale(requestedRaw)
      : resolveProductCatalogLocale(await getLocale());
    if (!locale) {
      return NextResponse.json({ error: "Catalog locale is required.", code: "missing_locale_copy" }, { status: 400, headers });
    }

    let coreProducts = null as ReturnType<typeof parsePlatformOverviewProducts> | null;
    try {
      const { data: overview } = await supabase.rpc("csp_platform_overview");
      if (overview) {
        coreProducts = parsePlatformOverviewProducts(overview);
      }
    } catch {
      coreProducts = null;
    }

    const productKeys = CANONICAL_PRODUCT_REGISTRY.map((p) => p.productKey);
    let coreVariantsByKey: Record<string, ProductVariantDefinition[]> | null = null;
    let coreVariantsResolved = false;
    const variantsLoad = await loadAuthoritativeVariantsForProducts(supabase, productKeys);
    if (variantsLoad.ok) {
      coreVariantsByKey = variantsLoad.variantsByProductKey;
      coreVariantsResolved = true;
    }

    const catalog = buildAdminGrantCatalog({
      locale,
      coreProducts,
      coreVariantsByKey,
      coreVariantsResolved,
    });

    return NextResponse.json(catalog, { headers });
  } catch {
    return NextResponse.json(
      { error: "Unable to load administrative grant catalog.", code: "unknown" },
      { status: 500, headers },
    );
  }
}
