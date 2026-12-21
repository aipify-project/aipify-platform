import { CertifiedSalesPartnerGettingStartedPanel } from "@/components/partners-portal/CertifiedSalesPartnerGettingStartedPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { loadAppPendingSellerHelpLocked } from "@/lib/sales-partner-commercial-product/load-app-pending-seller-help-gate";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

const APP_NS = "customerApp.salesPartnerCommercial.approvedSeller";

export default async function SalesPartnerHelpGettingStartedPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/getting-started");
  const pendingHelpLocked = await loadAppPendingSellerHelpLocked();
  return renderAppSellerSection({
    titleKey: "helpGettingStartedTitle",
    subtitleKey: "helpGettingStartedIntro",
    children: ({ tApp }) => {
      return (
        <CertifiedSalesPartnerGettingStartedPanel
          hideHeader
          pendingHelpLocked={pendingHelpLocked}
          labels={{
            title: tApp(`${APP_NS}.helpGettingStartedTitle`),
            intro: tApp(`${APP_NS}.helpGettingStartedIntro`),
            dailyGoalNote: tApp(`${APP_NS}.gettingStartedDailyGoal`),
            stepLabel: tApp(`${APP_NS}.gettingStartedStepLabel`),
            openStep: tApp(`${APP_NS}.gettingStartedOpenStep`),
            motivation: tApp(`${APP_NS}.gettingStartedMotivation`),
            done: tApp(`${APP_NS}.gettingStartedDone`),
            pending: tApp(`${APP_NS}.gettingStartedPending`),
            steps: {
              identity: {
                title: tApp(`${APP_NS}.gettingStartedIdentityTitle`),
                body: tApp(`${APP_NS}.gettingStartedIdentityBody`),
              },
              payout: {
                title: tApp(`${APP_NS}.gettingStartedPayoutTitle`),
                body: tApp(`${APP_NS}.gettingStartedPayoutBody`),
              },
              academy: {
                title: tApp(`${APP_NS}.gettingStartedAcademyTitle`),
                body: tApp(`${APP_NS}.gettingStartedAcademyBody`),
              },
              link: {
                title: tApp(`${APP_NS}.gettingStartedLinkTitle`),
                body: tApp(`${APP_NS}.gettingStartedLinkBody`),
              },
              materials: {
                title: tApp(`${APP_NS}.gettingStartedMaterialsTitle`),
                body: tApp(`${APP_NS}.gettingStartedMaterialsBody`),
              },
              share: {
                title: tApp(`${APP_NS}.gettingStartedShareTitle`),
                body: tApp(`${APP_NS}.gettingStartedShareBody`),
              },
              follow: {
                title: tApp(`${APP_NS}.gettingStartedFollowTitle`),
                body: tApp(`${APP_NS}.gettingStartedFollowBody`),
              },
            },
          }}
        />
      );
    },
  });
}
