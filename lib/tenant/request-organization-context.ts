import "server-only";

import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  parseAppOrganizationContext,
  type AppOrganizationContext,
} from "@/lib/tenant/resolve-app-organization-context";

/**
 * Request-scoped single-flight for APP organization context.
 * Layout, capability bundle, and page loaders must share one RPC per request.
 */
export const getRequestAppOrganizationContext = cache(
  async (): Promise<{
    context: AppOrganizationContext;
    errorMessage: string | null;
  }> => {
    try {
      const supabase = await createClient();
      const { data, error } = await supabase.rpc("get_app_organization_context");
      if (error) {
        return {
          context: parseAppOrganizationContext({
            authenticated: true,
            state: "database_execution_error",
          }),
          errorMessage: error.message,
        };
      }
      return {
        context: parseAppOrganizationContext(data),
        errorMessage: null,
      };
    } catch (error) {
      return {
        context: parseAppOrganizationContext({
          authenticated: true,
          state: "database_execution_error",
        }),
        errorMessage: error instanceof Error ? error.message : "organization_context_failed",
      };
    }
  },
);
