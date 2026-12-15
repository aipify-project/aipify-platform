/**
 * Product-specific entitlement gates for Intelligent Page Studio.
 * Never advertise inactive capabilities as operational.
 */

export type PageStudioCapabilityId =
  | "page_studio"
  | "booking_embed"
  | "rental_booking"
  | "commerce_products"
  | "commerce_checkout"
  | "connect_integrations"
  | "white_label_recruitment"
  | "kompis_web_widget";

export type PageStudioEntitlementSnapshot = {
  entitled: boolean;
  activeProductKeys: readonly string[];
  capabilities: ReadonlySet<PageStudioCapabilityId>;
  unavailable: readonly PageStudioCapabilityId[];
};

const CAPABILITY_PRODUCTS: Record<PageStudioCapabilityId, readonly string[]> = {
  page_studio: ["kompis_web", "website_kompis"],
  booking_embed: [
    "aipify_booking",
    "appointment_booking",
    "booking",
    "kompis_web",
    "website_kompis",
  ],
  rental_booking: ["aipify_rental", "rental", "appointment_booking", "booking"],
  commerce_products: ["commerce", "app_commerce", "kompis_web"],
  commerce_checkout: ["commerce", "app_commerce"],
  connect_integrations: ["aipify_connect", "connect"],
  white_label_recruitment: ["sales_partner_commercial", "growth_partner"],
  kompis_web_widget: ["kompis_web", "website_kompis"],
};

export function resolvePageStudioEntitlements(
  activeProductKeys: Iterable<string> | null | undefined,
): PageStudioEntitlementSnapshot {
  const keys = new Set(
    [...(activeProductKeys ?? [])].map((k) => k.trim()).filter(Boolean),
  );
  const capabilities = new Set<PageStudioCapabilityId>();
  const unavailable: PageStudioCapabilityId[] = [];

  for (const [capability, products] of Object.entries(CAPABILITY_PRODUCTS) as Array<
    [PageStudioCapabilityId, readonly string[]]
  >) {
    const ok = products.some((p) => keys.has(p));
    if (ok) capabilities.add(capability);
    else unavailable.push(capability);
  }

  const entitled = capabilities.has("page_studio");
  return {
    entitled,
    activeProductKeys: [...keys],
    capabilities,
    unavailable,
  };
}

export function isPageStudioCapabilityActive(
  snapshot: PageStudioEntitlementSnapshot,
  capability: PageStudioCapabilityId,
): boolean {
  return snapshot.entitled && snapshot.capabilities.has(capability);
}
