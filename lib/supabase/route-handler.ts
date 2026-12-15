import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { mergeAuthCookieOptions } from "@/lib/supabase/auth-cookies";
import { SERVER_SUPABASE_AUTH_OPTIONS } from "@/lib/supabase/session-auth";

type RouteHandlerSupabase = {
  supabase: SupabaseClient;
  /** Apply auth cookies set during Supabase calls onto the final response. */
  applyCookies: (response: NextResponse) => NextResponse;
};

/**
 * Route Handler Supabase client — persists auth cookies on the HTTP response.
 * Cookie batches from signOut + signIn/verifyOtp must accumulate on one carrier;
 * replacing the carrier drops Max-Age=0 clears and corrupts chunked session cookies.
 */
export async function createRouteHandlerSupabaseClient(): Promise<RouteHandlerSupabase> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const host = headerStore.get("host");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Missing Supabase environment variables.");
  }

  const cookieCarrier = NextResponse.next();

  const supabase = createServerClient(url, anonKey, {
    auth: SERVER_SUPABASE_AUTH_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          const merged = mergeAuthCookieOptions(options, host);
          cookieStore.set(name, value, merged);
          cookieCarrier.cookies.set(name, value, merged);
        });
      },
    },
  });

  return {
    supabase,
    applyCookies(response) {
      cookieCarrier.cookies.getAll().forEach((cookie) => {
        response.cookies.set(cookie);
      });
      return response;
    },
  };
}
