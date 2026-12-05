/**
 * Map Supabase/RPC failures to stable client error codes.
 * Never forward error.message — it may contain function names or SQL details.
 */

export type KnowledgeEvolutionClientErrorCode =
  | "rpc_unavailable"
  | "invalid_response"
  | "action_failed"
  | "load_failed";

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
    message.includes("list_knowledge_evolution");

  if (rpcMissing) {
    return { code: "rpc_unavailable", status: 503 };
  }

  return {
    code: kind === "action" ? "action_failed" : "load_failed",
    status: 400,
  };
}