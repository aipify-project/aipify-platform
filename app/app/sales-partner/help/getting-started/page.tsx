import { CertifiedSalesPartnerGettingStartedPanel } from "@/components/partners-portal/CertifiedSalesPartnerGettingStartedPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

const STEP_IDS = ["identity", "payout", "academy", "link", "materials", "share", "follow"] as const;

export default async function SalesPartnerHelpGettingStartedPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/getting-started");
  return renderAppSellerSection({
    titleKey: "helpGettingStartedTitle",
    subtitleKey: "helpGettingStartedIntro",
    children: ({ t }) => {
      const p = "partnersPortal.certifiedSalesPartner.guides.gettingStarted";
      return (
        <CertifiedSalesPartnerGettingStartedPanel
          hideHeader
          labels={{
            title: t(`${p}.title`),
            intro: t(`${p}.intro`),
            dailyGoalNote: t(`${p}.dailyGoalNote`),
            stepLabel: t(`${p}.stepLabel`),
            openStep: t(`${p}.openStep`),
            motivation: t(`${p}.motivation`),
            done: t(`${p}.done`),
            pending: t(`${p}.pending`),
            steps: Object.fromEntries(
              STEP_IDS.map((id) => [
                id,
                {
                  title: t(`${p}.steps.${id}.title`),
                  body: t(`${p}.steps.${id}.body`),
                },
              ]),
            ) as Record<(typeof STEP_IDS)[number], { title: string; body: string }>,
          }}
        />
      );
    },
  });
}
