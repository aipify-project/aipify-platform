/**
 * Public Aipify seller application — resume after existing-account sign-in.
 * Client-safe helpers. Draft PII stays in same-origin sessionStorage or a
 * server-side store keyed by a short-lived opaque reference.
 */
import { GROWTH_PARTNERS_ROUTE } from "@/lib/growth-partner-signup/constants";
import { isCustomerPortalHost, isMarketingApexHost } from "@/lib/portals/hosts";

export const GP_SELLER_APPLY_DRAFT_SESSION_KEY = "aipify.growth_partner_application_draft.v1";
/** HttpOnly opaque reference only — never the draft payload. */
export const GP_SELLER_APPLY_DRAFT_REF_COOKIE = "aipify_gp_apply_ref_v1";
export const GP_SELLER_APPLY_HASH = "#apply";
export const GP_SELLER_APPLY_DRAFT_TTL_SECONDS = 60 * 60 * 2;
export const GP_SELLER_APPLICATION_CONTINUE_ROUTE = "/seller-application/continue";

export const GP_SELLER_APPLY_DRAFT_FIELDS = [
  "full_name",
  "email",
  "phone_number",
  "professional_role",
  "company_name",
  "business_registration_number",
  "address",
  "website",
  "market",
  "experience",
] as const;

export type GpSellerDraftPayload = Record<string, string | number>;

const PRODUCTION_MARKETING_ORIGIN = "https://aipify.ai";

/** Relative return path after auth — safe for sanitizeNextPath on app.aipify.ai. */
export function buildSellerApplyReturnPath(locale?: string | null): string {
  const lang = locale?.trim().toLowerCase();
  const params = new URLSearchParams();
  if (lang) params.set("lang", lang);
  params.set("resume", "1");
  const search = params.toString();
  return `${GROWTH_PARTNERS_ROUTE}${search ? `?${search}` : ""}${GP_SELLER_APPLY_HASH}`;
}

export function isPublicSellerApplyReturnPath(pathnameWithSearchAndHash: string): boolean {
  try {
    const parsed = new URL(pathnameWithSearchAndHash, "https://app.aipify.ai");
    if (parsed.origin !== "https://app.aipify.ai") return false;
    if (parsed.pathname !== GROWTH_PARTNERS_ROUTE) return false;
    const resume = parsed.searchParams.get("resume") === "1";
    const applyHash =
      parsed.hash === GP_SELLER_APPLY_HASH || parsed.hash === "#seller-application-form";
    return resume || applyHash;
  } catch {
    return false;
  }
}

/** Existing customer sign-in — lands back on the public apply section. */
export function buildSellerApplicationLoginUrl(locale?: string | null): string {
  const next = buildSellerApplyReturnPath(locale);
  const params = new URLSearchParams({
    portal: "customer",
    next,
  });
  const lang = locale?.trim().toLowerCase();
  if (lang) params.set("lang", lang);
  return `/login?${params.toString()}`;
}

export function buildSellerApplicationLoginAbsoluteUrl(
  locale?: string | null,
  appOrigin = "https://app.aipify.ai",
): string {
  const relative = buildSellerApplicationLoginUrl(locale);
  return `${appOrigin.replace(/\/$/, "")}${relative}`;
}

/**
 * After auth on app.aipify.ai, send applicants back to the public marketing
 * apply page. Relative `/growth-partners` on the app host is not the public form.
 */
export function resolveSellerApplyPostAuthDestination(
  nextPath: string,
  host?: string | null,
  production = process.env.NODE_ENV === "production",
): string {
  if (!isPublicSellerApplyReturnPath(nextPath)) return nextPath;
  if (!production) return nextPath;
  if (isCustomerPortalHost(host) || (!isMarketingApexHost(host) && host)) {
    return `${PRODUCTION_MARKETING_ORIGIN}${nextPath}`;
  }
  return nextPath;
}

function stripDraftSecrets(payload: GpSellerDraftPayload): GpSellerDraftPayload {
  const next: GpSellerDraftPayload = {};
  for (const [key, value] of Object.entries(payload)) {
    if (/password|token|secret|otp/i.test(key)) continue;
    next[key] = value;
  }
  return next;
}

export function sanitizeSellerApplyDraft(input: unknown): GpSellerDraftPayload | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const raw = input as Record<string, unknown>;
  const next: GpSellerDraftPayload = {};
  if (typeof raw.step === "number" && raw.step >= 1 && raw.step <= 3) {
    next.step = raw.step;
  }
  if (typeof raw.country === "string") next.country = raw.country.slice(0, 8);
  if (typeof raw.phoneDial === "string") next.phoneDial = raw.phoneDial.slice(0, 8);
  if (typeof raw.locale === "string") next.locale = raw.locale.trim().toLowerCase().slice(0, 8);
  for (const field of GP_SELLER_APPLY_DRAFT_FIELDS) {
    if (typeof raw[field] === "string") next[field] = raw[field].slice(0, 500);
  }
  for (const flag of [
    "registered_business",
    "certification_understood",
    "info_accurate",
    "terms_accepted",
  ] as const) {
    if (raw[flag] === 1 || raw[flag] === "1" || raw[flag] === true) next[flag] = 1;
  }
  return Object.keys(next).length > 0 ? stripDraftSecrets(next) : null;
}

export function serializeSellerApplyDraft(payload: GpSellerDraftPayload): string | null {
  const safe = sanitizeSellerApplyDraft(payload);
  if (!safe) return null;
  const raw = JSON.stringify(safe);
  if (raw.length > 4096) return null;
  return raw;
}

export function isSellerApplicationContinuePath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return (
    pathname === GP_SELLER_APPLICATION_CONTINUE_ROUTE ||
    pathname.startsWith(`${GP_SELLER_APPLICATION_CONTINUE_ROUTE}/`)
  );
}

export function buildSellerApplyMarketingAbsoluteUrl(
  locale?: string | null,
  production = process.env.NODE_ENV === "production",
): string {
  const path = buildSellerApplyReturnPath(locale);
  return production ? `${PRODUCTION_MARKETING_ORIGIN}${path}` : path;
}