/**
 * SERVER-ONLY: sync Academy Studio publish into seller eligible catalog (csp_academy_courses).
 * Soft-fails when the YES-pack RPC is not yet applied.
 */
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const CSP_SYNC_ACADEMY_STUDIO_TO_SELLER_CATALOG_RPC =
  "csp_sync_academy_studio_to_seller_catalog" as const;
export const CSP_UNPUBLISH_SELLER_CATALOG_COURSE_RPC =
  "csp_unpublish_seller_catalog_course" as const;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isMissingRpc(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("could not find the function") ||
    (m.includes("function") && m.includes("does not exist")) ||
    m.includes("pgrst202") ||
    m.includes("42883")
  );
}

export type StudioCatalogSyncInput = {
  studioCourseId: string;
  courseKey?: string;
  productKey?: string;
  issuerKind?: "platform" | "company";
  issuerOrganizationId?: string;
  audience?: string;
  locale?: string;
  published?: boolean;
};

export async function syncStudioCourseToSellerCatalog(
  supabase: SupabaseClient,
  input: StudioCatalogSyncInput,
): Promise<
  | { ok: true; courseKey: string; cspCourseId: string; rpcUnavailable?: false }
  | { ok: false; error: string; rpcUnavailable?: boolean }
> {
  try {
    const { data, error } = await supabase.rpc(CSP_SYNC_ACADEMY_STUDIO_TO_SELLER_CATALOG_RPC, {
      p_studio_course_id: input.studioCourseId,
      p_course_key: input.courseKey ?? null,
      p_product_key: input.productKey ?? null,
      p_issuer_kind: input.issuerKind ?? "platform",
      p_issuer_organization_id: input.issuerOrganizationId ?? null,
      p_audience: input.audience ?? null,
      p_locale: input.locale ?? "en",
      p_published: input.published ?? true,
    });
    if (error) {
      if (isMissingRpc(error.message ?? "")) {
        return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
      }
      return { ok: false, error: "sync_failed" };
    }
    const row = asRecord(data);
    if (row.ok !== true) {
      return { ok: false, error: typeof row.error === "string" ? row.error : "sync_rejected" };
    }
    if (typeof row.course_key !== "string" || typeof row.csp_course_id !== "string") {
      return { ok: false, error: "sync_invalid_payload" };
    }
    return { ok: true, courseKey: row.course_key, cspCourseId: row.csp_course_id };
  } catch {
    return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
  }
}

export async function unpublishSellerCatalogCourse(
  supabase: SupabaseClient,
  courseKey: string,
): Promise<{ ok: true } | { ok: false; error: string; rpcUnavailable?: boolean }> {
  try {
    const { data, error } = await supabase.rpc(CSP_UNPUBLISH_SELLER_CATALOG_COURSE_RPC, {
      p_course_key: courseKey,
    });
    if (error) {
      if (isMissingRpc(error.message ?? "")) {
        return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
      }
      return { ok: false, error: "unpublish_failed" };
    }
    const row = asRecord(data);
    if (row.ok !== true) {
      return { ok: false, error: typeof row.error === "string" ? row.error : "unpublish_rejected" };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "rpc_unavailable", rpcUnavailable: true };
  }
}
