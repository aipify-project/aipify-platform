/**
 * Platform legal identity write (legal name + organization number).
 * High-risk Core writer. Fail-closed until the candidate RPC is applied.
 * Does not rewrite issued invoices or auth identities.
 */

import { normalizeRegistrationNumber } from "./create-customer";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SECRET =
  /(sk-|rk_|bearer\s|password|secret|api[_-]?key|totp|mfa|authorization:)/i;

export const LEGAL_IDENTITY_WRITE_RPC =
  "update_platform_portal_customer_legal_identity" as const;

export type PlatformLegalIdentityWriteError =
  | "invalid_customer"
  | "invalid_legal_name"
  | "invalid_organization_number"
  | "invalid_internal_reason"
  | "confirmation_required"
  | "invalid_idempotency_key"
  | "legal_identity_conflict"
  | "duplicate_organization_number"
  | "unauthorized"
  | "forbidden"
  | "customer_not_found"
  | "update_failed"
  | "core_gate_pending"
  | "unknown";

export type PlatformLegalIdentityWriteInput = {
  customerId: string;
  legalName: string;
  organizationNumber: string | null;
  expectedLegalName: string | null;
  expectedOrganizationNumber: string | null;
  confirmation: boolean;
  internalReason: string;
  idempotencyKey: string;
  countryCode: string | null;
};

export type PlatformLegalIdentityWriteResult = {
  ok: true;
  customerId: string;
  result: "updated" | "idempotent_replay";
  previous: { legalName: string | null; organizationNumber: string | null };
  next: { legalName: string | null; organizationNumber: string | null };
  auditId: string | null;
};

export function parsePlatformLegalIdentityWriteInput(
  customerId: string,
  body: unknown,
):
  | { ok: true; value: PlatformLegalIdentityWriteInput }
  | { ok: false; code: PlatformLegalIdentityWriteError } {
  if (!UUID.test(customerId)) return { ok: false, code: "invalid_customer" };
  const row =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  if (!row) return { ok: false, code: "unknown" };
  if (row.confirmation !== true) return { ok: false, code: "confirmation_required" };

  const reason = String(row.internalReason ?? row.internal_reason ?? "").trim();
  if (reason.length < 3 || reason.length > 500 || SECRET.test(reason)) {
    return { ok: false, code: "invalid_internal_reason" };
  }

  const idempotencyKey = String(row.idempotencyKey ?? row.idempotency_key ?? "").trim();
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return { ok: false, code: "invalid_idempotency_key" };
  }

  const legalName = String(row.legalName ?? row.legal_name ?? "").trim();
  if (legalName.length < 2 || legalName.length > 200) {
    return { ok: false, code: "invalid_legal_name" };
  }

  const countryCode =
    typeof row.countryCode === "string"
      ? row.countryCode.trim().toUpperCase()
      : typeof row.country_code === "string"
        ? row.country_code.trim().toUpperCase()
        : null;

  const rawOrg = String(row.organizationNumber ?? row.organization_number ?? "").trim();
  let organizationNumber: string | null = rawOrg.length > 0 ? rawOrg : null;
  if (organizationNumber && countryCode) {
    const normalized = normalizeRegistrationNumber(countryCode, organizationNumber);
    if (!normalized) return { ok: false, code: "invalid_organization_number" };
    organizationNumber = normalized;
  }

  return {
    ok: true,
    value: {
      customerId,
      legalName,
      organizationNumber,
      expectedLegalName:
        typeof row.expectedLegalName === "string"
          ? row.expectedLegalName.trim() || null
          : typeof row.expected_legal_name === "string"
            ? row.expected_legal_name.trim() || null
            : null,
      expectedOrganizationNumber:
        typeof row.expectedOrganizationNumber === "string"
          ? row.expectedOrganizationNumber.trim() || null
          : typeof row.expected_organization_number === "string"
            ? row.expected_organization_number.trim() || null
            : null,
      confirmation: true,
      internalReason: reason,
      idempotencyKey,
      countryCode,
    },
  };
}

function mapRpcError(message: string | undefined): PlatformLegalIdentityWriteError {
  const m = (message ?? "").toLowerCase();
  if (
    m.includes("could not find the function") ||
    (m.includes("function") && m.includes("does not exist"))
  ) {
    return "core_gate_pending";
  }
  if (m.includes("high-risk") || m.includes("forbidden") || m.includes("not authorized")) {
    return "forbidden";
  }
  if (m.includes("customer_not_found")) return "customer_not_found";
  if (m.includes("legal_identity_conflict")) return "legal_identity_conflict";
  if (m.includes("duplicate_organization_number")) return "duplicate_organization_number";
  if (m.includes("confirmation")) return "confirmation_required";
  if (m.includes("organization_number")) return "invalid_organization_number";
  if (m.includes("legal_name")) return "invalid_legal_name";
  if (m.includes("idempotency")) return "invalid_idempotency_key";
  return "update_failed";
}

export async function writePlatformCustomerLegalIdentity(
  clients: {
    userClient: {
      rpc: (
        fn: string,
        args?: Record<string, unknown>,
      ) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;
    };
  },
  input: PlatformLegalIdentityWriteInput,
): Promise<
  PlatformLegalIdentityWriteResult | { ok: false; code: PlatformLegalIdentityWriteError }
> {
  const { data, error } = await clients.userClient.rpc(LEGAL_IDENTITY_WRITE_RPC, {
    p_customer_id: input.customerId,
    p_legal_name: input.legalName,
    p_organization_number: input.organizationNumber,
    p_expected_legal_name: input.expectedLegalName,
    p_expected_organization_number: input.expectedOrganizationNumber,
    p_confirmation: input.confirmation,
    p_internal_reason: input.internalReason,
    p_idempotency_key: input.idempotencyKey,
  });

  if (error) return { ok: false, code: mapRpcError(error.message) };

  const row =
    data && typeof data === "object" && !Array.isArray(data)
      ? (data as Record<string, unknown>)
      : null;
  if (!row || row.ok !== true) {
    return { ok: false, code: "update_failed" };
  }

  const previous = (row.previous ?? {}) as Record<string, unknown>;
  const next = (row.next ?? {}) as Record<string, unknown>;
  return {
    ok: true,
    customerId: input.customerId,
    result: row.result === "idempotent_replay" ? "idempotent_replay" : "updated",
    previous: {
      legalName: typeof previous.legal_name === "string" ? previous.legal_name : null,
      organizationNumber:
        typeof previous.organization_number === "string" ? previous.organization_number : null,
    },
    next: {
      legalName: typeof next.legal_name === "string" ? next.legal_name : null,
      organizationNumber:
        typeof next.organization_number === "string" ? next.organization_number : null,
    },
    auditId: typeof row.audit_id === "string" ? row.audit_id : null,
  };
}
