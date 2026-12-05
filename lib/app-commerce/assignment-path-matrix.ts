/**
 * Executable commercial assignment / enforcement path matrix (Agent 1).
 * Evidence from repo migrations + Production pg_proc RO 2026-12-05.
 */

export type AssignmentPathRow = {
  id: string;
  surface: string;
  executable: string;
  capacityWrite: string;
  defectOrNote: string;
};

export const COMMERCIAL_ASSIGNMENT_PATH_MATRIX: AssignmentPathRow[] = [
  {
    id: "new_customer_manual_plan",
    surface: "Platform Admin commercial plan assign",
    executable:
      "public.set_platform_portal_customer_commercial_plan(p_customer_id, p_plan_id, p_mode, …) — supabase/migrations/20261934100000_platform_portal_customer_commercial_plan.sql",
    capacityWrite:
      "INSERT/UPDATE subscriptions.max_users/max_installations from product_package_key via _resolve_product_package_capacity; domains preserved on update",
    defectOrNote:
      "YES_G candidate (not applied): drop coalesce retain; lifetime requires p_product_package_key",
  },
  {
    id: "lifetime_duration_change_legacy",
    surface: "Historical Unonight lifetime provision",
    executable:
      "public.provision_unonight_lifetime_subscription() — supabase/migrations/20261862020000_unonight_lifetime_provisioning.sql",
    capacityWrite: "Updates plan_key/billing_cycle to lifetime; does NOT rewrite max_*",
    defectOrNote: "Root cause of 25/10/10 retention; license_type set to enterprise",
  },
  {
    id: "verified_purchase_sales_partner",
    surface: "APP Stripe webhook → SP license",
    executable:
      "lib/app-commerce/stripe-sp-license-webhook.ts → activate_sales_partner_commercial_license_from_payment",
    capacityWrite: "sales_partner_program_licenses.max_active_sellers (separate from APP users)",
    defectOrNote: "Must not mutate subscriptions.max_users; Starter sellers=10 preserved",
  },
  {
    id: "admin_manual_sp_grant",
    surface: "Platform admin SP grant",
    executable:
      "public.admin_assign_sales_partner_commercial_license(p_owner_tenant_id, p_license_level_key, …)",
    capacityWrite: "SP license row only",
    defectOrNote: "Separate product lane",
  },
  {
    id: "domain_capacity_purchase",
    surface: "Verified payment domain pool expand",
    executable: "public.fulfill_domain_license_purchase_from_verified_payment(…)",
    capacityWrite: "Domain license pool — not APP user/install package",
    defectOrNote: "Domains clarified separately by owner",
  },
  {
    id: "domain_capacity_admin",
    surface: "Admin domain pool provision",
    executable: "public.admin_provision_domain_license_capacity(…)",
    capacityWrite: "Domain pool only",
    defectOrNote: "Unrelated to starter 1/1 users/installs",
  },
  {
    id: "checkout_intent",
    surface: "APP commerce checkout create",
    executable: "lib/app-commerce/create-commerce-checkout.ts (metadata plan_key/product_key)",
    capacityWrite: "No capacity write until verified webhook activation",
    defectOrNote: "Fail-closed until payment verified",
  },
  {
    id: "enforcement_install_domain",
    surface: "New installation / new domain",
    executable: "public.assert_license_capacity(p_customer_id, p_check_installation, p_check_domain, p_domain)",
    capacityWrite: "Read-only gate on max_installations / max_domains from subscriptions",
    defectOrNote:
      "Does NOT check max_users. Existing domain short-circuits. Lowering max blocks NEW installs/domains only",
  },
  {
    id: "enforcement_user_invite",
    surface: "Team invite",
    executable: "public.invite_organization_user(p_email, p_role)",
    capacityWrite: "None — no max_users check in LIVE function body",
    defectOrNote:
      "lockoutOnOverCapacity=false is accurate for users today; not proof of future user enforcement",
  },
  {
    id: "capacity_projection",
    surface: "APP/Platform license limits read",
    executable: "public.get_customer_license_limits → _get_customer_license_limits_core",
    capacityWrite: "Reads subscriptions.max_* + used_* counts",
    defectOrNote: "plan_key lifetime still projects stale max_* until package identity persisted",
  },
  {
    id: "upgrade_downgrade_via_platform_plan",
    surface: "Platform replace plan on cancelled/paused row",
    executable: "set_platform_portal_customer_commercial_plan (in-place update branch)",
    capacityWrite: "Same coalesce defect on max_*",
    defectOrNote: "YES_G must set max_* from product_package_key explicitly",
  },
];

export const CAPACITY_AUTHORITY_EXECUTABLE = {
  table: "public.plans",
  subscriptionCeilings: "public.subscriptions.max_users|max_installations|max_domains",
  saleCatalog: "public.csp_sales_products (no capacity columns)",
  proposedPersistedPackageColumn: "public.subscriptions.product_package_key (YES_G candidate)",
} as const;
