import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { getPostLoginPath } from "@/lib/auth/get-post-login-path";
import {
  assertPasswordlessVerifyAllowed,
  classifyPasswordlessVerifyFailure,
  isTrustedPasswordlessMutation,
  parsePasswordlessVerifyPayload,
  readClientIp,
  recordPasswordlessVerifyAttempt,
} from "@/lib/auth/passwordless";
import { sanitizeNextPath } from "@/lib/auth/safe-next-path";
import { createRouteHandlerSupabaseClient } from "@/lib/supabase/route-handler";
import { isFetchNetworkError } from "@/lib/pwa/manifest-audit";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Verify email OTP via Supabase Auth and establish session cookies.
 * MFA is enforced by the client/gate after this — OTP does not replace TOTP.
 */
export async function POST(request: Request) {
  try {
    if (!isTrustedPasswordlessMutation(request)) {
      return NextResponse.json(
        { error: "auth_failed" },
        { status: 403, headers: NO_STORE },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "required_fields" },
        { status: 400, headers: NO_STORE },
      );
    }

    const payload = parsePasswordlessVerifyPayload(body);
    if (!payload) {
      return NextResponse.json(
        { error: "required_fields" },
        { status: 400, headers: NO_STORE },
      );
    }

    const limit = assertPasswordlessVerifyAllowed({ email: payload.email });
    if (!limit.ok) {
      return NextResponse.json(
        {
          error: "rate_limited",
          retryAfterSeconds: limit.retryAfterSeconds,
        },
        {
          status: 429,
          headers: {
            ...NO_STORE,
            "Retry-After": String(limit.retryAfterSeconds),
          },
        },
      );
    }

    const { supabase, applyCookies } = await createRouteHandlerSupabaseClient();
    // Clear any stale session before establishing OTP session.
    await supabase.auth.signOut();

    recordPasswordlessVerifyAttempt({ email: payload.email });

    const { data, error } = await supabase.auth.verifyOtp({
      email: payload.email,
      token: payload.token,
      type: "email",
    });

    if (error) {
      const failure = classifyPasswordlessVerifyFailure(error.message);
      const status =
        failure === "invalid_code" ||
        failure === "expired_code" ||
        failure === "email_not_confirmed" ||
        failure === "session_expired"
          ? 401
          : failure === "rate_limited"
            ? 429
            : failure === "network"
              ? 503
              : 500;
      return NextResponse.json(
        { error: failure },
        { status, headers: NO_STORE },
      );
    }

    if (!data.session) {
      return NextResponse.json(
        { error: "auth_failed" },
        { status: 500, headers: NO_STORE },
      );
    }

    const nextPath = sanitizeNextPath(payload.next);
    const headerStore = await headers();
    const host = headerStore.get("host");
    const destination = await getPostLoginPath(supabase, nextPath, host, {
      portalIntent: payload.portal,
    });

    // IP read for future audit hooks — not logged with email.
    void readClientIp(request);

    return applyCookies(
      NextResponse.json(
        {
          ok: true,
          destination,
        },
        { headers: NO_STORE },
      ),
    );
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "auth_failed";
    const failure = isFetchNetworkError(message) ? "network" : "auth_failed";
    return NextResponse.json(
      { error: failure },
      { status: failure === "network" ? 503 : 500, headers: NO_STORE },
    );
  }
}
