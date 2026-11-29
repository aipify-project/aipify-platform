/**
 * Bedrift Staging activation preflight — inspect-only.
 * Feature owner: CUSTOMER APP. Does not apply SQL.
 *
 * Owner YES named two candidates for auedugihkduoaikfusqe.
 * Apply is forbidden when required Core objects are absent.
 */

export const BEDRIFT_STAGING_PROJECT_REF = "auedugihkduoaikfusqe" as const;
export const BEDRIFT_PRODUCTION_PROJECT_REF = "qbcqoixhrvhnuwphefvw" as const;

export const BEDRIFT_MEMBER_STATUS_SQL = {
  file: "docs/platform/sql-candidates/get_customer_team_center_member_status_v1.sql",
  sha256: "0cd4902b5a7684913aca7c7445518800c1c2c152dbfffeebf29554e24a1d7857",
} as const;

export const BEDRIFT_RESTORE_SQL = {
  file: "docs/platform/sql-candidates/restore_organization_user_v1.sql",
  sha256: "ee604acce91873e44fbcb39ce3731f1a6bb69e1ae7dc736e73026e3212017a91",
} as const;

/** Objects required before member-status REPLACE can run on Staging. */
export const BEDRIFT_MEMBER_STATUS_REQUIRED_OBJECTS = [
  "public.get_customer_team_center()",
  "public.has_organization_permission(text)",
  "public._app_is_non_production_identity(text,text)",
  "public._presence_tenant_for_auth()",
  "public.team_invitations",
  "public.organization_users",
  "public.users",
  "public.customers",
] as const;

/** Objects required before restore CREATE can run on Staging. */
export const BEDRIFT_RESTORE_REQUIRED_OBJECTS = [
  "public._irp_require_permission(text, uuid default null)",
  "public._mta_require_organization(uuid default null)",
  "public._irp_log_identity_event(uuid, text, jsonb)",
  "public.organization_users",
] as const;

export type BedriftStagingApplyDecision =
  | { apply: false; reason: "missing_prerequisites"; missing: readonly string[] }
  | { apply: true };

export function decideBedriftStagingApply(present: {
  get_customer_team_center: boolean;
  has_organization_permission: boolean;
  _app_is_non_production_identity: boolean;
  _presence_tenant_for_auth: boolean;
  team_invitations: boolean;
  organization_users: boolean;
  users: boolean;
  customers: boolean;
  _irp_require_permission: boolean;
  _mta_require_organization: boolean;
  _irp_log_identity_event: boolean;
}): { memberStatus: BedriftStagingApplyDecision; restore: BedriftStagingApplyDecision } {
  const memberMissing: string[] = [];
  if (!present.get_customer_team_center) memberMissing.push("public.get_customer_team_center()");
  if (!present.has_organization_permission) memberMissing.push("public.has_organization_permission(text)");
  if (!present._app_is_non_production_identity) {
    memberMissing.push("public._app_is_non_production_identity(text,text)");
  }
  if (!present._presence_tenant_for_auth) memberMissing.push("public._presence_tenant_for_auth()");
  if (!present.team_invitations) memberMissing.push("public.team_invitations");
  if (!present.organization_users) memberMissing.push("public.organization_users");
  if (!present.users) memberMissing.push("public.users");
  if (!present.customers) memberMissing.push("public.customers");

  const restoreMissing: string[] = [];
  if (!present._irp_require_permission) restoreMissing.push("public._irp_require_permission");
  if (!present._mta_require_organization) restoreMissing.push("public._mta_require_organization");
  if (!present._irp_log_identity_event) restoreMissing.push("public._irp_log_identity_event");
  if (!present.organization_users) restoreMissing.push("public.organization_users");

  return {
    memberStatus:
      memberMissing.length > 0
        ? { apply: false, reason: "missing_prerequisites", missing: memberMissing }
        : { apply: true },
    restore:
      restoreMissing.length > 0
        ? { apply: false, reason: "missing_prerequisites", missing: restoreMissing }
        : { apply: true },
  };
}

/** Ledger snapshot from V12 inspect (auedugihkduoaikfusqe). */
export const BEDRIFT_STAGING_INSPECT_V12 = {
  project: BEDRIFT_STAGING_PROJECT_REF,
  present: {
    get_customer_team_center: false,
    has_organization_permission: true,
    _app_is_non_production_identity: false,
    _presence_tenant_for_auth: true,
    team_invitations: false,
    organization_users: true,
    users: true,
    customers: true,
    _irp_require_permission: false,
    _mta_require_organization: false,
    _irp_log_identity_event: false,
    suspend_organization_user: false,
    update_organization_user_role: false,
    restore_organization_user: false,
  },
} as const;
