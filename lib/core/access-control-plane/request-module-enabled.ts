import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/**
 * Request-scoped module entitlement lookup.
 * Menu capability and access-plane previously each called is_tenant_module_enabled twice.
 */
export const getRequestTenantModuleEnabled = cache(
  async (tenantId: string, moduleKey: string) => {
    const supabase = await createClient();
    return supabase.rpc("is_tenant_module_enabled", {
      p_tenant_id: tenantId,
      p_module_key: moduleKey,
    });
  },
);
