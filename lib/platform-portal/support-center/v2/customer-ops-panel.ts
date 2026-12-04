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
  channel: string;
  companyId: string;
  domainLabel: string | null;
  licenseStatusLabel: string;
  installationStatusLabel: string;
  lastSignalLabel: string;
  paidServiceStatusLabel: string;
  scopeLabel: string;
  actions: CustomerOpsActionState[];
  professionalServicesStatusCode: string;
  secureAccessVaultLive: false;
};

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
}): CustomerOpsPanelModel {
  const access = authorizeInternalCustomerOps(input.actor);
  const services = getProfessionalServicesCatalogStatus();
  const secure = getSecureAccessGateState();

  const baseActions: CustomerOpsActionState[] = [
    blocked(
      "view_public_embed",
      "Public embed is shown only when Core classifies the snippet as public. Private tokens stay hidden.",
    ),
    blocked(
      "copy_public_embed",
      "Copy stays blocked until a server-classified public embed is available for this ticket scope.",
    ),
    blocked(
      "verify_installation",
      "Installation verification reuses the existing read-only verifier. Scope and SSRF guards are required before live checks.",
    ),
    blocked(
      "open_website",
      "Open website requires a verified authorized domain for this customer.",
    ),
    blocked(
      "secure_access",
      "Secure access vault is prepared but not activated. Prefer delegated collaborator access.",
    ),
    blocked(
      "installation_history",
      "Installation history reads existing Core events only — wire pending authorized adapter.",
    ),
  ];

  if (!access.ok) {
    return {
      access,
      customerName: input.ticket.company_name?.trim() || "—",
      productLabel: input.ticket.product_label?.trim() || input.ticket.related_module || "—",
      channel: input.ticket.channel,
      companyId: input.ticket.company_id,
      domainLabel: input.verifiedDomain?.trim() || null,
      licenseStatusLabel: "Unavailable",
      installationStatusLabel: "Unavailable",
      lastSignalLabel: "Unavailable",
      paidServiceStatusLabel: services.message,
      scopeLabel: "Blocked",
      actions: baseActions.map((a) =>
        blocked(a.id, access.message),
      ),
      professionalServicesStatusCode: services.statusCode,
      secureAccessVaultLive: false,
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

  return {
    access,
    customerName: input.ticket.company_name?.trim() || "—",
    productLabel: input.ticket.product_label?.trim() || input.ticket.related_module || "—",
    channel: input.ticket.channel,
    companyId: input.ticket.company_id,
    domainLabel: domain,
    licenseStatusLabel: "License status from Core — no secret keys shown",
    installationStatusLabel: "Installation status from Core verifier when available",
    lastSignalLabel: input.lastHeartbeatAt?.trim() || "No verified signal yet",
    paidServiceStatusLabel: services.message,
    scopeLabel: "Ticket + authorized customer installations only",
    actions: baseActions,
    professionalServicesStatusCode: services.statusCode,
    secureAccessVaultLive: false,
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
