/**
 * Server-side organization / program scope guards for Email Studio persistence.
 * Used by APP + Platform paths before service-role writes and after RPC reads.
 */

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type EmailStudioAuthDenial =
  | "organization_required"
  | "organization_invalid"
  | "tenant_scope_denied"
  | "program_scope_denied"
  | "role_required";

export function assertEmailStudioOrganizationId(
  organizationId: string | null | undefined,
): { ok: true; organizationId: string } | { ok: false; reason: EmailStudioAuthDenial } {
  const trimmed = (organizationId ?? "").trim();
  if (!trimmed) return { ok: false, reason: "organization_required" };
  if (!UUID_RE.test(trimmed)) return { ok: false, reason: "organization_invalid" };
  return { ok: true, organizationId: trimmed };
}

/** Reject cross-tenant rows returned from Core / RPC. */
export function assertEmailStudioTenantMatch(input: {
  expectedOrganizationId: string;
  actualOrganizationId: string | null | undefined;
}): { ok: true } | { ok: false; reason: "tenant_scope_denied" } {
  const expected = assertEmailStudioOrganizationId(input.expectedOrganizationId);
  if (!expected.ok) return { ok: false, reason: "tenant_scope_denied" };
  const actual = (input.actualOrganizationId ?? "").trim();
  if (!actual || actual !== expected.organizationId) {
    return { ok: false, reason: "tenant_scope_denied" };
  }
  return { ok: true };
}

/**
 * Program scope: null/empty = platform or org-wide draft.
 * Non-null must equal expected when a program context is active.
 */
export function assertEmailStudioProgramScope(input: {
  expectedProgramId?: string | null;
  actualProgramId?: string | null;
}): { ok: true } | { ok: false; reason: "program_scope_denied" } {
  const expected =
    input.expectedProgramId == null || input.expectedProgramId === ""
      ? null
      : input.expectedProgramId.trim();
  const actual =
    input.actualProgramId == null || input.actualProgramId === ""
      ? null
      : input.actualProgramId.trim();
  if (expected !== actual) return { ok: false, reason: "program_scope_denied" };
  if (expected && !UUID_RE.test(expected)) {
    return { ok: false, reason: "program_scope_denied" };
  }
  return { ok: true };
}

/** Roles allowed to mutate Email Studio drafts (mirrors Core write gate). */
export function assertEmailStudioWriteRole(input: {
  isPlatformAdmin?: boolean;
  organizationRole?: string | null;
}): { ok: true } | { ok: false; reason: "role_required" } {
  if (input.isPlatformAdmin === true) return { ok: true };
  const role = (input.organizationRole ?? "").trim().toLowerCase();
  if (role === "owner" || role === "admin") return { ok: true };
  return { ok: false, reason: "role_required" };
}
