"use client";

/**
 * Compatibility export — single admin surface is SalesPartnerCommissionTermsPanel
 * wired to /api/app/sales-partner/commission-terms (Agent 1 Core contracts).
 * Do not reintroduce a parallel editor or duplicate API path for drafts/publish.
 */

import { SalesPartnerCommissionTermsPanel } from "./SalesPartnerCommissionTermsPanel";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = { labels: SalesPartnerCommercialLabels; locale?: string };

export function SalesPartnerSellerCommissionTermsAdminPanel(props: Props) {
  return <SalesPartnerCommissionTermsPanel {...props} />;
}
