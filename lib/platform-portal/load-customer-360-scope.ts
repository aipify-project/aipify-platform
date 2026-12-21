import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { readTenantCommercialLicenseForOwner } from "@/lib/sales-partner-commercial-product/commercial-license-read";
import { derivedPublicSellerApplicationRef } from "@/lib/platform/public-seller-application-review";
import { uniqueProductFilterKeys } from "./customer-product-filter";
import {
  isOpenSupportStatus,
  unavailableMembershipSummary,
  unavailableProductScope,
  unavailablePersonalSellerScope,
  unavailableSalesPartnerScope,
  unavailableSupportScope,
  type CustomerMembershipRow,
  type CustomerMembershipSummary,
  type CustomerPersonalSellerScope,
  type CustomerProductScope,
  type CustomerSalesPartnerScope,
  type CustomerSalesRow,
  type CustomerSalesScope,
  type CustomerSupportScope,
  unavailableSalesScope,
} from "./customer-360-scope";

const CANONICAL_MODULE_KEYS = [
  "website_kompis",
  "kompis_bedrift",
  "sales_partner_commercial",
] as const;

type CustomerIds = {
  customerId: string;
  companyId: string;
};

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

async function resolveCustomerIds(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerIds | null> {
  const { data, error } = await admin
    .from("customers")
    .select("id, company_id")
    .eq("id", customerId)
    .maybeSingle();
  if (error || !data?.id || !data.company_id) return null;
  return { customerId: String(data.id), companyId: String(data.company_id) };
}

export async function loadCustomerMembershipSummary(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerMembershipSummary> {
  const ids = await resolveCustomerIds(admin, customerId);
  if (!ids) return unavailableMembershipSummary();

  const [{ data: users, error: usersError }, { data: orgUsers, error: orgError }] =
    await Promise.all([
      admin
        .from("users")
        .select("id, full_name, role, status, account_status, created_at, last_login_at")
        .eq("company_id", ids.companyId),
      admin
        .from("organization_users")
        .select("user_id, role, status, joined_at, created_at")
        .in("organization_id", [ids.customerId, ids.companyId]),
    ]);

  if (usersError || !Array.isArray(users)) return unavailableMembershipSummary();

  const orgByUser = new Map<string, { role: string | null; status: string | null; joinedAt: string | null }>();
  if (!orgError && Array.isArray(orgUsers)) {
    for (const row of orgUsers) {
      const userId = text(row.user_id);
      if (!userId || orgByUser.has(userId)) continue;
      orgByUser.set(userId, {
        role: text(row.role),
        status: text(row.status),
        joinedAt: text(row.joined_at) ?? text(row.created_at),
      });
    }
  }

  const members: CustomerMembershipRow[] = [];
  const seen = new Set<string>();
  for (const row of users) {
    const userId = text(row.id);
    if (!userId || seen.has(userId)) continue;
    seen.add(userId);
    const org = orgByUser.get(userId);
    members.push({
      userId,
      displayName: text(row.full_name),
      role: text(row.role),
      organizationRole: org?.role ?? null,
      status: text(row.status),
      accountStatus: text(row.account_status),
      organizationStatus: org?.status ?? null,
      joinedAt: org?.joinedAt ?? text(row.created_at),
      lastLoginAt: text(row.last_login_at),
    });
  }

  const activeCount = members.filter((member) => {
    const status = (member.status ?? "").toLowerCase();
    const account = (member.accountStatus ?? "").toLowerCase();
    const orgStatus = (member.organizationStatus ?? "active").toLowerCase();
    return status === "active" && account !== "suspended" && account !== "locked" && orgStatus === "active";
  }).length;

  return {
    readState: "ready",
    registeredCount: members.length,
    activeCount,
    members,
  };
}

export async function loadCustomerProductScope(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerProductScope> {
  const ids = await resolveCustomerIds(admin, customerId);
  if (!ids) return unavailableProductScope();
  const tenantIds = [ids.customerId, ids.companyId];

  const [{ data: modules, error: moduleError }, { data: licenses, error: licenseError }] =
    await Promise.all([
      admin
        .from("tenant_modules")
        .select("module_key, licensed, status, tenant_id, activated_at, expires_at, metadata")
        .in("tenant_id", tenantIds)
        .in("module_key", [...CANONICAL_MODULE_KEYS]),
      admin
        .from("sales_partner_program_licenses")
        .select("owner_tenant_id, status, license_level_key")
        .in("owner_tenant_id", tenantIds),
    ]);

  if (moduleError && licenseError) return unavailableProductScope();

  const licensedModuleKeys: string[] = [];
  const moduleGrants: CustomerProductScope["moduleGrants"] = [];
  if (!moduleError && Array.isArray(modules)) {
    for (const row of modules) {
      const key = text(row.module_key);
      if (!key) continue;
      const licensed = row.licensed === true || String(row.status ?? "").toLowerCase() === "enabled";
      if (licensed) licensedModuleKeys.push(key);
      const metadata =
        row.metadata && typeof row.metadata === "object" && !Array.isArray(row.metadata)
          ? (row.metadata as Record<string, unknown>)
          : {};
      const lifetimeRaw = metadata.lifetime;
      const capacityRaw = metadata.capacity;
      const capacity =
        typeof capacityRaw === "number"
          ? capacityRaw
          : typeof capacityRaw === "string" && capacityRaw.trim()
            ? Number(capacityRaw)
            : null;
      moduleGrants.push({
        moduleKey: key,
        licensed,
        activatedAt: text(row.activated_at),
        expiresAt: text(row.expires_at),
        lifetime: lifetimeRaw === true || lifetimeRaw === "true" ? true : lifetimeRaw === false || lifetimeRaw === "false" ? false : null,
        licenseType: text(metadata.license_type),
        capacity: capacity != null && Number.isFinite(capacity) ? capacity : null,
      });
    }
  }

  const productKeys = uniqueProductFilterKeys([
    "app_subscription",
    ...licensedModuleKeys,
    ...(!licenseError && Array.isArray(licenses)
      ? licenses
          .filter((row) => ["active", "grace_period"].includes(String(row.status ?? "").toLowerCase()))
          .map(() => "sales_partner_commercial")
      : []),
  ]);

  return {
    readState: "ready",
    productKeys,
    licensedModuleKeys: uniqueProductFilterKeys(licensedModuleKeys),
    moduleGrants,
  };
}

export async function loadCustomerProductScopesForCustomers(
  admin: SupabaseClient,
  customers: Array<{ customerId: string; companyId: string }>,
): Promise<Map<string, string[]>> {
  const result = new Map<string, string[]>();
  if (customers.length === 0) return result;

  const tenantIds = [...new Set(customers.flatMap((row) => [row.customerId, row.companyId]))];
  const [{ data: modules }, { data: licenses }] = await Promise.all([
    admin
      .from("tenant_modules")
      .select("tenant_id, module_key, licensed, status")
      .in("tenant_id", tenantIds)
      .in("module_key", [...CANONICAL_MODULE_KEYS]),
    admin
      .from("sales_partner_program_licenses")
      .select("owner_tenant_id, status")
      .in("owner_tenant_id", tenantIds),
  ]);

  const modulesByTenant = new Map<string, string[]>();
  for (const row of modules ?? []) {
    const tenantId = text(row.tenant_id);
    const key = text(row.module_key);
    if (!tenantId || !key) continue;
    if (!(row.licensed === true || String(row.status ?? "").toLowerCase() === "enabled")) continue;
    const list = modulesByTenant.get(tenantId) ?? [];
    list.push(key);
    modulesByTenant.set(tenantId, list);
  }

  const salesTenants = new Set<string>();
  for (const row of licenses ?? []) {
    const tenantId = text(row.owner_tenant_id);
    if (!tenantId) continue;
    if (["active", "grace_period"].includes(String(row.status ?? "").toLowerCase())) {
      salesTenants.add(tenantId);
    }
  }

  for (const customer of customers) {
    const keys = uniqueProductFilterKeys([
      "app_subscription",
      ...(modulesByTenant.get(customer.customerId) ?? []),
      ...(modulesByTenant.get(customer.companyId) ?? []),
      salesTenants.has(customer.customerId) || salesTenants.has(customer.companyId)
        ? "sales_partner_commercial"
        : null,
    ]);
    result.set(customer.customerId, keys);
  }
  return result;
}

export async function loadCustomerPersonalSellerScope(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerPersonalSellerScope> {
  const ids = await resolveCustomerIds(admin, customerId);
  if (!ids) return unavailablePersonalSellerScope();

  const { data, error } = await admin
    .from("growth_partner_app_profiles")
    .select("id, partner_status, certification_status")
    .eq("organization_id", ids.customerId)
    .maybeSingle();
  if (error) return unavailablePersonalSellerScope();
  if (!data?.id) {
    return {
      readState: "none",
      profileId: null,
      applicationReference: null,
      partnerStatus: null,
      certificationStatus: null,
    };
  }
  const profileId = String(data.id);
  return {
    readState: "ready",
    profileId,
    applicationReference: derivedPublicSellerApplicationRef(profileId),
    partnerStatus: text(data.partner_status),
    certificationStatus: text(data.certification_status),
  };
}

export async function loadCustomerSalesPartnerScope(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerSalesPartnerScope> {
  const ids = await resolveCustomerIds(admin, customerId);
  if (!ids) return unavailableSalesPartnerScope();

  const reads = await Promise.all([
    readTenantCommercialLicenseForOwner(ids.customerId),
    readTenantCommercialLicenseForOwner(ids.companyId),
  ]);
  const ready = reads.find((row) => row.ready);
  if (!ready || !ready.ready) {
    const product = await loadCustomerProductScope(admin, customerId);
    if (product.readState === "ready" && product.licensedModuleKeys.includes("sales_partner_commercial")) {
      return {
        ...unavailableSalesPartnerScope(),
        readState: "ready",
        status: "active",
      };
    }
    if (reads.every((row) => !row.ready && row.reason === "commercial_license_missing")) {
      return { ...unavailableSalesPartnerScope(), readState: "not_licensed" };
    }
    return unavailableSalesPartnerScope();
  }

  const snapshot = ready.snapshot;
  const { data: programs } = await admin
    .from("sales_partner_programs")
    .select("id, status, kind, owner_tenant_id")
    .eq("id", snapshot.program.programId)
    .maybeSingle();

  const { data: memberships } = await admin
    .from("sales_partner_program_memberships")
    .select("id, role, status")
    .eq("program_id", snapshot.program.programId);

  return {
    readState: "ready",
    status: snapshot.status,
    source: snapshot.source,
    licenseLevelKey: snapshot.licenseLevelKey,
    maxActiveSellers: snapshot.maxActiveSellers,
    activeSellerCount: snapshot.activeSellerCount,
    expiresAt: snapshot.expiresAt,
    programStatus: text(programs?.status),
    memberships: Array.isArray(memberships)
      ? memberships.flatMap((row) => {
          const membershipId = text(row.id);
          if (!membershipId) return [];
          return [{ membershipId, role: text(row.role), status: text(row.status) }];
        })
      : [],
  };
}

export async function loadCustomerSupportScope(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerSupportScope> {
  const ids = await resolveCustomerIds(admin, customerId);
  if (!ids) return unavailableSupportScope();

  const { data, error } = await admin
    .from("app_portal_support_requests")
    .select("id, title, status, priority, category, created_at, updated_at, assigned_support_owner_id, company_id")
    .in("company_id", [ids.customerId, ids.companyId])
    .order("updated_at", { ascending: false })
    .limit(50);

  if (error || !Array.isArray(data)) return unavailableSupportScope();

  const cases = data.flatMap((row) => {
    const id = text(row.id);
    const title = text(row.title);
    const status = text(row.status);
    if (!id || !title || !status) return [];
    return [
      {
        id,
        title,
        status,
        priority: text(row.priority),
        category: text(row.category),
        createdAt: text(row.created_at),
        updatedAt: text(row.updated_at),
        assigned: Boolean(text(row.assigned_support_owner_id)),
      },
    ];
  });

  return {
    readState: "ready",
    openCount: cases.filter((row) => isOpenSupportStatus(row.status)).length,
    totalCount: cases.length,
    cases,
  };
}

export async function loadCustomerRegistryCounts(
  admin: SupabaseClient,
  customers: Array<{ customerId: string; companyId: string }>,
): Promise<Map<string, { memberCount: number; openSupportCount: number }>> {
  const result = new Map<string, { memberCount: number; openSupportCount: number }>();
  if (customers.length === 0) return result;

  const companyIds = [...new Set(customers.map((row) => row.companyId).filter(Boolean))];
  const tenantIds = [...new Set(customers.flatMap((row) => [row.customerId, row.companyId]))];

  const [{ data: users, error: usersError }, { data: tickets, error: ticketsError }] = await Promise.all([
    admin.from("users").select("id, company_id").in("company_id", companyIds),
    admin
      .from("app_portal_support_requests")
      .select("id, company_id, status")
      .in("company_id", tenantIds),
  ]);

  const membersByCompany = new Map<string, Set<string>>();
  if (!usersError && Array.isArray(users)) {
    for (const row of users) {
      const companyId = text(row.company_id);
      const userId = text(row.id);
      if (!companyId || !userId) continue;
      const set = membersByCompany.get(companyId) ?? new Set<string>();
      set.add(userId);
      membersByCompany.set(companyId, set);
    }
  }

  const openByTenant = new Map<string, number>();
  if (!ticketsError && Array.isArray(tickets)) {
    for (const row of tickets) {
      const tenantId = text(row.company_id);
      if (!tenantId || !isOpenSupportStatus(text(row.status))) continue;
      openByTenant.set(tenantId, (openByTenant.get(tenantId) ?? 0) + 1);
    }
  }

  for (const customer of customers) {
    result.set(customer.customerId, {
      memberCount: usersError ? Number.NaN : (membersByCompany.get(customer.companyId)?.size ?? 0),
      openSupportCount: ticketsError
        ? Number.NaN
        : (openByTenant.get(customer.customerId) ?? 0) +
          (customer.companyId !== customer.customerId ? openByTenant.get(customer.companyId) ?? 0 : 0),
    });
  }
  return result;
}

export async function loadCustomerSalesScope(
  admin: SupabaseClient,
  customerId: string,
): Promise<CustomerSalesScope> {
  const ids = await resolveCustomerIds(admin, customerId);
  if (!ids) return unavailableSalesScope();
  const orgIds = [ids.customerId, ids.companyId];

  const [
    { data: registrations, error: regError },
    { data: sales, error: salesError },
    { data: merchantSales, error: merchantSalesError },
    { data: merchantSettlements, error: merchantSettlementsError },
  ] = await Promise.all([
    admin
      .from("csp_attributed_registrations")
      .select("id, partner_id, customer_org_id, attributed_at, registered_at")
      .in("customer_org_id", orgIds)
      .limit(50),
    admin
      .from("csp_qualified_sales")
      .select("id, partner_id, customer_org_id, product_id, status, attributed_at, snapshot_amount, snapshot_currency")
      .in("customer_org_id", orgIds)
      .limit(50),
    admin
      .from("sales_partner_merchant_conversion_events")
      .select("id, owner_tenant_id, status, currency, commission_minor, occurred_at, event_kind")
      .in("owner_tenant_id", orgIds)
      .limit(50),
    admin
      .from("sales_partner_merchant_settlements")
      .select("id, owner_tenant_id, status, currency, amount_minor, created_at")
      .in("owner_tenant_id", orgIds)
      .limit(50),
  ]);

  if (regError && salesError && merchantSalesError && merchantSettlementsError) {
    return unavailableSalesScope();
  }

  const partnerIds = [
    ...((registrations ?? []) as Array<{ partner_id?: unknown }>).map((row) => text(row.partner_id)),
    ...((sales ?? []) as Array<{ partner_id?: unknown }>).map((row) => text(row.partner_id)),
  ].filter((value): value is string => Boolean(value));

  const partnerNames = new Map<string, string>();
  if (partnerIds.length > 0) {
    const { data: partners } = await admin
      .from("csp_partner_profiles")
      .select("id, display_name")
      .in("id", [...new Set(partnerIds)]);
    for (const row of partners ?? []) {
      const id = text(row.id);
      const name = text(row.display_name);
      if (id && name) partnerNames.set(id, name);
    }
  }

  const productIds = ((sales ?? []) as Array<{ product_id?: unknown }>)
    .map((row) => text(row.product_id))
    .filter((value): value is string => Boolean(value));
  const productKeys = new Map<string, string>();
  if (productIds.length > 0) {
    const { data: products } = await admin
      .from("csp_sales_products")
      .select("id, product_key")
      .in("id", [...new Set(productIds)]);
    for (const row of products ?? []) {
      const id = text(row.id);
      const key = text(row.product_key);
      if (id && key) productKeys.set(id, key);
    }
  }

  const rows: CustomerSalesRow[] = [];
  if (!regError && Array.isArray(registrations)) {
    for (const row of registrations) {
      const id = text(row.id);
      if (!id) continue;
      const partnerId = text(row.partner_id);
      rows.push({
        id,
        kind: "registration",
        partnerName: partnerId ? partnerNames.get(partnerId) ?? null : null,
        productKey: null,
        status: "registered",
        occurredAt: text(row.attributed_at) ?? text(row.registered_at),
        amount: null,
        currency: null,
      });
    }
  }
  if (!salesError && Array.isArray(sales)) {
    for (const row of sales) {
      const id = text(row.id);
      if (!id) continue;
      const partnerId = text(row.partner_id);
      const productId = text(row.product_id);
      rows.push({
        id,
        kind: "qualified_sale",
        partnerName: partnerId ? partnerNames.get(partnerId) ?? null : null,
        productKey: productId ? productKeys.get(productId) ?? null : null,
        status: text(row.status),
        occurredAt: text(row.attributed_at),
        amount: typeof row.snapshot_amount === "number" ? row.snapshot_amount : Number(row.snapshot_amount) || null,
        currency: text(row.snapshot_currency),
      });
    }
  }
  if (!merchantSalesError && Array.isArray(merchantSales)) {
    for (const row of merchantSales) {
      const id = text(row.id);
      if (!id) continue;
      const minor = typeof row.commission_minor === "number" ? row.commission_minor : Number(row.commission_minor);
      rows.push({
        id,
        kind: "merchant_sale",
        partnerName: null,
        productKey: text(row.event_kind),
        status: text(row.status),
        occurredAt: text(row.occurred_at),
        amount: Number.isFinite(minor) ? minor / 100 : null,
        currency: text(row.currency),
      });
    }
  }
  if (!merchantSettlementsError && Array.isArray(merchantSettlements)) {
    for (const row of merchantSettlements) {
      const id = text(row.id);
      if (!id) continue;
      const minor = typeof row.amount_minor === "number" ? row.amount_minor : Number(row.amount_minor);
      rows.push({
        id,
        kind: "merchant_settlement",
        partnerName: null,
        productKey: null,
        status: text(row.status),
        occurredAt: text(row.created_at),
        amount: Number.isFinite(minor) ? minor / 100 : null,
        currency: text(row.currency),
      });
    }
  }

  const acquisitionCount = regError ? null : (registrations ?? []).length;
  const qualifiedSaleCount = salesError ? null : (sales ?? []).length;
  const merchantSaleCount = merchantSalesError ? null : (merchantSales ?? []).length;
  const merchantSettlementCount = merchantSettlementsError ? null : (merchantSettlements ?? []).length;

  return {
    readState: "ready",
    attributed: (acquisitionCount ?? 0) + (qualifiedSaleCount ?? 0) > 0,
    acquisitionCount,
    qualifiedSaleCount,
    merchantSaleCount,
    merchantSettlementCount,
    rows,
  };
}
