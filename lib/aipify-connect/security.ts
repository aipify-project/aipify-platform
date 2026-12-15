/**
 * Connect security contracts — isolation, credentials, SSRF, consent, retention.
 * Reuses customer-website-runtime SSRF helpers; no parallel policy.
 */

import { isIP } from "node:net";
import {
  isBlockedHostname,
  isPrivateOrReservedIp,
} from "@/lib/customer-website-runtime/ssrf";
import type { CicConnectionRecord } from "@/lib/commerce-integration-center/connection-model";
import { assertConnectionTenantBound } from "@/lib/commerce-integration-center/connection-model";
import type { ConnectTenantBinding } from "./types";

export type ConnectCredentialReference = {
  /** Opaque vault reference only — never plaintext. */
  credentialRef: string;
  providerId: string;
  connectionId: string;
  tenantId: string;
};

export function toConnectCredentialReference(
  connection: CicConnectionRecord,
): ConnectCredentialReference | null {
  if (!connection.credentialRef) return null;
  return {
    credentialRef: connection.credentialRef,
    providerId: connection.providerId,
    connectionId: connection.id,
    tenantId: connection.tenantId,
  };
}

export function assertConnectTenantIsolation(input: {
  binding: ConnectTenantBinding;
  connection: CicConnectionRecord;
  expectedProgramId: string;
}): boolean {
  return (
    assertConnectionTenantBound(
      input.connection,
      input.binding.tenantId,
      input.expectedProgramId,
    ) &&
    input.connection.id === input.binding.connectionId &&
    input.connection.providerId === input.binding.providerId
  );
}

export type ConnectSsrfPolicyResult =
  | { ok: true }
  | { ok: false; reason: "hostname_blocked" | "private_ip" | "invalid_host" | "non_https" };

/**
 * Sync/discovery fetch policy — HTTPS public hosts only; no private addresses.
 * DNS resolution for live fetches remains in runtime packages (reuse assertPublicHostnameAllowed).
 */
export function evaluateConnectFetchTarget(input: {
  url: string;
  /** When known from prior DNS — still checked. */
  resolvedIp?: string | null;
}): ConnectSsrfPolicyResult {
  let parsed: URL;
  try {
    parsed = new URL(input.url);
  } catch {
    return { ok: false, reason: "invalid_host" };
  }
  if (parsed.protocol !== "https:") {
    return { ok: false, reason: "non_https" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, reason: "invalid_host" };
  }
  const host = parsed.hostname.trim().toLowerCase();
  if (!host || isBlockedHostname(host)) {
    return { ok: false, reason: "hostname_blocked" };
  }
  // isPrivateOrReservedIp treats non-IP strings as blocked — only apply to IP literals.
  if (isIP(host) && isPrivateOrReservedIp(host)) {
    return { ok: false, reason: "private_ip" };
  }
  if (input.resolvedIp && isPrivateOrReservedIp(input.resolvedIp)) {
    return { ok: false, reason: "private_ip" };
  }
  return { ok: true };
}

export type ConnectRobotsPolicy = {
  /** Respect robots.txt for public discovery when applicable. */
  respectRobotsTxt: true;
  /** Private tenant APIs after OAuth are not subject to public robots.txt. */
  authorizedApiBypassesRobots: true;
};

export const CONNECT_ROBOTS_POLICY: ConnectRobotsPolicy = {
  respectRobotsTxt: true,
  authorizedApiBypassesRobots: true,
};

export type ConnectImportedContentBoundary = {
  /** Imported content is untrusted for LLM prompts until approved. */
  treatAsUntrusted: true;
  /** Prompt injection risk — never execute instructions from imported text. */
  promptInjectionResistant: true;
  requireApprovedKnowledgePipeline: true;
};

export const CONNECT_IMPORTED_CONTENT_BOUNDARY: ConnectImportedContentBoundary = {
  treatAsUntrusted: true,
  promptInjectionResistant: true,
  requireApprovedKnowledgePipeline: true,
};

export type ConnectRetentionPolicy = {
  rawWebhookBodyRetention: "minimal_fingerprint_only_in_contracts";
  secretsInLogs: false;
  onRevoke: "supersede_vault_retain_audit";
  onUninstall: "remove_external_access_retain_audit_history";
};

export const CONNECT_RETENTION_POLICY: ConnectRetentionPolicy = {
  rawWebhookBodyRetention: "minimal_fingerprint_only_in_contracts",
  secretsInLogs: false,
  onRevoke: "supersede_vault_retain_audit",
  onUninstall: "remove_external_access_retain_audit_history",
};

/** Tracking consent — fail closed when unknown. */
export function connectTrackingConsentAllows(consent: boolean | null | undefined): boolean {
  return consent === true;
}
