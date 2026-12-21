import { CertifiedSalesPartnerMarketingCenter } from "@/components/partners-portal/CertifiedSalesPartnerMarketingCenter";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspMarketingLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildToolsExperience } from "@/lib/partners-portal/sales-experience-content";

/** Shared tools/materials host — distinct APP routes without relying on nav query alone. */
export async function renderSalesPartnerMarketingHost(initialSection: "center" | "library") {
  return renderAppSellerSection({
    titleKey: initialSection === "library" ? "materialsTitle" : "toolsTitle",
    subtitleKey: initialSection === "library" ? "materialsIntro" : "toolsIntro",
    children: ({ locale, t }) => (
      <CertifiedSalesPartnerMarketingCenter
        labels={buildCspMarketingLabels(t)}
        locale={locale}
        experience={buildToolsExperience(t)}
        initialSection={initialSection}
        hideHeader
      />
    ),
  });
}
