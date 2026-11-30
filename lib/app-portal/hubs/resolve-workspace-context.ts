import { createClient } from "@/lib/supabase/server";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import type { HubWorkspaceContext } from "@/lib/app-portal/hubs/hub-context-line";

export type { HubWorkspaceContext } from "@/lib/app-portal/hubs/hub-context-line";
export {
  formatHubContextLine,
  localizeHubLicenseStatus,
} from "@/lib/app-portal/hubs/hub-context-line";

/** Read-only org context for hub chrome — never invents license truth. */
export async function resolveHubWorkspaceContext(): Promise<HubWorkspaceContext> {
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("get_app_organization_context");
    const context = parseAppOrganizationContext(data);
    if (context.state !== "ready") {
      return {
        organizationName: null,
        planLabel: null,
        licenseStatusLabel: null,
        userRole: null,
      };
    }
    return {
      organizationName: context.workspace_name ?? context.licensed_to ?? null,
      planLabel: context.plan_name ?? null,
      licenseStatusLabel: context.license_status ?? null,
      userRole: context.user_role ?? context.organization_role ?? null,
    };
  } catch {
    return {
      organizationName: null,
      planLabel: null,
      licenseStatusLabel: null,
      userRole: null,
    };
  }
}
