import "server-only";

import { cache } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

/**
 * Request-scoped authenticated user (cookie session, no Auth API refresh).
 * Layout / capability / access-plane loaders share one read per request.
 */
export const getRequestAuthenticatedUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  return getAuthenticatedUserFromSession(supabase);
});
