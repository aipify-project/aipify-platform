/**
 * Sender-domain status for Email Studio — presentation only.
 * DNS / provider writes stay closed until separate owner YES.
 */

import type { SalesPartnerWhiteLabelBranding } from "@/lib/sales-partner-commercial-product/white-label";
import { resolveStudioCompanyDisplayName } from "./design";

export type EmailStudioSenderDomainStatus =
  | "not_configured"
  | "pending_verification"
  | "verified"
  | "requires_attention"
  | "error";

export type EmailStudioSenderStatusView = {
  displayName: string;
  replyTo: string | null;
  customFromAllowed: boolean;
  domainStatus: EmailStudioSenderDomainStatus;
  spf: "unknown" | "pass" | "fail";
  dkim: "unknown" | "pass" | "fail";
  dmarc: "unknown" | "pass" | "fail";
  dnsWritesAllowed: false;
  verifyActionAllowed: false;
  instructions: "use_provider_dns_after_activation";
};

export function buildEmailStudioSenderStatus(
  branding: SalesPartnerWhiteLabelBranding | null | undefined,
  companyFallback = "Your company",
): EmailStudioSenderStatusView {
  const replyTo = branding?.replyToEmail?.trim() || null;
  const customFromAllowed = Boolean(branding?.customFromAllowed);
  let domainStatus: EmailStudioSenderDomainStatus = "not_configured";
  if (customFromAllowed) domainStatus = "verified";
  else if (replyTo) domainStatus = "pending_verification";

  return {
    displayName: resolveStudioCompanyDisplayName(
      branding?.senderDisplayName || branding?.companyName,
      companyFallback,
    ),
    replyTo,
    customFromAllowed,
    domainStatus,
    spf: "unknown",
    dkim: "unknown",
    dmarc: "unknown",
    dnsWritesAllowed: false,
    verifyActionAllowed: false,
    instructions: "use_provider_dns_after_activation",
  };
}
