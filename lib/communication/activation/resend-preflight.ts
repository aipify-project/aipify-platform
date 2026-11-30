/**
 * Read-only Resend / DNS preflight contract (V22).
 * Never prints API keys. Never mutates DNS.
 */

export const AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT =
  "Aipify Group AS <partners@aipify.ai>" as const;

export const AIPIFY_SYSTEM_EMAIL_FROM_DOMAIN = "aipify.ai" as const;

/** Snapshot shape for owner/RESULT evidence — populate from DNS lookups, not secrets. */
export type ResendDnsPreflightSnapshot = {
  checkedAtIso: string;
  fromDomain: typeof AIPIFY_SYSTEM_EMAIL_FROM_DOMAIN;
  defaultFrom: typeof AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT;
  spfTxt: string | null;
  /** True when SPF TXT includes a Resend-recognized include (or documented SES path). */
  spfIncludesResendPath: boolean;
  dmarcTxt: string | null;
  dmarcPolicy: "none" | "quarantine" | "reject" | "unknown" | "missing";
  resendDkimTxtPresent: boolean;
  /** Public key material length only — never store full key in logs beyond presence. */
  resendDkimPublicKeyPresent: boolean;
  sendSubdomainCnamePresent: boolean;
  resendApiKeyConfiguredOnProcess: boolean;
  readyForTransportActivation: false | true;
  blockers: string[];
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
  const m = /;\s*p=(none|quarantine|reject)\b/i.exec(dmarcTxt);
  if (!m) return "unknown";
  return m[1]!.toLowerCase() as "none" | "quarantine" | "reject";
}

export function spfIncludesResendPath(spfTxt: string | null): boolean {
  if (!spfTxt) return false;
  const lower = spfTxt.toLowerCase();
  return RESEND_SPF_MARKERS.some((marker) => lower.includes(marker.toLowerCase()));
}

/**
 * Build preflight from observed DNS + env presence flags.
 * Callers pass DNS strings obtained out-of-band (e.g. Google DNS JSON).
 */
export function buildResendDnsPreflight(input: {
  checkedAtIso?: string;
  spfTxt: string | null;
  dmarcTxt: string | null;
  resendDkimTxt: string | null;
  sendSubdomainCname: string | null;
  /** Boolean only — never pass the key value. */
  resendApiKeyConfiguredOnProcess: boolean;
}): ResendDnsPreflightSnapshot {
  const spfOk = spfIncludesResendPath(input.spfTxt);
  const dkimPresent = Boolean(input.resendDkimTxt?.includes("p="));
  const dmarcPolicy = parseDmarcPolicy(input.dmarcTxt);
  const blockers: string[] = [];

  if (!input.spfTxt) blockers.push("spf_txt_missing");
  if (!spfOk) blockers.push("spf_missing_resend_include");
  if (!dkimPresent) blockers.push("resend_dkim_txt_missing");
  if (dmarcPolicy === "missing") blockers.push("dmarc_missing");
  if (!input.resendApiKeyConfiguredOnProcess) {
    blockers.push("resend_api_key_not_configured_in_this_process");
  }

  const ready = blockers.length === 0;

  return {
    checkedAtIso: input.checkedAtIso ?? new Date().toISOString(),
    fromDomain: AIPIFY_SYSTEM_EMAIL_FROM_DOMAIN,
    defaultFrom: AIPIFY_SYSTEM_EMAIL_FROM_DEFAULT,
    spfTxt: input.spfTxt,
    spfIncludesResendPath: spfOk,
    dmarcTxt: input.dmarcTxt,
    dmarcPolicy,
    resendDkimTxtPresent: Boolean(input.resendDkimTxt),
    resendDkimPublicKeyPresent: dkimPresent,
    sendSubdomainCnamePresent: Boolean(input.sendSubdomainCname?.trim()),
    resendApiKeyConfiguredOnProcess: input.resendApiKeyConfiguredOnProcess,
    readyForTransportActivation: ready,
    blockers,
  };
}

/** Process-local key presence only — never return the secret. */
export function isResendApiKeyConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}
