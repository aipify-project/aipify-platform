/**
 * Customer 360 product / license / delivery truth.
 * APP license ≠ Website Kompis entitlement ≠ Kompis Bedrift assignment.
 * Never invent zeros or green status from unrelated membership signals.
 */

import type {
  PlatformPortalCustomerDetail,
  PlatformPortalWebsiteKompisStatus,
} from "./types";
import type { PlatformPortalKompisBedriftStatus } from "./kompis-bedrift-activation";

export type ProductDeliveryLayer =
  | "entitlement"
  | "subscription"
  | "setup"
  | "installation"
  | "runtime"
  | "usage";

export type ProductTruthStatus =
  | "active"
  | "trial"
  | "expired"
  | "entitled"
  | "ready_for_activation"
  | "needs_setup"
  | "not_entitled"
  | "suspended"
  | "unavailable"
  | "unknown";

export type CustomerModuleGrantTruth = {
  moduleKey: string;
  licensed: boolean;
  activatedAt: string | null;
  expiresAt: string | null;
  lifetime: boolean | null;
  licenseType: string | null;
  capacity: number | null;
};

export type CustomerProductTruthRow = {
  /** Registry product key or app_license — never a page-local product list. */
  productKey: string;
  /** Optional display title from Canonical Product Registry. */
  title?: string;
  /** Human-facing layer labels stay in i18n — this is the machine status. */
  status: ProductTruthStatus;
  layers: Partial<Record<ProductDeliveryLayer, ProductTruthStatus>>;
  source:
    | "licenses"
    | "entitlements"
    | "website_kompis_status_rpc"
    | "kompis_bedrift_status_rpc"
    | "canonical_product_registry"
    | "commercial"
    | "unavailable";
  lastCheckedAt: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
  capacity?: number | null;
};

function grantForModule(
  grants: readonly CustomerModuleGrantTruth[] | null | undefined,
  moduleKey: string,
): CustomerModuleGrantTruth | null {
  if (!Array.isArray(grants)) return null;
  return grants.find((grant) => grant.moduleKey === moduleKey) ?? null;
}

function grantWindowStatus(
  grant: CustomerModuleGrantTruth | null,
  now = Date.now(),
): "trial" | "expired" | null {
  if (!grant?.expiresAt) return null;
  const expires = Date.parse(grant.expiresAt);
  if (!Number.isFinite(expires)) return null;
  if (expires <= now) return "expired";
  if (grant.lifetime === true) return null;
  return "trial";
}

function applyGrantWindow(
  row: CustomerProductTruthRow,
  grant: CustomerModuleGrantTruth | null,
): CustomerProductTruthRow {
  const windowStatus = grantWindowStatus(grant);
  const next: CustomerProductTruthRow = {
    ...row,
    startsAt: grant?.activatedAt ?? row.startsAt ?? null,
    expiresAt: grant?.expiresAt ?? row.expiresAt ?? null,
    capacity: grant?.capacity ?? row.capacity ?? null,
  };
  if (!windowStatus) return next;
  if (windowStatus === "expired") {
    return {
      ...next,
      status: "expired",
      layers: { ...next.layers, entitlement: "expired", subscription: "expired" },
    };
  }
  if (next.status === "active" || next.status === "entitled" || next.status === "needs_setup") {
    return {
      ...next,
      status: "trial",
      layers: { ...next.layers, entitlement: "trial", subscription: next.layers.subscription ?? "trial" },
    };
  }
  return next;
}

/**
 * Activated-services counts must never be conflated with entitlement rows.
 * Customer Success `services.activeCount` is verified activations only when
 * the Core payload marks a product active; empty entitlements ≠ zero services.
 */
export type ActivatedServicesMetric = {
  /** When false, UI must show unavailable — never invent a count. */
  available: boolean;
  verifiedActiveCount: number | null;
  semantics: "verified_product_activations" | "unavailable";
  noteCode: "entitlement_rows_are_not_activated_services";
};

export type ModulesTruth = {
  /** When false, UI must show unavailable — never "0/0". */
  available: boolean;
  activeCount: number | null;
  totalCount: number | null;
  source: "entitlements" | "tenant_modules" | "unavailable";
  /** Entitlement row counts are not "activated services". */
  semantics: "entitlement_rows";
};

function licenseActive(detail: PlatformPortalCustomerDetail): boolean {
  return detail.licenses.some((l) => (l.status ?? "").toLowerCase() === "active");
}

function hasWebsiteKompisEntitlement(detail: PlatformPortalCustomerDetail): boolean {
  const needle = /website[_-]?kompis|kompis[_-]?web/i;
  return (
    detail.licenses.some((l) => needle.test(l.productCode ?? "") || needle.test(l.productName ?? "")) ||
    detail.entitlements.some((e) => needle.test(e.code ?? "") || needle.test(e.name ?? ""))
  );
}

function hasKompisBedriftEntitlement(detail: PlatformPortalCustomerDetail): boolean {
  const needle = /kompis[_-]?bedrift|bedrift/i;
  return detail.entitlements.some(
    (e) => needle.test(e.code ?? "") || needle.test(e.name ?? ""),
  );
}

function hasSalesPartnerEntitlement(detail: PlatformPortalCustomerDetail): boolean {
  const needle = /sales[_-]?partner/i;
  return (
    detail.licenses.some((l) => needle.test(l.productCode ?? "") || needle.test(l.productName ?? "")) ||
    detail.entitlements.some((e) => needle.test(e.code ?? "") || needle.test(e.name ?? ""))
  );
}

/**
 * Modules metric from entitlements only when the array is a real payload.
 * Empty entitlements → unavailable (not fake 0/0).
 */
export function buildModulesTruth(
  detail: PlatformPortalCustomerDetail,
  licensedModuleKeys?: readonly string[] | null,
): ModulesTruth {
  if (Array.isArray(detail.entitlements) && detail.entitlements.length > 0) {
    const active = detail.entitlements.filter(
      (e) => (e.status ?? "").toLowerCase() === "active",
    ).length;
    return {
      available: true,
      activeCount: active,
      totalCount: detail.entitlements.length,
      source: "entitlements",
      semantics: "entitlement_rows",
    };
  }
  if (Array.isArray(licensedModuleKeys) && licensedModuleKeys.length > 0) {
    const unique = [...new Set(licensedModuleKeys.map((key) => key.trim()).filter(Boolean))];
    return {
      available: true,
      activeCount: unique.length,
      totalCount: unique.length,
      source: "tenant_modules",
      semantics: "entitlement_rows",
    };
  }
  return {
    available: false,
    activeCount: null,
    totalCount: null,
    source: "unavailable",
    semantics: "entitlement_rows",
  };
}

function moduleLicensed(
  licensedModuleKeys: readonly string[] | null | undefined,
  key: string,
): boolean {
  return Array.isArray(licensedModuleKeys) && licensedModuleKeys.includes(key);
}

export function mapWebsiteKompisStatusToTruth(
  status: PlatformPortalWebsiteKompisStatus | null,
  detail: PlatformPortalCustomerDetail,
  licensedModuleKeys?: readonly string[] | null,
  moduleGrants?: readonly CustomerModuleGrantTruth[] | null,
): CustomerProductTruthRow {
  const checkedAt = detail.metadata.generatedAt;
  const moduleRight = moduleLicensed(licensedModuleKeys, "website_kompis");
  if (!status) {
    const entitled = moduleRight || hasWebsiteKompisEntitlement(detail);
    return applyGrantWindow(
      {
        productKey: "website_kompis",
        status: entitled ? (moduleRight ? "active" : "unknown") : "not_entitled",
        layers: {
          entitlement: entitled ? (moduleRight ? "active" : "entitled") : "not_entitled",
        },
        source: entitled ? "entitlements" : "unavailable",
        lastCheckedAt: checkedAt,
      },
      grantForModule(moduleGrants, "website_kompis"),
    );
  }

  const entitled = status.license.eligible || moduleRight;
  const layers: CustomerProductTruthRow["layers"] = {
    entitlement: entitled
      ? status.active || moduleRight
        ? "active"
        : "entitled"
      : "not_entitled",
    subscription: status.agreement.eligible ? "active" : "not_entitled",
    setup:
      status.domain.eligible && status.installation.eligible
        ? "ready_for_activation"
        : "needs_setup",
    installation: status.installation.eligible
      ? status.installation.installId
        ? "active"
        : "needs_setup"
      : "needs_setup",
    runtime: status.domain.verified ? "active" : "needs_setup",
  };

  let overall: ProductTruthStatus = "needs_setup";
  if (status.active) overall = "active";
  else if (status.activationStatus === "ready_for_activation") overall = "ready_for_activation";
  else if (status.activationStatus === "suspended") overall = "suspended";
  else if (!entitled && !status.agreement.eligible) overall = "not_entitled";
  else if (moduleRight && overall === "needs_setup" && !status.license.eligible) overall = "active";
  else if (status.activationStatus === "not_ready") overall = "needs_setup";

  return applyGrantWindow(
    {
      productKey: "website_kompis",
      status: overall,
      layers,
      source: "website_kompis_status_rpc",
      lastCheckedAt: checkedAt,
    },
    grantForModule(moduleGrants, "website_kompis"),
  );
}

/**
 * Kompis Bedrift must never be inferred from APP membership alone.
 * Prefer Core status RPC (tenant_modules.licensed) when available.
 */
export function buildKompisBedriftTruthFromDetail(
  detail: PlatformPortalCustomerDetail,
  bedriftStatus?: PlatformPortalKompisBedriftStatus | null,
  licensedModuleKeys?: readonly string[] | null,
  moduleGrants?: readonly CustomerModuleGrantTruth[] | null,
): CustomerProductTruthRow {
  const moduleRight = moduleLicensed(licensedModuleKeys, "kompis_bedrift");
  const grant = grantForModule(moduleGrants, "kompis_bedrift");
  if (bedriftStatus) {
    const licensed = Boolean(
      bedriftStatus.active || bedriftStatus.existingActivation?.licensed,
    );
    const entitled = licensed || moduleRight || bedriftStatus.eligible || hasKompisBedriftEntitlement(detail);
    let status: ProductTruthStatus = "not_entitled";
    if (bedriftStatus.active || licensed || moduleRight) status = "active";
    else if (entitled) status = "entitled";
    const subscriptionStatus = (bedriftStatus.subscription?.status ?? "").toLowerCase();
    return applyGrantWindow(
      {
        productKey: "kompis_bedrift",
        status,
        layers: {
          entitlement: licensed || moduleRight || entitled ? (licensed || moduleRight ? "active" : "entitled") : "not_entitled",
          subscription: subscriptionStatus
            ? /trial/.test(subscriptionStatus)
              ? "trial"
              : /active|trialing/i.test(subscriptionStatus)
                ? "active"
                : "unknown"
            : undefined,
        },
        source: "kompis_bedrift_status_rpc",
        lastCheckedAt: detail.metadata.generatedAt,
        startsAt: bedriftStatus.existingActivation?.activatedAt ?? grant?.activatedAt ?? null,
      },
      grant,
    );
  }
  const entitled = moduleRight || hasKompisBedriftEntitlement(detail);
  return applyGrantWindow(
    {
      productKey: "kompis_bedrift",
      status: moduleRight ? "active" : entitled ? "entitled" : "not_entitled",
      layers: {
        entitlement: moduleRight ? "active" : entitled ? "entitled" : "not_entitled",
      },
      source: entitled ? "entitlements" : "unavailable",
      lastCheckedAt: detail.metadata.generatedAt,
    },
    grant,
  );
}

export function buildAppLicenseTruth(
  detail: PlatformPortalCustomerDetail,
): CustomerProductTruthRow {
  const active = licenseActive(detail);
  const anyLicense = detail.licenses.length > 0;
  const agreementStatus = (detail.commercial.subscriptionStatus ?? "").toLowerCase();
  const agreementLayer: ProductTruthStatus = detail.commercial.lifetime
    ? "active"
    : agreementStatus === "active" || agreementStatus === "trialing"
      ? "active"
      : agreementStatus === "suspended" || agreementStatus === "past_due"
        ? "suspended"
        : agreementStatus
          ? "unknown"
          : "not_entitled";
  return {
    productKey: "app_license",
    status: active ? "active" : anyLicense ? "needs_setup" : "not_entitled",
    layers: {
      entitlement: active || anyLicense ? "entitled" : "not_entitled",
      subscription: agreementLayer,
    },
    source: anyLicense ? "licenses" : "commercial",
    lastCheckedAt: detail.metadata.generatedAt,
  };
}

/**
 * Sales Partner is a separate commercial product — never inferred from APP lifetime.
 */
export type SalesPartnerLicenseTruthInput = {
  readState: "ready" | "unavailable" | "not_licensed";
  status: string | null;
  licenseLevelKey?: string | null;
  maxActiveSellers?: number | null;
  activeSellerCount?: number | null;
};

export function buildSalesPartnerTruthFromDetail(
  detail: PlatformPortalCustomerDetail,
  license?: SalesPartnerLicenseTruthInput | null,
  licensedModuleKeys?: readonly string[] | null,
): CustomerProductTruthRow {
  if (license?.readState === "unavailable") {
    return {
      productKey: "sales_partner",
      status: "unknown",
      layers: { entitlement: "unknown" },
      source: "unavailable",
      lastCheckedAt: detail.metadata.generatedAt,
    };
  }

  const licenseStatus = (license?.status ?? "").toLowerCase();
  if (license?.readState === "ready" && licenseStatus === "suspended") {
    return {
      productKey: "sales_partner",
      status: "suspended",
      layers: { entitlement: "suspended", subscription: "suspended" },
      source: "entitlements",
      lastCheckedAt: detail.metadata.generatedAt,
    };
  }
  if (license?.readState === "ready" && (licenseStatus === "active" || licenseStatus === "grace_period")) {
    return {
      productKey: "sales_partner",
      status: "active",
      layers: { entitlement: "active", subscription: "active" },
      source: "entitlements",
      lastCheckedAt: detail.metadata.generatedAt,
    };
  }

  const moduleRight =
    moduleLicensed(licensedModuleKeys, "sales_partner_commercial") ||
    moduleLicensed(licensedModuleKeys, "sales_partner");
  const entitled = hasSalesPartnerEntitlement(detail) || moduleRight;
  const activeEntitlement = detail.entitlements.some(
    (e) =>
      /sales[_-]?partner/i.test(e.code ?? "") &&
      (e.status ?? "").toLowerCase() === "active",
  );
  const activeLicense = detail.licenses.some(
    (l) =>
      /sales[_-]?partner/i.test(l.productCode ?? "") &&
      (l.status ?? "").toLowerCase() === "active",
  );
  const active = activeEntitlement || activeLicense || moduleRight;
  return {
    productKey: "sales_partner",
    status: active ? "active" : entitled ? "entitled" : "not_entitled",
    layers: {
      entitlement: entitled ? (active ? "active" : "entitled") : "not_entitled",
    },
    source: entitled ? "entitlements" : "unavailable",
    lastCheckedAt: detail.metadata.generatedAt,
  };
}

/**
 * Website Kompis activation shortcut is only honest when entitled and ready.
 * Not entitled → use canonical grant workflow (no misleading Activate).
 */
export function shouldShowWebsiteKompisActivationShortcut(
  status: PlatformPortalWebsiteKompisStatus | null,
): boolean {
  if (!status) return false;
  return Boolean(status.eligible && !status.active && status.activationStatus === "ready_for_activation");
}

/**
 * Verified activated-services metric for Customer Success / detail reconciliation.
 * Does not treat entitlement row counts as activated services.
 */
export function buildActivatedServicesMetric(input: {
  websiteKompis: PlatformPortalWebsiteKompisStatus | null;
  salesPartnerActive: boolean;
  bedriftEntitled: boolean;
}): ActivatedServicesMetric {
  if (!input.websiteKompis && !input.salesPartnerActive && !input.bedriftEntitled) {
    return {
      available: false,
      verifiedActiveCount: null,
      semantics: "unavailable",
      noteCode: "entitlement_rows_are_not_activated_services",
    };
  }
  let count = 0;
  if (input.websiteKompis?.active) count += 1;
  if (input.salesPartnerActive) count += 1;
  if (input.bedriftEntitled) count += 1;
  return {
    available: true,
    verifiedActiveCount: count,
    semantics: "verified_product_activations",
    noteCode: "entitlement_rows_are_not_activated_services",
  };
}

function entitlementStatusForNeedle(
  detail: PlatformPortalCustomerDetail,
  needle: RegExp,
): ProductTruthStatus {
  const rows = [
    ...detail.entitlements.map((e) => ({
      code: e.code ?? "",
      name: e.name ?? "",
      status: (e.status ?? "").toLowerCase(),
    })),
    ...detail.licenses.map((l) => ({
      code: l.productCode ?? "",
      name: l.productName ?? "",
      status: (l.status ?? "").toLowerCase(),
    })),
  ].filter((r) => needle.test(r.code) || needle.test(r.name));
  if (rows.length === 0) return "not_entitled";
  if (rows.some((r) => r.status === "active" || r.status === "licensed")) return "active";
  if (rows.some((r) => r.status === "trial" || r.status === "pending")) return "entitled";
  return "entitled";
}

/**
 * Registry-driven product layers — every canonical product appears.
 * Known products reuse specialized status mappers; others use entitlement/license needles.
 */
export function buildRegistryProductTruthRows(input: {
  detail: PlatformPortalCustomerDetail;
  websiteKompis: PlatformPortalWebsiteKompisStatus | null;
  bedriftStatus?: PlatformPortalKompisBedriftStatus | null;
  salesPartnerLicense?: SalesPartnerLicenseTruthInput | null;
  licensedModuleKeys?: readonly string[] | null;
  moduleGrants?: readonly CustomerModuleGrantTruth[] | null;
  registryProducts: ReadonlyArray<{ productKey: string; title: string; moduleKey: string | null }>;
}): CustomerProductTruthRow[] {
  const checkedAt = input.detail.metadata.generatedAt;
  const rows: CustomerProductTruthRow[] = [
    buildAppLicenseTruth(input.detail),
  ];

  for (const product of input.registryProducts) {
    const key = product.productKey;
    if (key === "kompis_web" || key === "website_kompis") {
      if (rows.some((r) => r.productKey === "website_kompis")) continue;
      const mapped = mapWebsiteKompisStatusToTruth(
        input.websiteKompis,
        input.detail,
        input.licensedModuleKeys,
        input.moduleGrants,
      );
      rows.push({ ...mapped, title: product.title });
      continue;
    }
    if (key === "kompis_bedrift") {
      const mapped = buildKompisBedriftTruthFromDetail(
        input.detail,
        input.bedriftStatus,
        input.licensedModuleKeys,
        input.moduleGrants,
      );
      rows.push({ ...mapped, title: product.title });
      continue;
    }
    if (key === "sales_partner_commercial") {
      const mapped = buildSalesPartnerTruthFromDetail(
        input.detail,
        input.salesPartnerLicense,
        input.licensedModuleKeys,
      );
      rows.push({ ...mapped, title: product.title });
      continue;
    }

    const needle = new RegExp(
      key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/_/g, "[_-]?"),
      "i",
    );
    const status = entitlementStatusForNeedle(input.detail, needle);
    rows.push({
      productKey: key,
      title: product.title,
      status,
      layers: { entitlement: status },
      source: status === "not_entitled" ? "canonical_product_registry" : "entitlements",
      lastCheckedAt: checkedAt,
    });
  }

  return rows;
}

export function buildCustomerProductTruthBundle(input: {
  detail: PlatformPortalCustomerDetail;
  websiteKompis: PlatformPortalWebsiteKompisStatus | null;
  bedriftStatus?: PlatformPortalKompisBedriftStatus | null;
  /** Optional registry snapshot — when omitted, legacy four-product bundle is used. */
  registryProducts?: ReadonlyArray<{ productKey: string; title: string; moduleKey: string | null }>;
  salesPartnerLicense?: SalesPartnerLicenseTruthInput | null;
  licensedModuleKeys?: readonly string[] | null;
  moduleGrants?: readonly CustomerModuleGrantTruth[] | null;
}): {
  appLicense: CustomerProductTruthRow;
  websiteKompis: CustomerProductTruthRow;
  kompisBedrift: CustomerProductTruthRow;
  salesPartner: CustomerProductTruthRow;
  /** Full registry-driven layers (includes APP + all registered products). */
  layers: CustomerProductTruthRow[];
  modules: ModulesTruth;
  activatedServices: ActivatedServicesMetric;
} {
  const kompisBedrift = buildKompisBedriftTruthFromDetail(
    input.detail,
    input.bedriftStatus,
    input.licensedModuleKeys,
    input.moduleGrants,
  );
  const salesPartner = buildSalesPartnerTruthFromDetail(
    input.detail,
    input.salesPartnerLicense,
    input.licensedModuleKeys,
  );
  const websiteKompis = mapWebsiteKompisStatusToTruth(
    input.websiteKompis,
    input.detail,
    input.licensedModuleKeys,
    input.moduleGrants,
  );
  const appLicense = buildAppLicenseTruth(input.detail);
  const layers =
    input.registryProducts && input.registryProducts.length > 0
      ? buildRegistryProductTruthRows({
          detail: input.detail,
          websiteKompis: input.websiteKompis,
          bedriftStatus: input.bedriftStatus,
          salesPartnerLicense: input.salesPartnerLicense,
          licensedModuleKeys: input.licensedModuleKeys,
          moduleGrants: input.moduleGrants,
          registryProducts: input.registryProducts,
        })
      : [appLicense, websiteKompis, kompisBedrift, salesPartner];
  return {
    appLicense,
    websiteKompis,
    kompisBedrift,
    salesPartner,
    layers,
    modules: buildModulesTruth(input.detail, input.licensedModuleKeys),
    activatedServices: buildActivatedServicesMetric({
      websiteKompis: input.websiteKompis,
      salesPartnerActive: salesPartner.status === "active",
      bedriftEntitled:
        kompisBedrift.status === "active" ||
        kompisBedrift.status === "trial" ||
        kompisBedrift.status === "entitled",
    }),
  };
}

/** Display helper — never return "0/0" when source is unavailable. */
export function formatModulesMetric(
  modules: ModulesTruth,
  unavailableLabel: string,
): string {
  if (!modules.available || modules.activeCount == null || modules.totalCount == null) {
    return unavailableLabel;
  }
  return `${modules.activeCount}/${modules.totalCount}`;
}
