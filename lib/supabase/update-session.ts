import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeNextPath } from "@/lib/auth/safe-next-path";
import { resolveSellerApplyPostAuthDestination } from "@/lib/growth-partner-signup/application-resume";
import { LOCALE_COOKIE } from "@/lib/i18n/config";
import {
  EXPLICIT_LOCALE_HEADER,
  getLocaleCookieOptions,
} from "@/lib/i18n/locale-cookie";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import { isPublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import {
  buildCustomerPortalUrl,
  resolveCustomerPortalLoginUrl,
  resolveLoginPageCanonicalRedirect,
} from "@/lib/portals/customer-portal-url";
import {
  getPlatformAccessProfile,
  isSuperAdminHost,
  resolvePortalRouteDecision,
  resolvePostLoginPath,
  shouldCanonicalizeToCustomerPortal,
} from "@/lib/portals";
import { mergeAuthCookieOptions } from "@/lib/supabase/auth-cookies";
import { isSessionAccessValid } from "@/lib/supabase/session-auth";
import { withSupabaseAuthCookies } from "@/lib/supabase/session-cookies";

const PROTECTED_PREFIXES = ["/dashboard", "/app", "/platform", "/super"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function readExplicitLocaleParam(request: NextRequest): string | null {
  const raw =
    request.nextUrl.searchParams.get("lang") ??
    request.nextUrl.searchParams.get("locale");
  const matched = matchCustomerActiveLocale(raw);
  return matched && isPublicFooterEnabledLocale(matched) ? matched : null;
}

export function persistExplicitPublicLocale(
  response: NextResponse,
  request: NextRequest,
): NextResponse {
  return persistExplicitLocaleCookie(response, request, readExplicitLocaleParam(request));
}

function persistExplicitLocaleCookie(
  response: NextResponse,
  request: NextRequest,
  locale: string | null,
): NextResponse {
  if (!locale) return response;
  const host = request.headers.get("host");
  response.cookies.set(LOCALE_COOKIE, locale, getLocaleCookieOptions(host));
  return response;
}

/** Forward pathname + explicit locale for server-side locale resolution. */
export function withPathnameRequestHeaders(request: NextRequest): Headers {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pathname", request.nextUrl.pathname);
  requestHeaders.set("x-search", request.nextUrl.search);
  const explicit = readExplicitLocaleParam(request);
  if (explicit) {
    requestHeaders.set(EXPLICIT_LOCALE_HEADER, explicit);
  }
  return requestHeaders;
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const host = request.headers.get("host");
  const explicitLocale = readExplicitLocaleParam(request);

  if (shouldCanonicalizeToCustomerPortal(host, pathname)) {
    const canonicalUrl = buildCustomerPortalUrl(
      request,
      pathname,
      request.nextUrl.search
    );
    if (explicitLocale) {
      canonicalUrl.searchParams.set("lang", explicitLocale);
    }
    return persistExplicitLocaleCookie(
      NextResponse.redirect(canonicalUrl),
      request,
      explicitLocale,
    );
  }

  if (pathname === "/login" || pathname === "/register") {
    const canonicalLogin = resolveLoginPageCanonicalRedirect(
      request,
      host,
      request.nextUrl.searchParams.get("next")
    );
    if (canonicalLogin) {
      if (explicitLocale) {
        canonicalLogin.searchParams.set("lang", explicitLocale);
      }
      return persistExplicitLocaleCookie(
        NextResponse.redirect(canonicalLogin),
        request,
        explicitLocale,
      );
    }
  }

  let supabaseResponse = NextResponse.next({
    request: { headers: withPathnameRequestHeaders(request) },
  });
  if (explicitLocale) {
    supabaseResponse = persistExplicitLocaleCookie(
      supabaseResponse,
      request,
      explicitLocale,
    );
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return supabaseResponse;
  }

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value }: { name: string; value: string }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({
          request: { headers: withPathnameRequestHeaders(request) },
        });
        cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options?: Record<string, unknown> }) => {
          supabaseResponse.cookies.set(
            name,
            value,
            mergeAuthCookieOptions(options, host)
          );
        });
      },
    },
  });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  let user = isSessionAccessValid(session) ? (session?.user ?? null) : null;

  if (!user) {
    const {
      data: { user: resolvedUser },
    } = await supabase.auth.getUser();
    user = resolvedUser;
  }

  const finish = (response: NextResponse) => withSupabaseAuthCookies(supabaseResponse, response);

  if (!user && isProtectedPath(pathname)) {
    if (shouldCanonicalizeToCustomerPortal(host, pathname)) {
      return finish(NextResponse.redirect(resolveCustomerPortalLoginUrl(request, pathname)));
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    // Preserve query (e.g. cic=shopify&oauth=pending_bind) for Sales Partner post-install return.
    const nextCandidate = `${pathname}${request.nextUrl.search || ""}`;
    const safeNext = sanitizeNextPath(nextCandidate) ?? sanitizeNextPath(pathname);
    loginUrl.search = "";
    loginUrl.searchParams.set("next", safeNext ?? pathname);
    if (explicitLocale) {
      loginUrl.searchParams.set("lang", explicitLocale);
    }
    return finish(
      persistExplicitLocaleCookie(
        NextResponse.redirect(loginUrl),
        request,
        explicitLocale,
      ),
    );
  }

  if (user) {
    const access = await getPlatformAccessProfile(supabase);
    const decision = resolvePortalRouteDecision(pathname, host, access);

    if (decision.action === "redirect") {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = decision.pathname;
      redirectUrl.search = "";
      return finish(NextResponse.redirect(redirectUrl));
    }

    if (decision.action === "rewrite") {
      const rewriteUrl = request.nextUrl.clone();
      rewriteUrl.pathname = decision.pathname;
      return finish(NextResponse.rewrite(rewriteUrl));
    }

    if (pathname === "/login" || pathname === "/register") {
      const next = request.nextUrl.searchParams.get("next");
      const portal = request.nextUrl.searchParams.get("portal");
      const effectiveNext =
        next ?? (portal === "partner" && pathname === "/login" ? "/partners" : null);
      const redirectUrl = request.nextUrl.clone();
      const postLogin = resolveSellerApplyPostAuthDestination(
        resolvePostLoginPath(host, access.role, effectiveNext),
        host,
      );
      // Cookie session can exist while Auth getUser() fails. Platform layout uses
      // getUser — bouncing login→/platform then back to /login causes Safari
      // "too many redirections". Stay on login until getUser agrees.
      const wantsPrivilegedPortal =
        postLogin === "/platform" ||
        postLogin.startsWith("/platform/") ||
        postLogin === "/super" ||
        postLogin.startsWith("/super/");
      if (wantsPrivilegedPortal) {
        const {
          data: { user: verifiedUser },
        } = await supabase.auth.getUser();
        if (!verifiedUser) {
          return supabaseResponse;
        }
      }
      if (postLogin.startsWith("https://aipify.ai/") || postLogin.startsWith("https://www.aipify.ai/")) {
        return finish(NextResponse.redirect(postLogin));
      }
      // Preserve query from sanitized next (Sales Partner CIC oauth return).
      try {
        const parsed = new URL(postLogin, "https://app.aipify.ai");
        redirectUrl.pathname = parsed.pathname;
        redirectUrl.search = parsed.search;
        redirectUrl.hash = parsed.hash;
      } catch {
        redirectUrl.pathname = postLogin;
        redirectUrl.search = "";
      }
      return finish(NextResponse.redirect(redirectUrl));
    }

    if (
      pathname.startsWith("/auth/update-password") ||
      pathname.startsWith("/auth/activate") ||
      pathname.startsWith("/auth/setup") ||
      pathname.startsWith("/activate") ||
      pathname.startsWith("/auth/reset-password") ||
      pathname.startsWith("/forgot-password")
    ) {
      return supabaseResponse;
    }
  }

  if (isSuperAdminHost(host) && (pathname === "/" || pathname === "")) {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = "/super";
    return finish(NextResponse.rewrite(rewriteUrl));
  }

  return supabaseResponse;
}
