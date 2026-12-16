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
  | "entitled"
  | "ready_for_activation"
  | "needs_setup"
  | "not_entitled"
  | "suspended"
  | "unavailable"
  | "unknown";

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
};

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
  source: "entitlements" | "unavailable";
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
export function buildModulesTruth(detail: PlatformPortalCustomerDetail): ModulesTruth {
  if (!Array.isArray(detail.entitlements) || detail.entitlements.length === 0) {
    return {
      available: false,
      activeCount: null,
      totalCount: null,
      source: "unavailable",
      semantics: "entitlement_rows",
    };
  }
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

export function mapWebsiteKompisStatusToTruth(
  status: PlatformPortalWebsiteKompisStatus | null,
  detail: PlatformPortalCustomerDetail,
): CustomerProductTruthRow {
  const checkedAt = detail.metadata.generatedAt;
  if (!status) {
    const entitled = hasWebsiteKompisEntitlement(detail);
    return {
      productKey: "website_kompis",
      status: entitled ? "unknown" : "not_entitled",
      layers: {
        entitlement: entitled ? "entitled" : "not_entitled",
      },
      source: entitled ? "entitlements" : "unavailable",
      lastCheckedAt: checkedAt,
    };
  }

  const layers: CustomerProductTruthRow["layers"] = {
    entitlement: status.license.eligible
      ? status.active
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
  else if (!status.license.eligible && !status.agreement.eligible) overall = "not_entitled";
  else if (status.activationStatus === "not_ready") overall = "needs_setup";

  return {
    productKey: "website_kompis",
    status: overall,
    layers,
    source: "website_kompis_status_rpc",
    lastCheckedAt: checkedAt,
  };
}

/**
 * Kompis Bedrift must never be inferred from APP membership alone.
 * Prefer Core status RPC (tenant_modules.licensed) when available.
 */
export function buildKompisBedriftTruthFromDetail(
  detail: PlatformPortalCustomerDetail,
  bedriftStatus?: PlatformPortalKompisBedriftStatus | null,
): CustomerProductTruthRow {
  if (bedriftStatus) {
    const licensed = Boolean(
      bedriftStatus.active || bedriftStatus.existingActivation?.licensed,
    );
    const entitled = licensed || bedriftStatus.eligible || hasKompisBedriftEntitlement(detail);
    let status: ProductTruthStatus = "not_entitled";
    if (bedriftStatus.active || licensed) status = "active";
    else if (entitled) status = "entitled";
    return {
      productKey: "kompis_bedrift",
      status,
      layers: {
        entitlement: licensed || entitled ? (licensed ? "active" : "entitled") : "not_entitled",
        subscription: bedriftStatus.subscription?.status
          ? /active|trialing/i.test(bedriftStatus.subscription.status)
            ? "active"
            : "unknown"
          : undefined,
      },
      source: "kompis_bedrift_status_rpc",
      lastCheckedAt: detail.metadata.generatedAt,
    };
  }
  const entitled = hasKompisBedriftEntitlement(detail);
  return {
    productKey: "kompis_bedrift",
    status: entitled ? "entitled" : "not_entitled",
    layers: {
      entitlement: entitled ? "entitled" : "not_entitled",
    },
    source: entitled ? "entitlements" : "unavailable",
    lastCheckedAt: detail.metadata.generatedAt,
  };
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
export function buildSalesPartnerTruthFromDetail(
  detail: PlatformPortalCustomerDetail,
): CustomerProductTruthRow {
  const entitled = hasSalesPartnerEntitlement(detail);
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
  return {
    productKey: "sales_partner",
    status: activeEntitlement || activeLicense ? "active" : entitled ? "entitled" : "not_entitled",
    layers: {
      entitlement: entitled ? (activeEntitlement || activeLicense ? "active" : "entitled") : "not_entitled",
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
      const mapped = mapWebsiteKompisStatusToTruth(input.websiteKompis, input.detail);
      rows.push({ ...mapped, title: product.title });
      continue;
    }
    if (key === "kompis_bedrift") {
      const mapped = buildKompisBedriftTruthFromDetail(
        input.detail,
        input.bedriftStatus,
      );
      rows.push({ ...mapped, title: product.title });
      continue;
    }
    if (key === "sales_partner_commercial") {
      const mapped = buildSalesPartnerTruthFromDetail(input.detail);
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
  );
  const salesPartner = buildSalesPartnerTruthFromDetail(input.detail);
  const websiteKompis = mapWebsiteKompisStatusToTruth(input.websiteKompis, input.detail);
  const appLicense = buildAppLicenseTruth(input.detail);
  const layers =
    input.registryProducts && input.registryProducts.length > 0
      ? buildRegistryProductTruthRows({
          detail: input.detail,
          websiteKompis: input.websiteKompis,
          bedriftStatus: input.bedriftStatus,
          registryProducts: input.registryProducts,
        })
      : [appLicense, websiteKompis, kompisBedrift, salesPartner];
  return {
    appLicense,
    websiteKompis,
    kompisBedrift,
    salesPartner,
    layers,
    modules: buildModulesTruth(input.detail),
    activatedServices: buildActivatedServicesMetric({
      websiteKompis: input.websiteKompis,
      salesPartnerActive: salesPartner.status === "active",
      bedriftEntitled:
        kompisBedrift.status === "active" || kompisBedrift.status === "entitled",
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
