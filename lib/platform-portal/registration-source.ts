/**
 * Documented registration source for Platform customer detail.
 * Never guess a source from email, partner flags, or missing metadata.
 */

export type RegistrationSourceReadState = "ready" | "unavailable";

export type CustomerRegistrationSource = {
  readState: RegistrationSourceReadState;
  sourceKey: string | null;
};

const KNOWN_SOURCE_KEYS = new Set([
  "self_service_wizard",
  "growth_partners_public_signup",
  "public_growth_partners",
  "free_account",
  "platform_admin_create",
  "seller_referral",
  "merchant_invite",
  "merchant_recruitment",
  "website_install",
]);

export function unavailableRegistrationSource(): CustomerRegistrationSource {
  return { readState: "unavailable", sourceKey: null };
}

export function parseDocumentedRegistrationSource(
  workspaceMetadata: unknown,
): CustomerRegistrationSource {
  if (workspaceMetadata == null) {
    return { readState: "ready", sourceKey: null };
  }
  if (typeof workspaceMetadata !== "object" || Array.isArray(workspaceMetadata)) {
    return { readState: "ready", sourceKey: null };
  }
  const raw = (workspaceMetadata as Record<string, unknown>).registration_source;
  if (typeof raw !== "string") {
    return { readState: "ready", sourceKey: null };
  }
  const key = raw.trim();
  if (!key) return { readState: "ready", sourceKey: null };
  return {
    readState: "ready",
    sourceKey: KNOWN_SOURCE_KEYS.has(key) ? key : key,
  };
}
