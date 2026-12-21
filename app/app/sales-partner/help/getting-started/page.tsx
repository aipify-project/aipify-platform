import { CertifiedSalesPartnerGettingStartedPanel } from "@/components/partners-portal/CertifiedSalesPartnerGettingStartedPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { loadAppPendingSellerHelpLocked } from "@/lib/sales-partner-commercial-product/load-app-pending-seller-help-gate";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

const STEP_IDS = ["identity", "payout", "academy", "link", "materials", "share", "follow"] as const;

export default async function SalesPartnerHelpGettingStartedPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/getting-started");
  const pendingHelpLocked = await loadAppPendingSellerHelpLocked();
  return renderAppSellerSection({
    titleKey: "helpGettingStartedTitle",
    subtitleKey: "helpGettingStartedIntro",
    children: ({ t, tApp }) => {
      const p = "partnersPortal.certifiedSalesPartner.guides.gettingStarted";
      const steps = Object.fromEntries(
        STEP_IDS.map((id) => [
          id,
          {
            title: t(`${p}.steps.${id}.title`),
            body: t(`${p}.steps.${id}.body`),
          },
        ]),
      ) as Record<(typeof STEP_IDS)[number], { title: string; body: string }>;
      steps.share = {
        title: tApp("customerApp.salesPartnerCommercial.approvedSeller.gettingStartedShareTitle"),
        body: tApp("customerApp.salesPartnerCommercial.approvedSeller.gettingStartedShareBody"),
      };
      steps.link = {
        ...steps.link,
        body: tApp("customerApp.salesPartnerCommercial.approvedSeller.gettingStartedLinkBody"),
      };
      return (
        <CertifiedSalesPartnerGettingStartedPanel
          hideHeader
          pendingHelpLocked={pendingHelpLocked}
          labels={{
            title: t(`${p}.title`),
            intro: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpGettingStartedIntro"),
            dailyGoalNote: t(`${p}.dailyGoalNote`),
            stepLabel: t(`${p}.stepLabel`),
            openStep: t(`${p}.openStep`),
            motivation: t(`${p}.motivation`),
            done: t(`${p}.done`),
            pending: t(`${p}.pending`),
            steps,
          }}
        />
      );
    },
  });
}
