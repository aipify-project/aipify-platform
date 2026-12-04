import {
  defaultAudiencesForWorkspace,
  type PlatformKompisAudience,
} from "./audiences";

export type PlatformKompisWorkspace =
  | "platform"
  | "app"
  | "growth_partner"
  | "merchant_sales_partner"
  | "public"
  | "support";

export type PlatformKompisScope = {
  workspace: PlatformKompisWorkspace;
  audiences: PlatformKompisAudience[];
  /** Server-resolved tenant/org when applicable — never trust client alone. */
  organizationId: string | null;
  /** Growth Partner program or merchant seller scope when applicable. */
  programScopeId: string | null;
  locale: string;
  allowBedriftInternalKnowledge: boolean;
  allowPrivateCustomerMemory: boolean;
  allowCrossTenantAggregates: boolean;
};

export function buildPlatformKompisScope(input: {
  workspace: PlatformKompisWorkspace;
  organizationId?: string | null;
  programScopeId?: string | null;
  locale: string;
  /** Explicit Bedrift entitlement — never inferred from APP login alone. */
  hasKompisBedriftEntitlement?: boolean;
  /** Platform support may see aggregates, never PAME memory content. */
  isPlatformOperator?: boolean;
}): PlatformKompisScope {
  const audiences = defaultAudiencesForWorkspace(input.workspace);
  const isOperator = input.isPlatformOperator === true;

  return {
    workspace: input.workspace,
    audiences,
    organizationId: input.organizationId ?? null,
    programScopeId: input.programScopeId ?? null,
    locale: input.locale,
    allowBedriftInternalKnowledge: input.hasKompisBedriftEntitlement === true,
    allowPrivateCustomerMemory: false,
    allowCrossTenantAggregates: isOperator && input.workspace === "platform",
  };
}

export function assertScopeIsolatesTenant(
  scope: PlatformKompisScope,
  requestedOrganizationId: string | null | undefined,
): boolean {
  if (!requestedOrganizationId) return true;
  if (scope.allowCrossTenantAggregates) return true;
  if (!scope.organizationId) return false;
  return scope.organizationId === requestedOrganizationId;
}
