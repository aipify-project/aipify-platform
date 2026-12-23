import { Suspense } from "react";
import Link from "next/link";
import { Wallet } from "lucide-react";
import { redirect } from "next/navigation";
import { SellerCompanyScopedSection } from "@/components/app/sales-partner-commercial/SellerCompanyScopedSection";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { readSellerAuthorizedCompaniesForPanel } from "@/lib/sales-partner-commercial-product/seller-authorized-companies-load";
import { renderSellerPageUnavailable } from "@/lib/app/approved-seller-native-host";
import { buildSellerCompanyScopeLabels } from "@/lib/sales-partner-commercial-product/seller-company-scope-labels";
import { createClient } from "@/lib/supabase/server";
import { CertifiedSalesPartnerSettlementsPanel } from "@/components/partners-portal/CertifiedSalesPartnerPortalPanels";
import { CommissionExplainerCard, CommissionStatusTimeline } from "@/components/partners-portal/sales-experience";
import { SalesPartnerSellerCommissionLedgerPanel } from "@/components/app/sales-partner-commercial/SalesPartnerSellerCommissionLedgerPanel";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { buildSettlementStatementLabels } from "@/lib/certified-sales-partner/settlement-statement-labels";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { getLocale } from "@/lib/i18n/get-locale";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { buildCspSettlementsLabels } from "@/lib/partners-portal/csp-workspace-labels";
import { buildCommissionExperience } from "@/lib/partners-portal/sales-experience-content";
import {
  isMerchantSellerAccess,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { getSalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

/**
 * Commission / earnings / monthly history / payouts overview.
 * Tenant commercial → sales hub. Company sellers see their own merchant ledger.
 * Aipify sellers stay on the native APP commissions surface.
 */
export default async function SalesPartnerCommissionsPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/commissions");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    const { hasApprovedPersonalSellerHost, renderSellerPageUnavailable } = await import(
      "@/lib/app/approved-seller-native-host"
    );
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/sales?tab=commissions");
  }
  if (isMerchantSellerAccess(access)) {
    const locale = await getLocale();
    const labels = await getSalesPartnerCommercialLabels(locale);
    return (
      <SalesPartnerSellerCommissionLedgerPanel
        locale={locale}
        labels={{
          title: labels.salesHubCtaViewCommissions,
          emptyTitle: labels.salesHubEmptyCommissionsTitle,
          emptyBody: labels.salesHubEmptyCommissionsBody,
          unavailable: labels.salesHubDataUnavailable,
          retry: labels.retry,
          unverified: labels.salesHubDataUnavailable,
          settlementsTitle: labels.salesHubCtaSettlements,
          settlementsEmptyBody: labels.salesHubEmptySettlementsBody,
          row: labels.sellerCommissionRow,
        }}
      />
    );
  }

  const locale = await getLocale();
  const partnersDict = await getDictionary(locale, ["partnersPortal", "partnerSettlements"]);
  const partnersT = createTranslator(partnersDict);
  const commission = buildCommissionExperience(partnersT);
  const supabase = await createClient();
  const companiesRead = await readSellerAuthorizedCompaniesForPanel({ supabase });
  if (!companiesRead.ok) {
    return renderSellerPageUnavailable();
  }
  const companies = companiesRead.companies;

  return renderAppSellerSection({
    titleKey: "commissionsTitle",
    subtitleKey: "commissionsIntro",
    children: ({ locale: sectionLocale, t, tApp }) => {
      const ruleCopy: Record<string, { title: string; body: string }> = {
        monthly: {
          title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionMonthlyTitle"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionMonthlyBody"),
        },
        yearly: {
          title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionYearlyTitle"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionYearlyBody"),
        },
        oneTime: {
          title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionOneTimeTitle"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionOneTimeBody"),
        },
        renewals: {
          title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRenewalsTitle"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRenewalsBody"),
        },
        refunds: {
          title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRefundsTitle"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionRefundsBody"),
        },
        payout: {
          title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionPayoutTopicTitle"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionPayoutBody"),
        },
      };
      const rules = commission.rules.map((card) => {
        const copy = ruleCopy[card.id];
        return copy ? { ...card, ...copy } : card;
      });
      const timelineCopy: Record<string, { label: string; body: string }> = {
        registered: {
          label: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineRegisteredLabel"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineRegisteredBody"),
        },
        qualifying: {
          label: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineQualifyingLabel"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineQualifyingBody"),
        },
        earned: {
          label: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineEarnedLabel"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineEarnedBody"),
        },
        approved: {
          label: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineApprovedLabel"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineApprovedBody"),
        },
        paid: {
          label: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelinePaidLabel"),
          body: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelinePaidBody"),
        },
      };
      const steps = commission.steps.map((step) => {
        const copy = timelineCopy[step.id];
        return copy ? { ...step, ...copy } : step;
      });
      return (
      <Suspense
        fallback={
          <div className="flex min-h-[200px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
      <SellerCompanyScopedSection
        companies={companies}
        labels={buildSellerCompanyScopeLabels(tApp)}
        merchantUnavailable={tApp(
          "customerApp.salesPartnerCommercial.approvedSeller.campaignsMerchantStatsUnavailable",
        )}
        allCompaniesNote={tApp(
          "customerApp.salesPartnerCommercial.approvedSeller.campaignsMerchantStatsUnavailable",
        )}
      >
      <div className="space-y-6">
        <aside className="flex flex-col gap-3 rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EDFF] text-[#7C3AED]">
              <Wallet className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsPayoutTitle")}
              </p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsPayoutBannerBody")}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/app/profile?tab=payout"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#7C3AED] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6D28D9]"
            >
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsEditPayoutCta")}
            </Link>
            <Link
              href="/app/sales-partner/help/commission"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[color:var(--aipify-border-strong)] px-4 py-2 text-sm font-semibold text-[#7C3AED]"
            >
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsHowCta")}
            </Link>
          </div>
        </aside>

        <CertifiedSalesPartnerSettlementsPanel
          labels={{
            ...buildCspSettlementsLabels(t),
            title: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsSettlementsTitle"),
            intro: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsSettlementsIntro"),
            emptyTitle: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsSettlementsEmptyTitle"),
            emptyBody: tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionsSettlementsEmptyBody"),
          }}
          statementLabels={{
            ...buildSettlementStatementLabels(partnersT),
            issueBlocked: tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.commissionsStatementIssueBlocked",
            ),
            recipientPending: tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.commissionsStatementRecipientPending",
            ),
            coreActivation: tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.commissionsStatementCoreActivation",
            ),
          }}
          locale={sectionLocale}
        />

        <details className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-4">
          <summary className="cursor-pointer text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionHeroTitle")}
          </summary>
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionHeroSupport")}
            </p>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionLedgerNote")}
            </p>
            <CommissionStatusTimeline
              title={tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionTimelineTitle")}
              steps={steps}
            />
            <div className="grid gap-3 md:grid-cols-2">
              {rules.map((card) => (
                <CommissionExplainerCard key={card.id} card={card} />
              ))}
            </div>
            <p className="text-sm text-[#64748B]">
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionIntervalGap")}
            </p>
            <p className="text-sm text-[#64748B]">
              {tApp("customerApp.salesPartnerCommercial.approvedSeller.commissionUnavailableNote")}
            </p>
          </div>
        </details>
      </div>
      </SellerCompanyScopedSection>
      </Suspense>
      );
    },
  });
}
