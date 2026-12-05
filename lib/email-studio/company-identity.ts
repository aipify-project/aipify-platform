/**
 * Resolve Email Studio company display identity from authorized Core branding
 * and customer_identity_profile_v1_20261205 sources — never invent placeholders
 * when verified company information exists.
 */

import {
  CUSTOMER_IDENTITY_PROFILE_CONTRACT,
  ORGANIZATION_IDENTITY_SOURCES,
} from "@/lib/customer-identity-profile/source-map";
import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";
import { resolveStudioCompanyDisplayName } from "./design";

export type EmailStudioCompanyIdentityInput = {
  branding?: SalesPartnerWhiteLabelBranding | null;
  /** companies.name / workspace display when available from APP context. */
  organizationDisplayName?: string | null;
  /** customers.company_name / registration legal name when available. */
  legalCompanyName?: string | null;
  fallbackLabel: string;
};

export type EmailStudioCompanyIdentity = {
  companyName: string;
  senderDisplayName: string;
  contract: typeof CUSTOMER_IDENTITY_PROFILE_CONTRACT;
  sources: typeof ORGANIZATION_IDENTITY_SOURCES;
  usedVerifiedCompany: boolean;
};

export function resolveEmailStudioCompanyIdentity(
  input: EmailStudioCompanyIdentityInput,
): EmailStudioCompanyIdentity {
  const candidates = [
    input.branding?.companyName,
    input.branding?.senderDisplayName,
    input.organizationDisplayName,
    input.legalCompanyName,
  ];

  let resolved = "";
  let usedVerified = false;
  for (const candidate of candidates) {
    const next = resolveStudioCompanyDisplayName(candidate, "");
    if (next) {
      resolved = next;
      usedVerified = true;
      break;
    }
  }

  if (!resolved) {
    resolved = input.fallbackLabel;
  }

  const sender = resolveStudioCompanyDisplayName(
    input.branding?.senderDisplayName || resolved,
    resolved,
  );

  return {
    companyName: resolved,
    senderDisplayName: sender,
    contract: CUSTOMER_IDENTITY_PROFILE_CONTRACT,
    sources: ORGANIZATION_IDENTITY_SOURCES,
    usedVerifiedCompany: usedVerified,
  };
}
