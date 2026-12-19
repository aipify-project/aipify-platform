import { redirect } from "next/navigation";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { SalesPartnerSellerMerchantLinksPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSellerMerchantLinksPanel";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { loadSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { loadSellerMerchantCatalogForPanel } from "@/lib/sales-partner-commercial-product/seller-merchant-catalog-load";
import { getLocale } from "@/lib/i18n/get-locale";
import { createClient } from "@/lib/supabase/server";

/** Personal attribution links — CSP thin-host; commercial uses marketing hub. */
export default async function SalesPartnerLinksPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/links");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/marketing?tab=links");
  }
  if (isMerchantSellerAccess(access)) {
    const locale = await getLocale();
    const labels = await getSalesPartnerCommercialLabels(locale);
    const supabase = await createClient();
    const companies = await loadSellerAuthorizedCompaniesForPanel({ supabase });
    const catalog = await loadSellerMerchantCatalogForPanel({ supabase, companies });
    const rows: Array<{
      id: string;
      title: string;
      path: string | null;
      unavailable: string | null;
    }> = [];

    for (const company of companies) {
      const token = company.referralToken?.trim() || null;
      rows.push({
        id: `general:${company.companyId}`,
        title: company.displayName,
        path: token ? `/r/${encodeURIComponent(token)}` : null,
        unavailable: token ? null : labels.sellerProductsLinkUnavailable,
      });
    }

    const seenFamilies = new Set<string>();
    for (const product of catalog.products) {
      const productKey = product.id.includes("::") ? product.id.split("::")[0] ?? product.id : product.id;
      if (seenFamilies.has(productKey)) continue;
      seenFamilies.add(productKey);
      const token = product.referralToken?.trim() || null;
      const certified = catalog.promoteAllowedByProductKey[productKey] === true;
      const path =
        token && certified
          ? `/r/${encodeURIComponent(token)}/p/${encodeURIComponent(productKey)}`
          : null;
      rows.push({
        id: productKey,
        title: product.draft.productName,
        path,
        unavailable: path
          ? null
          : certified
            ? labels.sellerProductsLinkUnavailable
            : labels.sellerProductsApprovedNotCertified,
      });
    }

    return (
      <SalesPartnerSellerMerchantLinksPanel
        title={labels.marketingLinksTitle}
        body={labels.sellerProductsSubtitle}
        empty={labels.sellerProductsEmpty}
        copyLabel={labels.sellerProductsCopy}
        copiedLabel={labels.sellerProductsCopied}
        openLabel={labels.sellerProductsOpenLink}
        generalLabel={labels.sellerProductsGeneralLink}
        rows={rows}
      />
    );
  }

  const PartnersLinks = (await import("@/app/partners/referrals/links/page")).default;
  return <PartnersLinks />;
}
