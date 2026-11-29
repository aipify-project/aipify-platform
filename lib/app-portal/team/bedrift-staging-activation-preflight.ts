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

export const BEDRIFT_PREREQUISITE_SQL = {
  file: "docs/platform/sql-candidates/staging_bedrift_identity_team_prerequisite_v13.sql",
  sha256: "b5e9637dc2caeaec6f6a1f0992dc7562e9a31e5f28492f2bf8f49c2689a37999",
} as const;

export const APPEARANCE_SNAPSHOT_SQL = {
  file: "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_v1.sql",
  sha256: "9c9f2baf2247ce84d18b7b15358b76455cf9aabff749fcd8e36d27d39cda2c6a",
} as const;

export const APPEARANCE_SNAPSHOT_GRANTS_SQL = {
  file: "docs/platform/sql-candidates/website_kompis_appearance_published_snapshot_grants_v1.sql",
  sha256: "2ddc6f479641fbcdac4942b4dbf1671c86263ad46dd1ec721a0c25c1327e2fd0",
} as const;

/** Exact owner token required before any of the five Staging files may be applied. */
export const V14_STAGING_SQL_TOKEN = "YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4" as const;

export function canApplyV14StagingSql(token: string | null | undefined): boolean {
  return token === V14_STAGING_SQL_TOKEN;
}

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

/** Ledger snapshot from V14 read-only inspect (auedugihkduoaikfusqe) — pre-apply. */
export const BEDRIFT_STAGING_INSPECT_V14 = {
  project: BEDRIFT_STAGING_PROJECT_REF,
  yes_token_present: false,
  present: {
    get_customer_team_center: false,
    has_organization_permission: true,
    _app_is_non_production_identity: false,
    _presence_tenant_for_auth: true,
    team_invitations: false,
    organization_audit_logs: false,
    organization_users: true,
    users: true,
    customers: true,
    _irp_require_permission: false,
    _mta_require_organization: false,
    _irp_log_identity_event: false,
    _irp_has_permission: true,
    _mta_app_user_id: true,
    suspend_organization_user: false,
    update_organization_user_role: false,
    restore_organization_user: false,
    get_app_organization_context: true,
    installations: true,
    customer_domains: true,
    appearance_settings: true,
    appearance_published: false,
    visitor_faq_exact_one: true,
  },
} as const;

/**
 * Post-apply ledger after YES_AGENT2_V14_STAGING_DECISIONS_1_TO_4 on Staging
 * (files 1–5 + PUBLIC/anon revoke postflight). Production unchanged.
 */
export const BEDRIFT_STAGING_INSPECT_V15_POST_APPLY = {
  project: BEDRIFT_STAGING_PROJECT_REF,
  yes_ref: V14_STAGING_SQL_TOKEN,
  present: {
    get_customer_team_center: true,
    has_organization_permission: true,
    _app_is_non_production_identity: true,
    _presence_tenant_for_auth: true,
    team_invitations: true,
    organization_audit_logs: true,
    organization_users: true,
    users: true,
    customers: true,
    _irp_require_permission: true,
    _mta_require_organization: true,
    _irp_log_identity_event: true,
    suspend_organization_user: true,
    update_organization_user_role: true,
    restore_organization_user: true,
    appearance_settings: true,
    appearance_published: true,
    anon_execute_team_rpcs: false,
    visitor_faq_exact_one: true,
  },
} as const;

/**
 * Production read-only inspect (qbcqoixhrvhnuwphefvw) for V16 YES pack.
 * Do not apply Staging prerequisite here. Gaps: member status, restore,
 * appearance published, last-owner on suspend.
 */
export const BEDRIFT_PRODUCTION_INSPECT_V16 = {
  project: BEDRIFT_PRODUCTION_PROJECT_REF,
  present: {
    get_customer_team_center: true,
    /** Column exists on Production (2026-11-29 re-inspect); last-owner + restore RPCs still missing. */
    member_status_ou_status: true,
    suspend_organization_user: true,
    suspend_last_owner: false,
    restore_organization_user: false,
    team_invitations: true,
    organization_users: true,
    appearance_settings: true,
    appearance_published: false,
    publish_appearance: false,
    get_public_appearance: false,
    irp_require: true,
    mta_require: true,
    irp_log: true,
  },
  yes_pack: "docs/platform/AIPIFY_APP_OPERATIONAL_COMPLETION_V16_PRODUCTION_YES_PACK.md",
  last_owner_sql: {
    file: "docs/platform/sql-candidates/suspend_organization_user_last_owner_containment_v1.sql",
    sha256: "8bce00597357160694937c005177b1f54ce3fd0c1c2faf66b8acaaf5ab559e57",
  },
} as const;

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
