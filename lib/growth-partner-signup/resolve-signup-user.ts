import type { SupabaseClient, User } from "@supabase/supabase-js";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

/** Bound Auth network lookups so a hung getUser cannot stall public signup. */
export const GP_SIGNUP_AUTH_LOOKUP_TIMEOUT_MS = 8_000;

/**
 * Prefer the cookie session (no refresh). Fall back to a timed Auth lookup
 * only when the access token is missing or expired after proxy refresh.
 */
export async function resolveGrowthPartnerSignupUser(
  supabase: SupabaseClient,
): Promise<User | null> {
  const fromSession = await getAuthenticatedUserFromSession(supabase);
  if (fromSession) return fromSession;

  try {
    const lookup = supabase.auth.getUser().then(({ data }) => data.user ?? null);
    const timeout = new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), GP_SIGNUP_AUTH_LOOKUP_TIMEOUT_MS);
    });
    return await Promise.race([lookup, timeout]);
  } catch {
    return null;
  }
}
