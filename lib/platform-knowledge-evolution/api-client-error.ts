/**
 * Map Supabase/RPC failures to stable client error codes.
 * Never forward error.message — it may contain function names or SQL details.
 */

export type KnowledgeEvolutionClientErrorCode =
  | "rpc_unavailable"
  | "invalid_response"
  | "action_failed"
  | "load_failed"
  | "classification_pending"
  | "not_approved"
  | "empty_audiences"
  | "missing_visibility_purpose"
  | "merchant_program_scope_required";

export function knowledgeEvolutionRpcClientError(
  error: { message?: string; code?: string } | null,
  kind: "load" | "action" = "load",
): { code: KnowledgeEvolutionClientErrorCode; status: number } {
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
    message.includes("list_knowledge_evolution") ||
    message.includes("list_platform_knowledge_admin_articles") ||
    message.includes("record_platform_knowledge_admin_action");

  if (rpcMissing) {
    return { code: "rpc_unavailable", status: 503 };
  }

  if (kind === "action") {
    if (message.includes("audience classification is pending")) {
      return { code: "classification_pending", status: 409 };
    }
    if (message.includes("must be approved before publish")) {
      return { code: "not_approved", status: 409 };
    }
    if (message.includes("without audiences")) {
      return { code: "empty_audiences", status: 409 };
    }
    if (
      message.includes("faq_display") ||
      message.includes("kompis_retrieval visibility") ||
      message.includes("without faq_display")
    ) {
      return { code: "missing_visibility_purpose", status: 409 };
    }
    if (message.includes("merchant_sales_partner") && message.includes("program_scope")) {
      return { code: "merchant_program_scope_required", status: 409 };
    }
  }

  return {
    code: kind === "action" ? "action_failed" : "load_failed",
    status: 400,
  };
}
