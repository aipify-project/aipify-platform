/**
 * Read-only Resend / DNS preflight contract.
 * Resend places SPF + MX on the `send` return-path subdomain — not on the apex SPF.
 * Never prints API keys. Never mutates DNS.
 */

export const AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT =
  "Aipify Group AS <partners@aipify.ai>" as const;

export const AIPIFY_SYSTEM_EMAIL_FROM_DOMAIN = "aipify.ai" as const;

/** Resend return-path / bounce subdomain (code + public DNS). */
export const AIPIFY_RESEND_SEND_SUBDOMAIN = "send.aipify.ai" as const;

export const AIPIFY_RESEND_DKIM_HOST = "resend._domainkey.aipify.ai" as const;

/** Expected Resend SPF on send subdomain (region-agnostic include). */
export const AIPIFY_RESEND_SEND_SPF_EXPECTED = "v=spf1 include:amazonses.com ~all" as const;

/**
 * Observed Production MX target region for send.aipify.ai (public DNS).
 * Owner must still confirm the Resend Domains UI shows the same region.
 */
export const AIPIFY_RESEND_SEND_MX_OBSERVED =
  "feedback-smtp.eu-west-1.amazonses.com" as const;

export type ResendDnsPreflightSnapshot = {
  checkedAtIso: string;
  sendingDomain: typeof AIPIFY_SYSTEM_EMAIL_FROM_DOMAIN;
  defaultFrom: typeof AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT;
  returnPathHost: typeof AIPIFY_RESEND_SEND_SUBDOMAIN;
  /** Apex SPF — must preserve existing mail (Domeneshop). Do not require Resend here. */
  apexSpfTxt: string | null;
  apexSpfPreservesExistingProvider: boolean;
  /** Wrong if someone added amazonses to apex; Resend docs say keep apex SPF unchanged. */
  apexSpfIncorrectlyIncludesAmazonses: boolean;
  sendSpfTxt: string | null;
  sendSpfOk: boolean;
  sendMxExchange: string | null;
  sendMxPriority: number | null;
  sendMxOk: boolean;
  dmarcTxt: string | null;
  dmarcPolicy: "none" | "quarantine" | "reject" | "unknown" | "missing";
  resendDkimTxtPresent: boolean;
  resendDkimPublicKeyPresent: boolean;
  resendApiKeyConfiguredOnProcess: boolean;
  dnsRecordsReady: boolean;
  readyForTransportActivation: false | true;
  blockers: string[];
  notes: string[];
};

const RESEND_SPF_MARKERS = [
  "include:amazonses.com",
  "include:_spf.resend.com",
  "include:resend.com",
] as const;

export function parseDmarcPolicy(
  dmarcTxt: string | null,
): ResendDnsPreflightSnapshot["dmarcPolicy"] {
  if (!dmarcTxt) return "missing";
  const m = /(?:^|;)\s*p=(none|quarantine|reject)\b/i.exec(dmarcTxt);
  if (!m) return "unknown";
  return m[1]!.toLowerCase() as "none" | "quarantine" | "reject";
}

export function spfIncludesResendPath(spfTxt: string | null): boolean {
  if (!spfTxt) return false;
  const lower = spfTxt.toLowerCase();
  return RESEND_SPF_MARKERS.some((marker) => lower.includes(marker.toLowerCase()));
}

export function parseMxExchange(
  mxData: string | null,
): { priority: number; exchange: string } | null {
  if (!mxData) return null;
  const m = /^\s*(\d+)\s+(\S+)\.?$/i.exec(mxData.trim());
  if (!m) return null;
  return { priority: Number(m[1]), exchange: m[2]!.replace(/\.$/, "").toLowerCase() };
}

/**
 * Build preflight from observed DNS + env presence flags.
 * Pass apex SPF separately from send-subdomain SPF.
 */
export function buildResendDnsPreflight(input: {
  checkedAtIso?: string;
  apexSpfTxt: string | null;
  sendSpfTxt: string | null;
  /** e.g. "10 feedback-smtp.eu-west-1.amazonses.com." */
  sendMxData: string | null;
  dmarcTxt: string | null;
  resendDkimTxt: string | null;
  resendApiKeyConfiguredOnProcess: boolean;
}): ResendDnsPreflightSnapshot {
  const sendSpfOk = spfIncludesResendPath(input.sendSpfTxt);
  const mx = parseMxExchange(input.sendMxData);
  const sendMxOk = Boolean(
    mx &&
      mx.priority === 10 &&
      mx.exchange.startsWith("feedback-smtp.") &&
      mx.exchange.endsWith(".amazonses.com"),
  );
  const dkimPresent = Boolean(input.resendDkimTxt?.includes("p="));
  const dmarcPolicy = parseDmarcPolicy(input.dmarcTxt);
  const apexHasAmazonses = spfIncludesResendPath(input.apexSpfTxt);
  const apexPreserves =
    Boolean(input.apexSpfTxt?.toLowerCase().includes("include:_spf.domeneshop.no")) &&
    !apexHasAmazonses;

  const blockers: string[] = [];
  const notes: string[] = [];

  if (!input.sendSpfTxt) blockers.push("send_spf_txt_missing");
  else if (!sendSpfOk) blockers.push("send_spf_missing_amazonses_include");

  if (!input.sendMxData) blockers.push("send_mx_missing");
  else if (!sendMxOk) blockers.push("send_mx_unexpected");

  if (!dkimPresent) blockers.push("resend_dkim_txt_missing");
  if (dmarcPolicy === "missing") blockers.push("dmarc_missing");

  if (!input.apexSpfTxt) {
    notes.push("apex_spf_missing_review_domeneshop_mail");
  } else if (apexHasAmazonses) {
    notes.push(
      "apex_spf_contains_amazonses_unusual_for_resend_keep_resend_spf_on_send_subdomain_only",
    );
  } else if (!apexPreserves) {
    notes.push("apex_spf_present_but_not_domeneshop_review_before_change");
  } else {
    notes.push("apex_spf_ok_leave_domeneshop_unchanged");
  }

  if (dmarcPolicy === "none") {
    notes.push("dmarc_p_none_ok_for_monitoring_optional_add_rua");
  }

  if (!input.resendApiKeyConfiguredOnProcess) {
    blockers.push("resend_api_key_not_configured_in_this_process");
  }

  const dnsRecordsReady =
    sendSpfOk && sendMxOk && dkimPresent && dmarcPolicy !== "missing";

  return {
    checkedAtIso: input.checkedAtIso ?? new Date().toISOString(),
    sendingDomain: AIPIFY_SYSTEM_EMAIL_FROM_DOMAIN,
    defaultFrom: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
    returnPathHost: AIPIFY_RESEND_SEND_SUBDOMAIN,
    apexSpfTxt: input.apexSpfTxt,
    apexSpfPreservesExistingProvider: apexPreserves,
    apexSpfIncorrectlyIncludesAmazonses: apexHasAmazonses,
    sendSpfTxt: input.sendSpfTxt,
    sendSpfOk,
    sendMxExchange: mx?.exchange ?? null,
    sendMxPriority: mx?.priority ?? null,
    sendMxOk,
    dmarcTxt: input.dmarcTxt,
    dmarcPolicy,
    resendDkimTxtPresent: Boolean(input.resendDkimTxt),
    resendDkimPublicKeyPresent: dkimPresent,
    resendApiKeyConfiguredOnProcess: input.resendApiKeyConfiguredOnProcess,
    dnsRecordsReady,
    readyForTransportActivation: dnsRecordsReady && input.resendApiKeyConfiguredOnProcess,
    blockers,
    notes,
  };
}

/** @deprecated Use buildResendDnsPreflight with apexSpfTxt + sendSpfTxt. */
export function spfIncludesResendPathLegacy(spfTxt: string | null): boolean {
  return spfIncludesResendPath(spfTxt);
}

export function isResendApiKeyConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}
