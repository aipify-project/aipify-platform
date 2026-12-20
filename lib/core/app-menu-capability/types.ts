/**
 * Core-owned Customer APP menu capability contract.
 * No customer labels or icons — presentation belongs to APP.
 */

export type AppCapabilityState =
  | "active"
  | "included"
  | "pending"
  | "available"
  | "revoked"
  | "disabled"
  | "foundation";

export type AppMenuCapability = {
  capabilityId: string;
  state: AppCapabilityState;
  visibleInNavigation: boolean;
  usable: boolean;
  /** Internal diagnostics only — never render in customer UI. */
  reasonCode?: string;
};

export type AppMenuCapabilityBundle = {
  organizationId: string;
  userId: string;
  role: string;
  version: string;
  capabilities: AppMenuCapability[];
  generatedAt: string;
  merchantSellerAuthorized?: boolean;
  /** Paid tenant commercial Sales Partner program — independent of CSP identity. */
  salesPartnerCommercialAuthorized?: boolean;
  /** Personal Aipify/company seller panel — independent of paid merchant module. */
  growthPartnersAuthorized?: boolean;
};

export type AppMenuCapabilityLoadContext = {
  organizationId: string | null;
  userId: string | null;
  role: string | null;
  featureEnabled: Map<string, boolean>;
  permissionGranted: Map<string, boolean>;
  activePackKeys: Set<string>;
  pendingPackKeys: Set<string>;
  revokedPackKeys: Set<string>;
  activeModuleKeys: Set<string>;
  /** Server-verified CSP partner identity OR commercial license/module — never client-supplied. */
  salesPartnerAuthorized?: boolean;
  /** Growth Partners (Aipify CSP) — independent of tenant commercial Sales Partner. */
  growthPartnersAuthorized?: boolean;
  /** Paid tenant commercial Sales Partner program — independent of CSP identity. */
  salesPartnerCommercialAuthorized?: boolean;
  /** Active merchant seller membership — independent of CSP identity and paid owner license. */
  merchantSellerAuthorized?: boolean;
};
