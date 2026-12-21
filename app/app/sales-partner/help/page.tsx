import { CertifiedSalesPartnerHelpPanel } from "@/components/partners-portal/CertifiedSalesPartnerHelpPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { buildCspHelpLabels } from "@/lib/partners-portal/csp-section-labels";
import { loadAppPendingSellerHelpLocked } from "@/lib/sales-partner-commercial-product/load-app-pending-seller-help-gate";
import { hidePendingSellerHelpOperationalCtas } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

const APP_NS = "customerApp.salesPartnerCommercial.approvedSeller";

export default async function SalesPartnerHelpPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help");
  const pendingHelpLocked = await loadAppPendingSellerHelpLocked();
  return renderAppSellerSection({
    titleKey: "helpTitle",
    subtitleKey: "helpIntro",
    children: ({ t, tApp }) => {
      const labels = buildCspHelpLabels(t);
      const sectionCopy: Record<string, { title: string; body: string; cta: string }> = {
        gettingStarted: {
          title: tApp(`${APP_NS}.helpGettingStartedCardTitle`),
          body: tApp(`${APP_NS}.helpGettingStartedCardBody`),
          cta: tApp(`${APP_NS}.helpGettingStartedCta`),
        },
        academy: {
          title: tApp(`${APP_NS}.helpAcademyTitle`),
          body: tApp(`${APP_NS}.helpAcademyBody`),
          cta: tApp(`${APP_NS}.helpAcademyCta`),
        },
        salesLinks: {
          title: tApp(`${APP_NS}.helpSalesLinksTitle`),
          body: tApp(`${APP_NS}.helpSalesLinksBody`),
          cta: tApp(`${APP_NS}.helpSalesLinksCta`),
        },
        commission: {
          title: tApp(`${APP_NS}.helpCommissionTitle`),
          body: tApp(`${APP_NS}.helpCommissionIntro`),
          cta: tApp(`${APP_NS}.helpCommissionCta`),
        },
        payouts: {
          title: tApp(`${APP_NS}.helpPayoutsTitle`),
          body: tApp(`${APP_NS}.helpPayoutsBody`),
          cta: tApp(`${APP_NS}.helpPayoutsCta`),
        },
        materials: {
          title: tApp(`${APP_NS}.helpMaterialsTitle`),
          body: tApp(`${APP_NS}.helpMaterialsBody`),
          cta: tApp(`${APP_NS}.helpMaterialsCta`),
        },
        contact: {
          title: tApp(`${APP_NS}.helpContactTitle`),
          body: tApp(`${APP_NS}.helpContactBody`),
          cta: tApp(`${APP_NS}.helpContactCta`),
        },
      };
      labels.sections = labels.sections.map((section) => {
        const copy = sectionCopy[section.id];
        return copy ? { ...section, ...copy } : section;
      });
      if (pendingHelpLocked) {
        labels.sections = hidePendingSellerHelpOperationalCtas(labels.sections);
      }
      labels.sharedAppTitle = tApp(`${APP_NS}.helpSharedTitle`);
      const sharedCopy: Record<string, { title: string; body: string; cta: string }> = {
        profile: {
          title: tApp(`${APP_NS}.helpSharedProfileTitle`),
          body: tApp(`${APP_NS}.helpSharedProfileBody`),
          cta: tApp(`${APP_NS}.helpSharedProfileCta`),
        },
        support: {
          title: tApp(`${APP_NS}.helpSharedSupportTitle`),
          body: tApp(`${APP_NS}.helpSharedSupportBody`),
          cta: tApp(`${APP_NS}.helpSharedSupportCta`),
        },
        notifications: {
          title: tApp(`${APP_NS}.helpSharedNotificationsTitle`),
          body: tApp(`${APP_NS}.helpSharedNotificationsBody`),
          cta: tApp(`${APP_NS}.helpSharedNotificationsCta`),
        },
        knowledge: {
          title: tApp(`${APP_NS}.helpSharedKnowledgeTitle`),
          body: tApp(`${APP_NS}.helpSharedKnowledgeBody`),
          cta: tApp(`${APP_NS}.helpSharedKnowledgeCta`),
        },
      };
      labels.sharedApp = labels.sharedApp.map((section) => {
        const copy = sharedCopy[section.id];
        return copy ? { ...section, ...copy } : section;
      });
      return <CertifiedSalesPartnerHelpPanel labels={labels} hideHeader />;
    },
  });
}
