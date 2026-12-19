/**
 * SERVER-ONLY: bind a company Academy course to one published merchant product family.
 * Never accepts Aipify platform keys or another tenant's products.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { isAcademyProductId } from "@/lib/certified-sales-partner/academy/product-labels";
import { merchantProductAcademyKey } from "@/lib/certified-sales-partner/academy/product-key";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export type CompanyCourseProductFamily = {
  productId: string;
  productName: string;
  academyKey: string;
};

export async function listPublishedCompanyCourseProductFamilies(
  supabase: SupabaseClient,
): Promise<CompanyCourseProductFamily[]> {
  const { data, error } = await supabase.rpc("list_sales_partner_merchant_products", {
    p_program_key: "tenant_commercial",
    p_published_only: true,
  });
  if (error || !data || typeof data !== "object") return [];
  const payload = data as { ok?: unknown; rows?: unknown };
  if (payload.ok === false) return [];
  const rows = Array.isArray(payload.rows) ? (payload.rows as Record<string, unknown>[]) : [];
  const out: CompanyCourseProductFamily[] = [];
  for (const row of rows) {
    const productId = typeof row.id === "string" ? row.id : "";
    const productName = typeof row.product_name === "string" ? row.product_name.trim() : "";
    const academyKey = merchantProductAcademyKey(productId);
    if (!productId || !productName || !academyKey || isAcademyProductId(academyKey)) continue;
    out.push({ productId, productName, academyKey });
  }
  return out;
}

export async function resolveCompanyCourseProductBinding(input: {
  supabase: SupabaseClient;
  organizationId: string;
  productId: string;
  studioCourseId: string;
}): Promise<
  | { ok: true; productKey: string; productName: string }
  | { ok: false; error: string }
> {
  const families = await listPublishedCompanyCourseProductFamilies(input.supabase);
  const match = families.find((row) => row.productId === input.productId);
  if (!match) return { ok: false, error: "product_family_required" };

  try {
    const admin = createServiceRoleClient();
    const { data: product } = await admin
      .from("csp_sales_products")
      .select("id")
      .eq("product_key", match.academyKey)
      .maybeSingle();
    if (product?.id) {
      const { data: existing } = await admin
        .from("csp_academy_courses")
        .select("id, course_key, published")
        .eq("product_id", product.id)
        .eq("published", true)
        .limit(5);
      const currentKey = `studio_${input.studioCourseId.replace(/-/g, "")}`;
      const duplicate = (existing ?? []).some(
        (row) => typeof row.course_key === "string" && row.course_key !== currentKey,
      );
      if (duplicate) return { ok: false, error: "product_family_course_exists" };
    }
  } catch {
    // Binding still requires a published family; duplicate check is best-effort if Studio rows are unreadable.
  }

  return { ok: true, productKey: match.academyKey, productName: match.productName };
}
