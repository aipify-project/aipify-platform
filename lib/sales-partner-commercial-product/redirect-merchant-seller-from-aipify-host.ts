import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";

/**
 * Company sellers must stay on the merchant seller panel.
 * Aipify seller hosts are reserved for Aipify program identities.
 */
export async function redirectMerchantSellerFromAipifyHost(nextPath: string) {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect(`/login?next=${nextPath}`);
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }
}
