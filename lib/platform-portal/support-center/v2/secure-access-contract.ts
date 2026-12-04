/**
 * Support Center V2 — Secure Access (high risk, fail-closed).
 *
 * Prefer delegated access / least-privilege temporary accounts.
 * Never accept passwords in ordinary ticket/chat/email free text.
 * No real vault, KMS, provider, or credential collection without a separate
 * security-design YES. Local QA uses synthetic secrets only.
 */

export const SECURE_ACCESS_VAULT_LIVE = false as const;
export const SECURE_ACCESS_CREDENTIAL_COLLECTION_LIVE = false as const;
export const SECURE_ACCESS_DEFAULT_TTL_HOURS = 24 as const;
export const SECURE_ACCESS_ALLOWED_TTL_HOURS = [24, 48, 72] as const;

export type SecureAccessMethod =
  | "delegated_collaborator"
  | "temporary_least_privilege_account"
  | "customer_shared_secret_vault"
  | "blocked_permanent_password";

export type SecureAccessActionId =
  | "request_customer_share"
  | "reveal_reference"
  | "revoke_share"
  | "mark_external_revoke_reminder";

export type SecureAccessGateState = {
  vaultLive: false;
  credentialCollectionLive: false;
  defaultTtlHours: typeof SECURE_ACCESS_DEFAULT_TTL_HOURS;
  allowedTtlHours: typeof SECURE_ACCESS_ALLOWED_TTL_HOURS;
  preferredMethods: readonly SecureAccessMethod[];
  forbiddenByDefault: readonly string[];
};

export function getSecureAccessGateState(): SecureAccessGateState {
  return {
    vaultLive: false,
    credentialCollectionLive: false,
    defaultTtlHours: SECURE_ACCESS_DEFAULT_TTL_HOURS,
    allowedTtlHours: SECURE_ACCESS_ALLOWED_TTL_HOURS,
    preferredMethods: [
      "delegated_collaborator",
      "temporary_least_privilege_account",
    ],
    forbiddenByDefault: [
      "permanent_master_password",
      "mfa_recovery_codes",
      "root_ssh",
      "full_server_access",
      "secrets_in_ticket_body",
      "secrets_in_url_or_browser_storage",
      "secrets_in_logs_analytics_ai_export",
    ],
  };
}

export type SecureAccessActionResult =
  | { ok: false; code: "vault_not_activated" | "forbidden" | "validation"; message: string };

/**
 * All secure-access mutations fail closed until vault YES.
 * Ticket rows may only ever store opaque references + non-sensitive metadata.
 */
export function attemptSecureAccessAction(input: {
  action: SecureAccessActionId;
  ticketId: string;
  actorAuthorized: boolean;
}): SecureAccessActionResult {
  if (!input.actorAuthorized) {
    return {
      ok: false,
      code: "forbidden",
      message: "Secure access requires an authorized Platform Support assignment.",
    };
  }
  if (!input.ticketId.trim()) {
    return {
      ok: false,
      code: "validation",
      message: "A concrete support ticket is required.",
    };
  }
  return {
    ok: false,
    code: "vault_not_activated",
    message:
      "Secure access vault and credential collection stay off until a separate security-design YES. Prefer delegated collaborator access.",
  };
}

/** Detect password-like free text so UI can warn — never store matches. */
export function detectCredentialFreeTextRisk(text: string): boolean {
  const value = text.trim();
  if (value.length < 8) return false;
  return (
    /\b(password|passord|passwd|secret|api[_-]?key|ssh|recovery.?code)\b/i.test(
      value,
    ) || /(?:^|\s)[A-Za-z0-9/\+=]{32,}(?:\s|$)/.test(value)
  );
}
