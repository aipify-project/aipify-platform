/**
 * Server helper: load certificate recipient name from auth + optional users row + partner overview.
 */
import type { User } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveCertificateRecipientName } from "./certificate-recipient-name";

function metaString(meta: Record<string, unknown> | undefined, key: string): string | null {
  const v = meta?.[key];
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

export async function resolveCertificateRecipientForUser(input: {
  supabase: SupabaseClient;
  user: User;
  partnerDisplayName: string | null;
}): Promise<string | null> {
  const metadata = (input.user.user_metadata ?? {}) as Record<string, unknown>;
  let profileFullName: string | null = null;
  try {
    const { data } = await input.supabase
      .from("users")
      .select("full_name")
      .eq("auth_user_id", input.user.id)
      .maybeSingle();
    const row = data as { full_name?: unknown } | null;
    if (typeof row?.full_name === "string" && row.full_name.trim()) {
      profileFullName = row.full_name.trim();
    }
  } catch {
    profileFullName = null;
  }

  return resolveCertificateRecipientName({
    partnerDisplayName: input.partnerDisplayName,
    profileFullName,
    authFullName: metaString(metadata, "full_name"),
    authName: metaString(metadata, "name"),
  });
}
