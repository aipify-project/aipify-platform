/**
 * Support Center V2 — right-rail customer operations view model.
 * Reads only non-secret fields already present on the ticket / known Core
 * identity enrichment. Never invents install tokens or license secrets.
 */

import type { PlatformSupportTicketsListItem } from "@/lib/platform-portal/support-tickets-read-adapter";
import {
  authorizeInternalCustomerOps,
  type InternalCustomerOpsAccessDecision,
  type InternalCustomerOpsActor,
} from "./internal-customer-ops-capability";
import { getProfessionalServicesCatalogStatus } from "./professional-services-catalog";
import {
  attemptSecureAccessAction,
  getSecureAccessGateState,
  type SecureAccessActionResult,
} from "./secure-access-contract";

export type CustomerOpsActionId =
  | "view_public_embed"
  | "copy_public_embed"
  | "verify_installation"
  | "open_website"
  | "secure_access"
  | "installation_history";

export type CustomerOpsActionState = {
  id: CustomerOpsActionId;
  available: boolean;
  blockedReason: string | null;
};

export type CustomerOpsPanelModel = {
  access: InternalCustomerOpsAccessDecision;
  customerName: string;
  productLabel: string;
  productRefRaw: string | null;
  channel: string;
  companyId: string;
  domainLabel: string | null;
  licenseStatusLabel: string;
  installationStatusLabel: string;
  lastSignalLabel: string;
  paidServiceStatusCode: string;
  scopeLabel: string;
  actions: CustomerOpsActionState[];
  professionalServicesStatusCode: string;
  secureAccessVaultLive: false;
  /** Account / general tickets without install product context. */
  compactAccountContext: boolean;
};

const PRODUCT_REF_LABELS: Record<string, string> = {
  kompis_web: "Buddy Web",
  kompis_bedrift: "Buddy Company",
  kompis_bedrift_app: "Buddy Company",
  sales_partner: "Sales Partner",
  app_portal: "Customer APP",
  general: "Account support",
  account: "Account support",
  billing: "Billing",
  license: "License",
};

function humanizeProductRef(raw: string): string {
  return raw
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function resolveSupportProductLabel(
  relatedModule: string | null | undefined,
  productLabel: string | null | undefined,
): { label: string; raw: string | null; compactAccountContext: boolean } {
  const labeled = productLabel?.trim() || "";
  const raw = relatedModule?.trim() || "";
  if (labeled && !/^[a-z0-9_]+$/i.test(labeled)) {
    return { label: labeled, raw: raw || null, compactAccountContext: false };
  }
  const key = (labeled || raw).toLowerCase();
  if (!key) {
    return { label: "Account support", raw: null, compactAccountContext: true };
  }
  if (PRODUCT_REF_LABELS[key]) {
    return {
      label: PRODUCT_REF_LABELS[key]!,
      raw: key,
      compactAccountContext: key === "general" || key === "account" || key === "billing",
    };
  }
  // Never show raw snake_case product ids as the primary label.
  return {
    label: humanizeProductRef(key),
    raw: key,
    compactAccountContext: false,
  };
}

function blocked(
  id: CustomerOpsActionId,
  reason: string,
): CustomerOpsActionState {
  return { id, available: false, blockedReason: reason };
}

/**
 * Build the exclusive internal ops rail model.
 * Public embed / verify / history stay honest-blocked until Core adapters exist.
 */
export function buildCustomerOpsPanelModel(input: {
  ticket: PlatformSupportTicketsListItem;
  actor: InternalCustomerOpsActor;
  verifiedDomain?: string | null;
  lastHeartbeatAt?: string | null;
  licenseStatusLabel?: string | null;
  installationStatusLabel?: string | null;
}): CustomerOpsPanelModel {
  const access = authorizeInternalCustomerOps(input.actor);
  const services = getProfessionalServicesCatalogStatus();
  void getSecureAccessGateState();

  const product = resolveSupportProductLabel(
    input.ticket.related_module,
    input.ticket.product_label,
  );

  const baseActions: CustomerOpsActionState[] = [
    blocked(
      "view_public_embed",
      "Shown only when Core classifies an embed as public for this customer.",
    ),
    blocked(
      "copy_public_embed",
      "Copy stays unavailable until a server-classified public embed exists.",
    ),
    blocked(
      "verify_installation",
      "Installation verification requires an authorized Core verifier for this scope.",
    ),
    blocked(
      "open_website",
      "Open website requires a verified authorized domain for this customer.",
    ),
    blocked(
      "secure_access",
      "Secure access remains closed. Prefer delegated collaborator access.",
    ),
    blocked(
      "installation_history",
      "Installation history appears when Core events are authorized for this ticket.",
    ),
  ];

  const customerName = input.ticket.company_name?.trim() || "Customer";
  const unavailable = "Unavailable";

  if (!access.ok) {
    return {
      access,
      customerName,
      productLabel: product.label,
      productRefRaw: product.raw,
      channel: input.ticket.channel,
      companyId: input.ticket.company_id,
      domainLabel: input.verifiedDomain?.trim() || null,
      licenseStatusLabel: unavailable,
      installationStatusLabel: unavailable,
      lastSignalLabel: unavailable,
      paidServiceStatusCode: services.statusCode,
      scopeLabel: "Blocked",
      actions: baseActions.map((a) => blocked(a.id, access.message)),
      professionalServicesStatusCode: services.statusCode,
      secureAccessVaultLive: false,
      compactAccountContext: product.compactAccountContext,
    };
  }

  const domain = input.verifiedDomain?.trim() || null;
  if (domain) {
    const openIdx = baseActions.findIndex((a) => a.id === "open_website");
    if (openIdx >= 0) {
      baseActions[openIdx] = {
        id: "open_website",
        available: true,
        blockedReason: null,
      };
    }
  }

  // Account tickets without install/product context stay compact — hide install noise.
  const actions = product.compactAccountContext
    ? baseActions.filter((a) => a.id === "secure_access" || a.id === "open_website")
    : baseActions;

  return {
    access,
    customerName,
    productLabel: product.label,
    productRefRaw: product.raw,
    channel: input.ticket.channel,
    companyId: input.ticket.company_id,
    domainLabel: domain,
    licenseStatusLabel:
      input.licenseStatusLabel?.trim() || "Verified license status unavailable",
    installationStatusLabel:
      input.installationStatusLabel?.trim() ||
      (product.compactAccountContext
        ? "Not applicable for account support"
        : "Verified installation status unavailable"),
    lastSignalLabel: input.lastHeartbeatAt?.trim() || "No verified signal yet",
    paidServiceStatusCode: services.statusCode,
    scopeLabel: product.compactAccountContext
      ? "Account support — customer identity only"
      : "Ticket + authorized customer installations only",
    actions,
    professionalServicesStatusCode: services.statusCode,
    secureAccessVaultLive: false,
    compactAccountContext: product.compactAccountContext,
  };
}

export function runCustomerOpsSecureAccess(
  ticketId: string,
  actorAuthorized: boolean,
): SecureAccessActionResult {
  void getSecureAccessGateState();
  return attemptSecureAccessAction({
    action: "request_customer_share",
    ticketId,
    actorAuthorized,
  });
}
