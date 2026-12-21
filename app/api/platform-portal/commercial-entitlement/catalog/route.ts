import { NextResponse } from "next/server";
import { buildAdminGrantCatalog } from "@/lib/app-commerce/admin-grant-from-registry";
import type { ProductCatalogLocaleCode } from "@/lib/product-catalog/types";
import { createClient } from "@/lib/supabase/server";
import { loadAuthoritativeVariantsForProducts } from "@/lib/product-catalog/authoritative-pricing";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import { parsePlatformOverviewProducts } from "@/lib/product-catalog/core-products";
import type { ProductVariantDefinition } from "@/lib/product-catalog/variants";
import { getLocale } from "@/lib/i18n/get-locale";

const headers = { "Cache-Control": "no-store" };

const LOCALES = new Set<ProductCatalogLocaleCode>([
  "en",
  "no",
  "sv",
  "da",
  "pl",
  "uk",
  "es",
]);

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
    const sessionLocale = (await getLocale()).trim().toLowerCase();
    const requested = (url.searchParams.get("locale") ?? "").trim().toLowerCase();
    const localeRaw = requested || sessionLocale;
    const locale = (LOCALES.has(localeRaw as ProductCatalogLocaleCode)
      ? localeRaw
      : LOCALES.has(sessionLocale as ProductCatalogLocaleCode)
        ? sessionLocale
        : "en") as ProductCatalogLocaleCode;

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
