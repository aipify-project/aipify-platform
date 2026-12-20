import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { KOMPIS_BEDRIFT_MODULE_KEY } from "@/lib/core/access-control-plane/tenant-module-lookup";
import type { PlatformKompisWorkspace } from "./scope";

/**
 * Server-resolved Bedrift entitlement for Kompis ask.
 * APP login alone is never enough. Unknown / error stays closed.
 */
export async function resolveKompisBedriftEntitlement(input: {
  supabase: SupabaseClient;
  workspace: PlatformKompisWorkspace;
  organizationId: string | null;
}): Promise<boolean> {
  if (input.workspace !== "app" || !input.organizationId) return false;
  const { data, error } = await input.supabase.rpc("is_tenant_module_enabled", {
    p_tenant_id: input.organizationId,
    p_module_key: KOMPIS_BEDRIFT_MODULE_KEY,
  });
  if (error || data !== true) return false;
  return true;
}
