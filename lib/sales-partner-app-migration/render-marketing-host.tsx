import { CertifiedSalesPartnerMarketingCenter } from "@/components/partners-portal/CertifiedSalesPartnerMarketingCenter";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspMarketingLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildToolsExperience } from "@/lib/partners-portal/sales-experience-content";

/** Shared tools/materials host — distinct APP routes without relying on nav query alone. */
export async function renderSalesPartnerMarketingHost(initialSection: "center" | "library") {
  return renderAppSellerSection({
    titleKey: initialSection === "library" ? "materialsTitle" : "toolsTitle",
    subtitleKey: initialSection === "library" ? "materialsIntro" : "toolsIntro",
    children: ({ locale, t, tApp }) => {
      const labels = buildCspMarketingLabels(t);
      labels.assetsEmptyTitle = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.toolsAssetsEmptyTitle",
      );
      labels.assetsEmptyBody = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.toolsAssetsEmptyBody",
      );
      labels.marketingLocaleNote = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.toolsLocaleNote",
      );
      labels.materialsIntro = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.materialsIntro",
      );
      labels.materialsTitle = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.toolsMaterialsTitle",
      );
      labels.certRequired = tApp(
        "customerApp.salesPartnerCommercial.approvedSeller.toolsCertRequired",
      );
      labels.askKompis = tApp("customerApp.portalStructure.knowledge.askCompanion");
      const experience = buildToolsExperience(t);
      experience.steps = experience.steps.map((step) =>
        step.id === "follow" && step.action
          ? {
              ...step,
              action: {
                ...step.action,
                label: tApp(
                  "customerApp.salesPartnerCommercial.approvedSeller.toolsFollowPotentialCustomers",
                ),
              },
            }
          : step,
      );
      return (
        <CertifiedSalesPartnerMarketingCenter
          labels={labels}
          locale={locale}
          experience={experience}
          initialSection={initialSection}
          hideHeader
        />
      );
    },
  });
}
