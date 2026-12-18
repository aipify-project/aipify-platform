/**
 * Administrator notification recipient resolution for public seller applications.
 *
 * Feature owner: PLATFORM (Communication Center) + APP (customer-owned seller programs)
 *
 * Rules:
 * - Never hardcode administrator mailboxes in source.
 * - Aipify public recruitment uses Platform Communication Center configuration
 *   (deploy-time Communication Center settings via CSP_ADMIN_NOTIFY_EMAILS /
 *   GP_SELLER_ADMIN_NOTIFY_EMAILS — managed outside code).
 * - Customer-owned seller programs resolve only from the recruiting company's
 *   own notification settings. Never fall back to Aipify administrators.
 * - Empty recipient lists are honest `no_recipients` — never treated as success.
 */

export type SellerAdminNotifyProgramKind = "aipify_public" | "customer_owned";

export type SellerAdminNotifyResolution = {
  emails: string[];
  source:
    | "platform_communication_center"
    | "recruiting_company_settings"
    | "none";
  programKind: SellerAdminNotifyProgramKind;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseConfiguredNotifyEmails(raw: string | null | undefined): string[] {
  if (!raw?.trim()) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(/[,;\s]+/)) {
    const email = part.trim().toLowerCase();
    if (!email || email.length > 254 || !EMAIL_RE.test(email)) continue;
    if (seen.has(email)) continue;
    seen.add(email);
    out.push(email);
    if (out.length >= 20) break;
  }
  return out;
}

/**
 * Resolve admin notify recipients for a seller application.
 * Caller supplies recruiting-company settings when the program is customer-owned.
 */
export function resolveSellerAdminNotifyRecipients(input: {
  programKind: SellerAdminNotifyProgramKind;
  /** Recruiting company Communication Center / portal notification emails. */
  recruitingCompanyNotifyEmails?: string[] | string | null;
  /**
   * Platform Communication Center deploy configuration (env bridge).
   * Used only for Aipify public recruitment — never for customer-owned programs.
   */
  platformCommunicationCenterRaw?: string | null;
}): SellerAdminNotifyResolution {
  if (input.programKind === "customer_owned") {
    const fromCompany = Array.isArray(input.recruitingCompanyNotifyEmails)
      ? parseConfiguredNotifyEmails(input.recruitingCompanyNotifyEmails.join(","))
      : parseConfiguredNotifyEmails(input.recruitingCompanyNotifyEmails);
    return {
      emails: fromCompany,
      source: fromCompany.length > 0 ? "recruiting_company_settings" : "none",
      programKind: "customer_owned",
    };
  }

  const fromPlatform = parseConfiguredNotifyEmails(
    input.platformCommunicationCenterRaw ??
      process.env.CSP_ADMIN_NOTIFY_EMAILS ??
      process.env.GP_SELLER_ADMIN_NOTIFY_EMAILS,
  );
  return {
    emails: fromPlatform,
    source: fromPlatform.length > 0 ? "platform_communication_center" : "none",
    programKind: "aipify_public",
  };
}

/** Mask for Platform UI — never echo full mailboxes in diagnostics dumps. */
export function maskNotifyEmail(email: string): string {
  const trimmed = email.trim().toLowerCase();
  const at = trimmed.indexOf("@");
  if (at < 1) return "***";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${domain}`;
}

export function describeAdminNotifyConfiguration(
  resolution: SellerAdminNotifyResolution,
): {
  configured: boolean;
  recipientCount: number;
  source: SellerAdminNotifyResolution["source"];
  maskedRecipients: string[];
} {
  return {
    configured: resolution.emails.length > 0,
    recipientCount: resolution.emails.length,
    source: resolution.source,
    maskedRecipients: resolution.emails.map(maskNotifyEmail),
  };
}
