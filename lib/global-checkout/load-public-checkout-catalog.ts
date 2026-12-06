/**
 * Guest/public checkout catalog loader.
 * Prefer service-role public catalog RPC (no tenant invent).
 * Never invent prices. Empty catalog → honest blockers.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { buildAppCommerceCatalog } from "@/lib/app-commerce/published-catalog";
import type { AppCommerceCatalog } from "@/lib/app-commerce/types";
import { createServiceRoleClient } from "@/lib/supabase/service-role";

export async function loadPublicCheckoutCatalog(input?: {
  env?: Record<string, string | undefined>;
  /** Injected client for tests. */
  serviceClient?: SupabaseClient;
}): Promise<AppCommerceCatalog> {
  const env = input?.env ?? process.env;
  let coreCatalog: unknown = null;

  try {
    const supabase = input?.serviceClient ?? createServiceRoleClient();
    const { data, error } = await supabase.rpc("get_public_checkout_published_catalog");
    if (!error && data) {
      coreCatalog = data;
    }
  } catch {
    coreCatalog = null;
  }

  return buildAppCommerceCatalog({
    billing: null,
    coreCatalog,
    env,
  });
}
