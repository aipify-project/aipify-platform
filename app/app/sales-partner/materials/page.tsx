import { redirect } from "next/navigation";
import { SalesPartnerMaterialsLibraryPanel } from "@/components/app/sales-partner-commercial/SalesPartnerMaterialsLibraryPanel";
import { SellerMarketingMaterialsCenter } from "@/components/sales-partner/marketing-materials/SellerMarketingMaterialsCenter";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { buildMarketingMaterialsLabels } from "@/lib/marketing-materials/labels";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { getLocale } from "@/lib/i18n/get-locale";

/** Sales materials library — distinct APP route (not ?section=library bounce). */
export default async function SalesPartnerMaterialsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/materials");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    return null;
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/marketing?tab=materials");
  }
  if (isMerchantSellerAccess(access)) {
    const labels = await getSalesPartnerCommercialLabels(await getLocale());
    return (
      <SalesPartnerMaterialsLibraryPanel
        labels={{
          title: labels.marketingMaterialsTitle,
          body: labels.marketingMaterialsBody,
          empty: labels.marketingMaterialsEmpty,
          isolated: labels.marketingMaterialsIsolated,
          uploadCta: labels.marketingMaterialsUploadCta,
          uploadBlocked: labels.marketingMaterialsUploadBlocked,
          preview: labels.marketingMaterialsPreview,
          download: labels.marketingMaterialsDownload,
          publish: labels.marketingMaterialsPublish,
          withdraw: labels.marketingMaterialsWithdraw,
          statusDraft: labels.marketingMaterialsStatusDraft,
          statusPublished: labels.marketingMaterialsStatusPublished,
          statusArchived: labels.marketingMaterialsStatusArchived,
          categoryLabel: labels.marketingMaterialsCategoryLabel,
          storagePending: labels.marketingMaterialsStoragePending,
          retry: labels.retry,
          categories: {
            product_image: labels.marketingMaterialsCategoryProductImage,
            campaign_image: labels.marketingMaterialsCategoryCampaignImage,
            sales_material: labels.marketingMaterialsCategorySalesMaterial,
            document_pdf: labels.marketingMaterialsCategoryDocumentPdf,
            presentation: labels.marketingMaterialsCategoryPresentation,
            other_allowed: labels.marketingMaterialsCategoryOther,
          },
        }}
      />
    );
  }

  const locale = await getLocale();
  const dictionary = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dictionary);
  return (
    <div className={AppLayoutClasses.page}>
      <SellerMarketingMaterialsCenter
        labels={buildMarketingMaterialsLabels(t)}
        locale={locale}
        materialsEndpoint="/api/app/sales-partner/materials"
      />
    </div>
  );
}
