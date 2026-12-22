export const SUPPORT_REQUEST_ERROR_CODES = [
  "unauthorized",
  "permission_denied",
  "customer_link_missing",
  "organization_selection_required",
  "contract_missing",
  "read_failed",
  "create_failed",
  "update_failed",
  "reopen_failed",
  "reopen_reason_required",
] as const;

export type SupportRequestErrorCode = (typeof SUPPORT_REQUEST_ERROR_CODES)[number];

export function classifySupportRpcError(message: string | null | undefined): SupportRequestErrorCode {
  const text = (message ?? "").toLowerCase();
  if (!text) return "read_failed";
  if (/support_customer_link_missing|customer.?link/.test(text)) return "customer_link_missing";
  if (/support_organization_selection_required|selection_required/.test(text)) {
    return "organization_selection_required";
  }
  if (/could not find|does not exist|schema cache/.test(text)) return "contract_missing";
  if (/active subscription required/.test(text)) return "read_failed";
  if (
    /support_permission_denied|access denied|app portal access denied|permission denied|unauthorized/.test(
      text,
    )
  ) {
    return "permission_denied";
  }
  return "read_failed";
}

export function supportRpcHttpStatus(code: SupportRequestErrorCode): number {
  if (code === "unauthorized") return 401;
  if (code === "contract_missing" || code === "read_failed") return 503;
  if (
    code === "create_failed" ||
    code === "update_failed" ||
    code === "reopen_failed" ||
    code === "reopen_reason_required"
  ) {
    return 400;
  }
  return 403;
}
