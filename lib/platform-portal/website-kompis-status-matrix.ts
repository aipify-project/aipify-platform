/**
 * Source-to-field matrix for Website Kompis status surfaces (Platform Customer 360).
 * Prevents copying an unverified green delivery status into entitlement/activation cards.
 */

export type WebsiteKompisStatusField =
  | "license_entitlement"
  | "install_configuration"
  | "domain_verification"
  | "published_runtime"
  | "last_successful_health_check"
  | "online_availability"
  | "historical_verification"
  | "delivery_panel_status"
  | "activation_card_status";

export type WebsiteKompisStatusSource = {
  field: WebsiteKompisStatusField;
  coreSource: string;
  rpcOrProjection: string;
  panel: "products_activation" | "technical_delivery" | "technical_runtime" | "overview_summary";
  mayShowActiveWithoutLiveProof: false;
  notes: string;
};

export const WEBSITE_KOMPIS_STATUS_MATRIX: readonly WebsiteKompisStatusSource[] = [
  {
    field: "license_entitlement",
    coreSource: "tenant_modules / aipify_billing_license_links",
    rpcOrProjection: "get_platform_portal_customer_website_kompis_status",
    panel: "products_activation",
    mayShowActiveWithoutLiveProof: false,
    notes: "Entitlement ≠ online. Do not inherit delivery green.",
  },
  {
    field: "install_configuration",
    coreSource: "installations / install config",
    rpcOrProjection: "get_platform_portal_customer_website_kompis_status.installation",
    panel: "products_activation",
    mayShowActiveWithoutLiveProof: false,
    notes: "installId present is configuration, not runtime health.",
  },
  {
    field: "domain_verification",
    coreSource: "organization_domains / customer_domains",
    rpcOrProjection: "website_kompis status.domain",
    panel: "products_activation",
    mayShowActiveWithoutLiveProof: false,
    notes: "Verified domain is prerequisite, not public widget proof.",
  },
  {
    field: "published_runtime",
    coreSource: "customer_websites / versions",
    rpcOrProjection: "CustomerWebsiteRuntimeDeliveryPanel",
    panel: "technical_runtime",
    mayShowActiveWithoutLiveProof: false,
    notes: "Requires ack + HTTP proof for full active.",
  },
  {
    field: "delivery_panel_status",
    coreSource: "APP Kompis delivery projection",
    rpcOrProjection: "PlatformPortalAppKompisDeliveryPanel",
    panel: "technical_delivery",
    mayShowActiveWithoutLiveProof: false,
    notes: "Technical tab only — never mirrored as activation green on Products.",
  },
  {
    field: "activation_card_status",
    coreSource: "activation_status from website_kompis status RPC",
    rpcOrProjection: "websiteKompis.activationStatus",
    panel: "products_activation",
    mayShowActiveWithoutLiveProof: false,
    notes: "not_ready / ready_for_activation / active from entitlement+domain+key gates.",
  },
] as const;

export function websiteKompisPanelsMustNotShareUncheckedGreen(): boolean {
  return WEBSITE_KOMPIS_STATUS_MATRIX.every((row) => row.mayShowActiveWithoutLiveProof === false);
}
