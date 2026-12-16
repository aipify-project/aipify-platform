/**
 * Platform Customer 360 — Sales / Commissions surface (reuse existing Platform reads).
 * Does not invent commission rows; links authorized Platform seller/settlement sources.
 */

export const CUSTOMER_360_SALES_COMMISSIONS_CONTRACT_ID =
  "aipify.platform.customer_360.sales_commissions.v4" as const;

export type Customer360SalesCommissionsView = {
  customerId: string;
  /** Existing Platform sellers hub — filter/context by customer when UI supports. */
  sellersHubHref: "/platform/sellers";
  commissionsHref: "/platform/billing/commissions";
  settlementsHref: "/platform/sellers?section=settlements";
  crossTenantForbidden: true;
  note: string;
};

export function buildCustomer360SalesCommissionsView(
  customerId: string,
): Customer360SalesCommissionsView {
  const id = customerId.trim();
  return {
    customerId: id,
    sellersHubHref: "/platform/sellers",
    commissionsHref: "/platform/billing/commissions",
    settlementsHref: "/platform/sellers?section=settlements",
    crossTenantForbidden: true,
    note:
      "Reuse CertifiedSellersLivePanel / billing commissions reads only for this customer’s authorized seller relationships — never cross-tenant.",
  };
}
