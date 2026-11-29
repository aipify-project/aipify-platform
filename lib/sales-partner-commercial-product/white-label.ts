/**
 * Tenant white-label branding for Sales Partner commercial programs.
 * Server must resolve tenant/program — never trust client IDs alone.
 */

import { LOCALES } from "@/lib/i18n/config";
import { SALES_PARTNER_WHITE_LABEL_LOGO } from "./constants";

export type SalesPartnerWhiteLabelBranding = {
  companyName: string;
  programName: string;
  logoPath: string | null;
  primaryColor: string;
  secondaryColor: string;
  websiteUrl: string | null;
  supportContact: string | null;
  senderDisplayName: string | null;
  replyToEmail: string | null;
  /** Verified sending domain required before custom From — else shared approved sender. */
  customFromAllowed: boolean;
  termsUrl: string | null;
  privacyUrl: string | null;
  socialLinks: Array<{ network: string; url: string }>;
  programLocales: string[];
  defaultLocale: string;
  /** Always false — Product of Aipify cannot be removed. */
  allowRemoveVendorAttribution: false;
};

export type WhiteLabelValidationIssue =
  | "company_name_required"
  | "program_name_required"
  | "invalid_primary_color"
  | "invalid_secondary_color"
  | "invalid_https_url"
  | "invalid_reply_to"
  | "custom_from_without_verified_domain"
  | "logo_too_large"
  | "logo_mime_rejected"
  | "logo_svg_rejected"
  | "logo_magic_mismatch"
  | "default_locale_not_in_program"
  | "vendor_attribution_locked";

/** Reject SVG/HTML and verify PNG/JPEG/WebP magic bytes when provided. */
export function inspectSalesPartnerLogoBytes(
  bytes: Uint8Array | null | undefined,
  declaredMime?: string | null,
): { ok: true; mime: "image/png" | "image/jpeg" | "image/webp" } | { ok: false; issue: WhiteLabelValidationIssue } {
  if (!bytes || bytes.length === 0) {
    return { ok: false, issue: "logo_mime_rejected" };
  }
  if (bytes.length > SALES_PARTNER_WHITE_LABEL_LOGO.maxBytes) {
    return { ok: false, issue: "logo_too_large" };
  }
  const head = Array.from(bytes.slice(0, 16));
  const asText = new TextDecoder("utf-8", { fatal: false }).decode(bytes.slice(0, 256)).toLowerCase();
  if (asText.includes("<svg") || asText.includes("<!doctype") || asText.includes("<html")) {
    return { ok: false, issue: "logo_svg_rejected" };
  }
  let mime: "image/png" | "image/jpeg" | "image/webp" | null = null;
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
    mime = "image/png";
  } else if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    mime = "image/jpeg";
  } else if (
    head[0] === 0x52 &&
    head[1] === 0x49 &&
    head[2] === 0x46 &&
    head[3] === 0x46 &&
    head[8] === 0x57 &&
    head[9] === 0x45 &&
    head[10] === 0x42 &&
    head[11] === 0x50
  ) {
    mime = "image/webp";
  }
  if (!mime) return { ok: false, issue: "logo_mime_rejected" };
  if (declaredMime && declaredMime !== mime) {
    return { ok: false, issue: "logo_magic_mismatch" };
  }
  return { ok: true, mime };
}

const HEX_COLOR = /^#([0-9a-fA-F]{6})$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidHttpsUrl(value: string | null | undefined): boolean {
  if (!value?.trim()) return true;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function contrastRatioApprox(hexA: string, hexB: string): number {
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    const r = ((n >> 16) & 255) / 255;
    const g = ((n >> 8) & 255) / 255;
    const b = (n & 255) / 255;
    const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  };
  const L1 = lum(hexA);
  const L2 = lum(hexB);
  const lighter = Math.max(L1, L2);
  const darker = Math.min(L1, L2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function defaultSalesPartnerWhiteLabel(
  companyName = "Your company",
  programName = "Sales Partner",
): SalesPartnerWhiteLabelBranding {
  return {
    companyName,
    programName,
    logoPath: null,
    primaryColor: "#7C3AED",
    secondaryColor: "#6366F1",
    websiteUrl: null,
    supportContact: null,
    senderDisplayName: null,
    replyToEmail: null,
    customFromAllowed: false,
    termsUrl: null,
    privacyUrl: null,
    socialLinks: [],
    programLocales: [...LOCALES],
    defaultLocale: "en",
    allowRemoveVendorAttribution: false,
  };
}

export function validateSalesPartnerWhiteLabel(
  input: Partial<Omit<SalesPartnerWhiteLabelBranding, "allowRemoveVendorAttribution">> & {
    /** Tenants may attempt true — always rejected; output remains false. */
    allowRemoveVendorAttribution?: boolean;
    logoByteLength?: number;
    logoMime?: string | null;
    domainVerified?: boolean;
  },
): { ok: true; value: SalesPartnerWhiteLabelBranding } | { ok: false; issues: WhiteLabelValidationIssue[] } {
  const issues: WhiteLabelValidationIssue[] = [];
  const companyName = String(input.companyName ?? "").trim();
  const programName = String(input.programName ?? "").trim();
  if (!companyName) issues.push("company_name_required");
  if (!programName) issues.push("program_name_required");

  const primaryColor = String(input.primaryColor ?? "").trim();
  const secondaryColor = String(input.secondaryColor ?? "").trim();
  if (!HEX_COLOR.test(primaryColor)) issues.push("invalid_primary_color");
  if (!HEX_COLOR.test(secondaryColor)) issues.push("invalid_secondary_color");

  for (const url of [input.websiteUrl, input.termsUrl, input.privacyUrl]) {
    if (url && !isValidHttpsUrl(url)) issues.push("invalid_https_url");
  }
  for (const link of input.socialLinks ?? []) {
    if (!isValidHttpsUrl(link.url)) issues.push("invalid_https_url");
  }

  const replyTo = input.replyToEmail?.trim() || null;
  if (replyTo && !EMAIL_RE.test(replyTo)) issues.push("invalid_reply_to");

  if (input.customFromAllowed && !input.domainVerified) {
    issues.push("custom_from_without_verified_domain");
  }

  if (typeof input.logoByteLength === "number" && input.logoByteLength > SALES_PARTNER_WHITE_LABEL_LOGO.maxBytes) {
    issues.push("logo_too_large");
  }
  if (
    input.logoMime &&
    !(SALES_PARTNER_WHITE_LABEL_LOGO.allowedMime as readonly string[]).includes(input.logoMime)
  ) {
    issues.push("logo_mime_rejected");
  }

  const programLocales = (input.programLocales ?? ["en"]).map((l) => l.trim()).filter(Boolean);
  const defaultLocale = String(input.defaultLocale ?? "en").trim();
  if (!programLocales.includes(defaultLocale)) issues.push("default_locale_not_in_program");

  if (input.allowRemoveVendorAttribution === true) {
    issues.push("vendor_attribution_locked");
  }

  if (issues.length) return { ok: false, issues };

  return {
    ok: true,
    value: {
      companyName,
      programName,
      logoPath: input.logoPath?.trim() || null,
      primaryColor,
      secondaryColor,
      websiteUrl: input.websiteUrl?.trim() || null,
      supportContact: input.supportContact?.trim() || null,
      senderDisplayName: input.senderDisplayName?.trim() || null,
      replyToEmail: replyTo,
      customFromAllowed: Boolean(input.customFromAllowed) && Boolean(input.domainVerified),
      termsUrl: input.termsUrl?.trim() || null,
      privacyUrl: input.privacyUrl?.trim() || null,
      socialLinks: (input.socialLinks ?? [])
        .map((s) => ({ network: s.network.trim(), url: s.url.trim() }))
        .filter((s) => s.network && s.url),
      programLocales,
      defaultLocale,
      allowRemoveVendorAttribution: false,
    },
  };
}
