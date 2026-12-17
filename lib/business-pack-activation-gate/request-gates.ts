import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { getOrganizationBusinessPackActivationGates } from "./index";

/**
 * Request-scoped single-flight for business-pack activation gates.
 * Layout shell and menu capability bundle previously each called the RPC.
 */
export const getRequestOrganizationBusinessPackActivationGates = cache(async () => {
  const supabase = await createClient();
  return getOrganizationBusinessPackActivationGates(supabase);
});
