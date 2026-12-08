/**
 * Map Supabase/RPC failures to stable client error codes.
 * Never forward error.message — it may contain function names or SQL details.
 */

export type KnowledgeEvolutionClientErrorCode =
  | "rpc_unavailable"
  | "invalid_response"
  | "action_failed"
  | "load_failed"
  | "publish_not_approved"
  | "publish_empty_audiences"
  | "publish_pending_classification"
  | "publish_missing_visibility";

export function knowledgeEvolutionRpcClientError(
  error: { message?: string; code?: string } | null,
  kind: "load" | "action" = "load",
): { code: KnowledgeEvolutionClientErrorCode; status: number; hint?: string } {
  if (!error) {
    return {
      code: kind === "action" ? "action_failed" : "load_failed",
      status: 500,
    };
  }

  const message = (error.message ?? "").toLowerCase();
  const code = error.code ?? "";

  const rpcMissing =
    code === "PGRST202" ||
    code === "42883" ||
    message.includes("could not find the function") ||
    message.includes("does not exist") ||
    message.includes("get_knowledge_evolution") ||
    message.includes("record_knowledge_evolution") ||
    message.includes("list_knowledge_evolution");

  if (rpcMissing) {
    return { code: "rpc_unavailable", status: 503 };
  }

  if (kind === "action") {
    if (message.includes("must be approved before publish")) {
      return { code: "publish_not_approved", status: 400, hint: error.message };
    }
    if (message.includes("without audiences")) {
      return { code: "publish_empty_audiences", status: 400, hint: error.message };
    }
    if (message.includes("classification is pending")) {
      return {
        code: "publish_pending_classification",
        status: 400,
        hint: error.message,
      };
    }
    if (
      message.includes("visibility purpose") ||
      message.includes("faq_display") ||
      message.includes("kompis_retrieval")
    ) {
      return {
        code: "publish_missing_visibility",
        status: 400,
        hint: error.message,
      };
    }
  }

  return {
    code: kind === "action" ? "action_failed" : "load_failed",
    status: 400,
    hint: error.message,
  };
}