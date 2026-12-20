import type { SupabaseClient } from "@supabase/supabase-js";
import type { SharedSellerOptionalFields } from "./shared-application-fields";

export const PUBLIC_SELLER_OPTIONAL_FIELDS_RPC =
  "persist_own_public_seller_optional_application_fields";

export async function persistOwnPublicSellerOptionalFields(
  supabase: SupabaseClient,
  fields: SharedSellerOptionalFields & {
    website?: string | null;
    market?: string | null;
    professional_role?: string | null;
    preferred_locale?: string | null;
  },
): Promise<{ persisted: boolean; reason: string | null }> {
  const { data, error } = await supabase.rpc(PUBLIC_SELLER_OPTIONAL_FIELDS_RPC, {
    p_sales_background: fields.sales_background,
    p_gender: fields.gender,
    p_website: fields.website ?? null,
    p_market: fields.market ?? null,
    p_professional_role: fields.professional_role ?? null,
    p_preferred_locale: fields.preferred_locale ?? null,
  });
  if (error) {
    const message = (error.message || "").toLowerCase();
    if (message.includes("does not exist") || message.includes("could not find")) {
      return { persisted: false, reason: "optional_fields_writer_pending" };
    }
    return { persisted: false, reason: "optional_fields_persist_failed" };
  }
  const row = data && typeof data === "object" ? (data as { ok?: boolean; persisted?: boolean }) : {};
  return {
    persisted: row.ok === true && row.persisted === true,
    reason: row.ok === true ? null : "optional_fields_persist_failed",
  };
}
