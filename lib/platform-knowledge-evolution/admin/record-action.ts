import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

function rpcMissing(error: { message?: string; code?: string } | null): boolean {
  const message = (error?.message ?? "").toLowerCase();
  const code = error?.code ?? "";
  return (
    code === "PGRST202" ||
    code === "42883" ||
    message.includes("could not find the function") ||
    message.includes("does not exist")
  );
}

/**
 * Prefer the compact admin action RPC when applied.
 * Fall back to the existing center-returning writer until Staging YES.
 */
export async function recordKnowledgeAdminAction(
  supabase: SupabaseClient,
  payload: Record<string, unknown>,
): Promise<{ error: { message?: string; code?: string } | null; articleId: string | null }> {
  const compact = await supabase.rpc("record_platform_knowledge_admin_action", {
    p_payload: payload,
  });
  if (!compact.error) {
    const data = compact.data as { ok?: boolean; article_id?: string } | null;
    return {
      error: data?.ok === false ? { message: "action_failed" } : null,
      articleId: typeof data?.article_id === "string" ? data.article_id : null,
    };
  }
  if (!rpcMissing(compact.error)) {
    return { error: compact.error, articleId: null };
  }
  const fallback = await supabase.rpc("record_knowledge_evolution_action", {
    p_payload: payload,
  });
  return { error: fallback.error, articleId: null };
}
