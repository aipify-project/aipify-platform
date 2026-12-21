import Link from "next/link";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { loadAppPendingSellerHelpLocked } from "@/lib/sales-partner-commercial-product/load-app-pending-seller-help-gate";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";

const TOPICS = ["registration", "monthly", "yearly", "oneTime", "trial", "renewals", "basis", "refunds", "payout"] as const;

export default async function SalesPartnerHelpCommissionPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/commission");
  const pendingHelpLocked = await loadAppPendingSellerHelpLocked();
  return renderAppSellerSection({
    titleKey: "helpCommissionTitle",
    subtitleKey: "helpCommissionIntro",
    children: ({ tApp }) => {
      return (
        <article className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            {TOPICS.map((id) => (
              <section
                key={id}
                className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm"
              >
                <h2 className="text-base font-semibold text-[#20283A]">
                  {id === "refunds"
                    ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRefundsTitle")
                    : id === "registration"
                      ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRegistrationTitle")
                      : id === "trial"
                        ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTrialTitle")
                        : id === "basis"
                          ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionBasisTitle")
                          : id === "monthly"
                            ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionMonthlyTitle")
                            : id === "yearly"
                              ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionYearlyTitle")
                              : id === "oneTime"
                                ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionOneTimeTitle")
                                : id === "renewals"
                                  ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRenewalsTitle")
                                  : tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionPayoutTopicTitle")}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#667085]">
                  {id === "monthly"
                    ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionMonthlyBody")
                    : id === "yearly"
                      ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionYearlyBody")
                      : id === "oneTime"
                        ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionOneTimeBody")
                        : id === "renewals"
                          ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRenewalsBody")
                          : id === "refunds"
                            ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRefundsBody")
                            : id === "payout"
                              ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionPayoutBody")
                              : id === "registration"
                                ? tApp(
                                    "customerApp.salesPartnerCommercial.approvedSeller.commissionRegistrationBody",
                                  )
                                : id === "trial"
                                  ? tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTrialBody")
                                : tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionBasisBody")}
                </p>
              </section>
            ))}
          </div>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionIllustrationNote")}
          </p>
          <div className="flex flex-wrap gap-2">
            {pendingHelpLocked ? null : (
              <Link
                href="/app/sales-partner/commissions"
                className="inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
              >
                {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionToSettlement")}
              </Link>
            )}
            <Link
              href="/app/profile?tab=payout"
              className="inline-flex min-h-11 items-center rounded-xl border border-[color:var(--aipify-border-strong)] px-4 text-sm font-semibold text-[#7C3AED]"
            >
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionToPayout")}
            </Link>
            {pendingHelpLocked ? null : (
              <Link
                href="/app/sales-partner/pipeline"
                className="inline-flex min-h-11 items-center rounded-xl border border-[color:var(--aipify-border-strong)] px-4 text-sm font-semibold text-[#7C3AED]"
              >
                {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionToSales")}
              </Link>
            )}
          </div>
        </article>
      );
    },
  });
}
