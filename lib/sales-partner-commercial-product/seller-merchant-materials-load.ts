/**
 * Published merchant materials for authorized company sellers.
 * Seller-only accounts do not have an APP organization, so owner list/download
 * RPCs that resolve branding organization cannot be the seller consumer.
 * Membership is proven via list_seller_authorized_companies. Drafts stay hidden.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { readSellerAuthorizedCompaniesPayload } from "./seller-authorized-companies-load";

export type SellerMerchantMaterialRow = {
  id: string;
  title: string;
  body: string;
  external_url: string | null;
  status: "published";
  category: string | null;
  original_filename: string | null;
  mime_type: string | null;
  byte_size: number | null;
  created_at: string | null;
  updated_at: string | null;
};

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

async function loadAuthorizedCompanyIds(
  supabase: SupabaseClient,
): Promise<
  | { ok: true; companyIds: string[] }
  | { ok: false; reason: "unavailable" | "no_authorized_company" }
> {
  const { data, error } = await supabase.rpc("list_seller_authorized_companies");
  if (error) return { ok: false, reason: "unavailable" };
  const companiesRead = readSellerAuthorizedCompaniesPayload(data);
  if (!companiesRead.ok) return { ok: false, reason: "unavailable" };
  const companies = companiesRead.companies;
  if (companies.length === 0) return { ok: false, reason: "no_authorized_company" };
  return { ok: true, companyIds: companies.map((company) => company.companyId) };
}

export async function loadPublishedMerchantMaterialsForSeller(input: {
  supabase: SupabaseClient;
}): Promise<
  | { ok: true; materials: SellerMerchantMaterialRow[] }
  | { ok: false; reason: "unavailable" | "no_authorized_company" }
> {
  const companies = await loadAuthorizedCompanyIds(input.supabase);
  if (!companies.ok) return companies;

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  const { data, error } = await admin
    .from("sales_partner_merchant_materials")
    .select(
      "id, title, body, external_url, status, category, original_filename, mime_type, byte_size, created_at, updated_at, owner_tenant_id",
    )
    .in("owner_tenant_id", companies.companyIds)
    .eq("status", "published")
    .order("updated_at", { ascending: false });

  if (error || !Array.isArray(data)) {
    return { ok: false, reason: "unavailable" };
  }

  const materials: SellerMerchantMaterialRow[] = [];
  for (const raw of data) {
    const row = raw as Record<string, unknown>;
    const id = asString(row.id);
    const title = asString(row.title);
    if (!id || !title) continue;
    materials.push({
      id,
      title,
      body: typeof row.body === "string" ? row.body : "",
      external_url: asString(row.external_url),
      status: "published",
      category: asString(row.category),
      original_filename: asString(row.original_filename),
      mime_type: asString(row.mime_type),
      byte_size: asNumber(row.byte_size),
      created_at: asString(row.created_at),
      updated_at: asString(row.updated_at),
    });
  }
  return { ok: true, materials };
}

export async function authorizePublishedMerchantMaterialDownloadForSeller(input: {
  supabase: SupabaseClient;
  materialId: string;
}): Promise<
  | {
      ok: true;
      storage_path: string;
      mime_type: string | null;
      original_filename: string | null;
    }
  | { ok: false; reason: string }
> {
  const companies = await loadAuthorizedCompanyIds(input.supabase);
  if (!companies.ok) {
    return {
      ok: false,
      reason: companies.reason === "unavailable" ? "unavailable" : "seller_not_active",
    };
  }

  let admin;
  try {
    admin = createServiceRoleClient();
  } catch {
    return { ok: false, reason: "unavailable" };
  }

  const { data, error } = await admin
    .from("sales_partner_merchant_materials")
    .select("id, owner_tenant_id, status, storage_path, mime_type, original_filename")
    .eq("id", input.materialId)
    .maybeSingle();

  if (error) return { ok: false, reason: "unavailable" };
  if (!data) return { ok: false, reason: "material_not_found" };

  const ownerTenantId = asString((data as { owner_tenant_id?: unknown }).owner_tenant_id);
  if (!ownerTenantId || !companies.companyIds.includes(ownerTenantId)) {
    return { ok: false, reason: "material_not_found" };
  }
  if ((data as { status?: unknown }).status !== "published") {
    return { ok: false, reason: "material_not_published" };
  }
  const storagePath = asString((data as { storage_path?: unknown }).storage_path);
  if (!storagePath) return { ok: false, reason: "file_not_attached" };

  return {
    ok: true,
    storage_path: storagePath,
    mime_type: asString((data as { mime_type?: unknown }).mime_type),
    original_filename: asString((data as { original_filename?: unknown }).original_filename),
  };
}
