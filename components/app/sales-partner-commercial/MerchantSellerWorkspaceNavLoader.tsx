import { MerchantSellerWorkspaceNav } from "@/components/app/sales-partner-commercial/MerchantSellerWorkspaceNav";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { isMerchantSellerAccess } from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export async function MerchantSellerWorkspaceNavLoader() {
  const access = await resolveCommercialPanelAccess({
    prefer: "auto",
    includeMembershipSummary: false,
  });
  if (!isMerchantSellerAccess(access)) return null;

  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, [
    "portalStructure",
    "growthPartners",
  ]);
  const t = createTranslator(dict);
  const nav = "customerApp.portalStructure.nav";

  return (
    <MerchantSellerWorkspaceNav
      ariaLabel={t("customerApp.portalStructure.navGroups.growthPartners")}
      items={[
        {
          href: "/app/sales-partner/products",
          label: t(`${nav}.growthPartnersProducts`),
          icon: "products",
        },
        {
          href: "/app/sales-partner/links",
          label: t("customerApp.salesPartnerCommercial.approvedSeller.navCampaigns"),
          icon: "links",
        },
        {
          href: "/app/sales-partner/commissions",
          label: t(`${nav}.growthPartnersCommissions`),
          icon: "commissions",
        },
        {
          href: "/app/sales-partner/materials",
          label: t(`${nav}.growthPartnersMaterials`),
          icon: "materials",
        },
        {
          href: "/app/academy",
          label: t(`${nav}.growthPartnersAcademy`),
          icon: "academy",
        },
        {
          href: "/app/sales-partner/messages",
          label: t(`${nav}.growthPartnersMessages`),
          icon: "messages",
        },
        {
          href: "/app/sales-partner/commission-terms",
          label: t("customerApp.salesPartnerCommercial.sellerCommissionTerms.title"),
          icon: "terms",
        },
        {
          href: "/app/profile?tab=payout",
          label: t("customerApp.portalStructure.nav.accountProfile"),
          icon: "profile",
        },
      ]}
    />
  );
}
