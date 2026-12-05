/**
 * P0 read-only trace for Aipify Group AS internal license / org / install identity.
 * Never writes. Never falls back to customer tenants (including pilot fixtures).
 * Missing identity → prepare YES pack; do not invent IDs.
 */

export type InternalAipifyIdentityStatus =
  | "verified"
  | "partial"
  | "missing"
  | "blocked_cross_tenant";

export type InternalAipifyIdentityTrace = {
  status: InternalAipifyIdentityStatus;
  organizationId: string | null;
  organizationSlug: string | null;
  companyCode: string | null;
  licenseId: string | null;
  installationId: string | null;
  contexts: {
    publicMainSite: "available" | "missing" | "unknown";
    appCustomerHelp: "available" | "missing" | "unknown";
    growthPartners: "available" | "missing" | "unknown";
    merchantSalesPartner: "available" | "missing" | "unknown";
    platformAdmin: "available" | "missing" | "unknown";
    platformSupport: "available" | "missing" | "unknown";
  };
  notes: string[];
  requiresOwnerYesForProvisioning: boolean;
};

const INTERNAL_SLUG_HINTS = ["aipify", "aipify-group", "aipify-internal"] as const;

export function isInternalAipifyOrganizationCandidate(input: {
  slug?: string | null;
  isPlatform?: boolean | null;
  companyCode?: string | null;
}): boolean {
  if (input.isPlatform === true) return true;
  const slug = (input.slug ?? "").trim().toLowerCase();
  if (INTERNAL_SLUG_HINTS.some((hint) => slug === hint || slug.startsWith(`${hint}-`))) {
    return true;
  }
  const code = (input.companyCode ?? "").trim().toUpperCase();
  // AIP-000003 is documented as Non-commercial Website Staging fixture — not Production internal identity.
  if (code === "AIP-000003") return false;
  return false;
}

export function buildInternalAipifyIdentityTrace(input: {
  organizationId?: string | null;
  organizationSlug?: string | null;
  companyCode?: string | null;
  isPlatform?: boolean | null;
  licenseId?: string | null;
  installationId?: string | null;
}): InternalAipifyIdentityTrace {
  const isInternal = isInternalAipifyOrganizationCandidate({
    slug: input.organizationSlug,
    isPlatform: input.isPlatform,
    companyCode: input.companyCode,
  });

  const notes: string[] = [];
  if ((input.companyCode ?? "").toUpperCase() === "AIP-000003") {
    notes.push(
      "AIP-000003 is the Website Staging fixture (non-commercial). Do not reuse as Production internal identity.",
    );
  }
  if (!isInternal) {
    notes.push(
      "No verified Aipify Group AS internal organization/license/install identity found in this read-only pass.",
    );
    return {
      status: "missing",
      organizationId: null,
      organizationSlug: null,
      companyCode: null,
      licenseId: null,
      installationId: null,
      contexts: {
        publicMainSite: "available",
        appCustomerHelp: "available",
        growthPartners: "unknown",
        merchantSalesPartner: "unknown",
        platformAdmin: "available",
        platformSupport: "available",
      },
      notes,
      requiresOwnerYesForProvisioning: true,
    };
  }

  const hasOrg = Boolean(input.organizationId);
  const hasLicense = Boolean(input.licenseId);
  const hasInstall = Boolean(input.installationId);
  const status: InternalAipifyIdentityStatus =
    hasOrg && hasLicense && hasInstall
      ? "verified"
      : hasOrg
        ? "partial"
        : "missing";

  if (!hasLicense) {
    notes.push("Internal organization found without a dedicated non-billable internal license record.");
  }
  if (!hasInstall) {
    notes.push("Internal organization found without a dedicated install identity for ordinary APP help.");
  }
  notes.push("Internal identity is not a billable customer product. No customer license required for ordinary Aipify help.");

  return {
    status,
    organizationId: input.organizationId ?? null,
    organizationSlug: input.organizationSlug ?? null,
    companyCode: input.companyCode ?? null,
    licenseId: input.licenseId ?? null,
    installationId: input.installationId ?? null,
    contexts: {
      publicMainSite: "available",
      appCustomerHelp: hasOrg ? "available" : "missing",
      growthPartners: "unknown",
      merchantSalesPartner: "unknown",
      platformAdmin: "available",
      platformSupport: "available",
    },
    notes,
    requiresOwnerYesForProvisioning: status !== "verified",
  };
}
