import type { ApprovedSellerOverviewLabels } from "@/components/app/sales-partner-commercial/ApprovedSellerOverviewPanel";

export function buildApprovedSellerOverviewLabels(
  t: (key: string) => string,
): ApprovedSellerOverviewLabels {
  const ns = "customerApp.portalStructure.sellerApplication";
  const approved = "customerApp.salesPartnerCommercial.approvedSeller";
  return {
    greeting: t(`${approved}.overviewGreeting`),
    greetingFallback: t(`${approved}.overviewGreetingFallback`),
    overviewTitle: t(`${approved}.overviewTitle`),
    overviewIntro: t(`${approved}.overviewIntro`),
    statusLabel: t(`${approved}.statusLabelApproved`),
    potentialCustomers: t(`${approved}.overviewPotentialCustomers`),
    customers: t(`${approved}.overviewCustomers`),
    registeredSales: t(`${approved}.overviewRegisteredSales`),
    pendingCommission: t(`${approved}.overviewPendingCommission`),
    earnedCommission: t(`${approved}.overviewEarnedCommission`),
    paidCommission: t(`${approved}.overviewPaidCommission`),
    unavailable: t(`${ns}.companyUnavailable`),
    academyTitle: t(`${ns}.academyTitle`),
    academyBody: t(`${ns}.academyBody`),
    academyProgress: t(`${ns}.academyProgress`),
    academyCta: t(`${ns}.academyCta`),
    nextTitle: t(`${ns}.nextTitle`),
    nextApproved: t(`${ns}.nextApproved`),
    nextCertified: t(`${ns}.nextCertified`),
    productsCta: t(`${ns}.productsCta`),
    linksCta: t(`${approved}.overviewLinksCta`),
    materialsCta: t(`${approved}.overviewMaterialsCta`),
    askKompis: t(`${ns}.askKompis`),
  };
}
