"use client";

import { SalesPartnerFuturePurchaseCommissionSection } from "@/components/app/sales-partner-commercial/SalesPartnerFuturePurchaseCommissionSection";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

export function PlatformFuturePurchaseCommissionPanel({
  labels,
}: {
  labels: SalesPartnerCommercialLabels;
}) {
  return (
    <SalesPartnerFuturePurchaseCommissionSection
      labels={labels}
      endpoint="/api/platform/sellers/future-purchase-commission"
      productsHref="/platform/sellers/commission-rates"
    />
  );
}
