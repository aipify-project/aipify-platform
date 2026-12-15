import { LOCALE_COOKIE } from "./config";
import { isAipifyAuthCookieHost } from "@/lib/supabase/auth-cookies";

const PRODUCTION_LOCALE_COOKIE_DOMAIN = ".aipify.ai";

/** Set by proxy from `?lang=` / `?locale=` for server locale resolution. */
export const EXPLICIT_LOCALE_HEADER = "x-aipify-explicit-locale";

/**
 * Share `aipify-locale` across aipify.ai and app.aipify.ai in production
 * (same domain pattern as auth session cookies).
 */
export function getLocaleCookieOptions(host?: string | null): {
  path: string;
  maxAge: number;
  sameSite: "lax";
  secure?: boolean;
  domain?: string;
} {
  const base = {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax" as const,
  };

  if (process.env.NODE_ENV !== "production") {
    return base;
  }

  const options = { ...base, secure: true as const };
  if (isAipifyAuthCookieHost(host)) {
    return { ...options, domain: PRODUCTION_LOCALE_COOKIE_DOMAIN };
  }
  return options;
}

export { LOCALE_COOKIE };
