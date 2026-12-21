import { NextResponse } from "next/server";
import { guardPrivilegedPlatformApi } from "@/lib/auth/platform-server-access";
import { resolveConfiguredProductDisplayName } from "@/lib/certified-sales-partner/academy/product-labels";
import { CANONICAL_PRODUCT_REGISTRY } from "@/lib/product-catalog/registry";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

/**
 * Platform Studio product register for Aipify-owned Academy courses.
 * Lists live configured Aipify products. Does not activate products or change prices.
 */
export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const denied = await guardPrivilegedPlatformApi(supabase);
    if (denied) return denied;

    const locale = new URL(request.url).searchParams.get("locale") ?? "en";
    let admin;
    try {
      admin = createServiceRoleClient();
    } catch {
      return NextResponse.json({ error: "platform_products_unavailable" }, { status: 503 });
    }

    const { data, error } = await admin
      .from("csp_sales_products")
      .select("id, product_key, publish_sale, publish_app, master_active")
      .order("product_key", { ascending: true });
    if (error) {
      return NextResponse.json({ error: "platform_products_unavailable" }, { status: 503 });
    }

    const products = (data ?? [])
      .map((row) => {
        const productKey = typeof row.product_key === "string" ? row.product_key.trim() : "";
        const productId = typeof row.id === "string" ? row.id : productKey;
        if (!productKey || !productId) return null;
        const localeKey = (["en", "no", "sv", "da", "pl", "uk", "es"] as const).includes(
          locale as "en" | "no" | "sv" | "da" | "pl" | "uk" | "es",
        )
          ? (locale as "en" | "no" | "sv" | "da" | "pl" | "uk" | "es")
          : "en";
        const registryTitle = CANONICAL_PRODUCT_REGISTRY.find((product) => product.productKey === productKey)
          ?.copy[localeKey]?.title;
        const productName =
          resolveConfiguredProductDisplayName(productKey, locale) || registryTitle?.trim() || "";
        if (!productName) return null;
        return {
          productId,
          productKey,
          productName,
          published: row.publish_sale === true || row.publish_app === true || row.master_active === true,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row != null);

    return NextResponse.json({ products, source: "csp_sales_products" });
  } catch {
    return NextResponse.json({ error: "platform_products_unavailable" }, { status: 500 });
  }
}
