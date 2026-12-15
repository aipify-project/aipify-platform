import { NextResponse } from "next/server";
import {
  assertPasswordlessRequestAllowed,
  classifyPasswordlessRequestFailure,
  isTrustedPasswordlessMutation,
  maskEmailForDisplay,
  parsePasswordlessRequestPayload,
  readClientIp,
  recordPasswordlessRequest,
  PASSWORDLESS_OTP_EXPIRY_GUIDANCE_MINUTES,
  PASSWORDLESS_PROVIDER_SEND_RETRY_SECONDS,
  PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
} from "@/lib/auth/passwordless";
import { createRouteHandlerSupabaseClient } from "@/lib/supabase/route-handler";
import { isFetchNetworkError } from "@/lib/pwa/manifest-audit";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Request email OTP via Supabase Auth (shouldCreateUser=false).
 * Anti-enumeration: unknown accounts return generic accepted.
 * Does not mint a session. Does not log OTP or full email.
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

    const payload = parsePasswordlessRequestPayload(body);
    if (!payload) {
      return NextResponse.json(
        { error: "required_fields" },
        { status: 400, headers: NO_STORE },
      );
    }

    const ip = readClientIp(request);
    const limit = assertPasswordlessRequestAllowed({ email: payload.email, ip });
    if (!limit.ok) {
      const error = limit.reason === "cooldown" ? "cooldown" : "rate_limited";
      return NextResponse.json(
        {
          error,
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

    const { supabase } = await createRouteHandlerSupabaseClient();

    const { error } = await supabase.auth.signInWithOtp({
      email: payload.email,
      options: {
        shouldCreateUser: false,
      },
    });

    // Always pace subsequent sends (app cooldown + provider smtp_max_frequency).
    recordPasswordlessRequest({ email: payload.email, ip });

    if (error) {
      const classified = classifyPasswordlessRequestFailure(error.message);
      if (classified === "unknown_account_soft") {
        return NextResponse.json(
          {
            ok: true,
            accepted: true,
            maskedEmail: maskEmailForDisplay(payload.email),
            expiresInMinutes: PASSWORDLESS_OTP_EXPIRY_GUIDANCE_MINUTES,
            resendCooldownSeconds: PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
          },
          { headers: NO_STORE },
        );
      }

      if (classified === "rate_limited") {
        return NextResponse.json(
          {
            error: "rate_limited",
            retryAfterSeconds: PASSWORDLESS_PROVIDER_SEND_RETRY_SECONDS,
          },
          {
            status: 429,
            headers: {
              ...NO_STORE,
              "Retry-After": String(PASSWORDLESS_PROVIDER_SEND_RETRY_SECONDS),
            },
          },
        );
      }

      const status =
        classified === "network"
          ? 503
          : classified === "delivery_failed"
            ? 502
            : 500;

      return NextResponse.json(
        { error: classified === "auth_failed" ? "delivery_failed" : classified },
        { status, headers: NO_STORE },
      );
    }

    return NextResponse.json(
      {
        ok: true,
        accepted: true,
        maskedEmail: maskEmailForDisplay(payload.email),
        expiresInMinutes: PASSWORDLESS_OTP_EXPIRY_GUIDANCE_MINUTES,
        resendCooldownSeconds: PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
      },
      { headers: NO_STORE },
    );
  } catch (caught) {
    const message = caught instanceof Error ? caught.message : "auth_failed";
    const failure = isFetchNetworkError(message) ? "network" : "delivery_failed";
    return NextResponse.json(
      { error: failure },
      { status: failure === "network" ? 503 : 500, headers: NO_STORE },
    );
  }
}
