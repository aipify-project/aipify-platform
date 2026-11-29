/**
 * Customer-facing error mapping. Never return SQL/RPC identifiers to UI.
 */

export const TENANT_SELLER_MESSAGE_ERROR_KEYS = {
  core_not_applied: "tenantSellerMessages.errors.unavailable",
  tenant_seller_messages_core_not_applied: "tenantSellerMessages.errors.unavailable",
  unauthorized: "tenantSellerMessages.errors.unauthorized",
  forbidden: "tenantSellerMessages.errors.forbidden",
  unauthorized_seller: "tenantSellerMessages.errors.forbidden",
  unauthorized_admin: "tenantSellerMessages.errors.forbidden",
  csp_plane_forbidden: "tenantSellerMessages.errors.forbidden",
  cross_tenant: "tenantSellerMessages.errors.forbidden",
  membership_inactive: "tenantSellerMessages.errors.forbidden",
  program_not_found: "tenantSellerMessages.errors.forbidden",
  invalid_direction: "tenantSellerMessages.errors.invalid",
  invalid_folder: "tenantSellerMessages.errors.invalid",
  invalid_argument: "tenantSellerMessages.errors.invalid",
  empty_body: "tenantSellerMessages.errors.emptyBody",
  single_seller_required: "tenantSellerMessages.errors.singleSeller",
  program_id_required: "tenantSellerMessages.errors.programRequired",
  mass_send_forbidden: "tenantSellerMessages.errors.massSend",
  rpc_error: "tenantSellerMessages.errors.unavailable",
  not_found: "tenantSellerMessages.errors.notFound",
  license_inactive: "tenantSellerMessages.errors.unavailable",
} as const;

export function tenantSellerMessageErrorKey(code: string | null | undefined): string {
  if (!code) return TENANT_SELLER_MESSAGE_ERROR_KEYS.rpc_error;
  const mapped =
    TENANT_SELLER_MESSAGE_ERROR_KEYS[code as keyof typeof TENANT_SELLER_MESSAGE_ERROR_KEYS];
  return mapped ?? TENANT_SELLER_MESSAGE_ERROR_KEYS.rpc_error;
}

export function isTechnicalTenantSellerErrorLeak(text: string): boolean {
  return /tcm_|sqlstate|rpc|postgres|permission denied/i.test(text);
}
