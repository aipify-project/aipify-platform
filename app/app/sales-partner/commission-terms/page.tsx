import { Suspense } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { SellerCommissionTermsViewerPanel } from "@/components/app/sales-partner-commercial/SellerCommissionTermsViewerPanel";
import { getLocale } from "@/lib/i18n/get-locale";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { AppLayoutClasses } from "@/lib/design/app-layout";

/**
 * Seller commission terms reader — company-owned published / accepted versions.
 * Feature owner: CUSTOMER APP (Agent 7).
 */
export default async function SalesPartnerCommissionTermsPage() {
  const locale = await getLocale();
  const labels = await getSalesPartnerCommercialLabels(locale);

  return (
    <div className={AppLayoutClasses.page}>
      <Suspense
        fallback={
          <div className="flex min-h-[200px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
        <SellerCommissionTermsViewerPanel labels={labels} locale={locale} />
      </Suspense>
    </div>
  );
}
