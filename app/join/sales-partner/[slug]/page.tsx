import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { PublicRecruitmentApplyForm } from "@/components/app/sales-partner-commercial/PublicRecruitmentApplyForm";
import { getLocale } from "@/lib/i18n/get-locale";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import {
  loadPublishedRecruitmentPageFromCore,
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED,
} from "@/lib/sales-partner-commercial-product/public-recruitment-core";
import { normalizeRecruitmentSlug } from "@/lib/sales-partner-commercial-product/public-recruitment-page";

type Props = { params: Promise<{ slug: string }> };

/**
 * Public Aipify-hosted recruitment landing — fixed hero; no draft leak.
 * Feature owner: CUSTOMER APP (Agent 2) — published content from Core anon RPC only.
 */
export default async function PublicSalesPartnerRecruitmentPage({ params }: Props) {
  const { slug: raw } = await params;
  const slug = normalizeRecruitmentSlug(raw);
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const t = createTranslator(dict);
  const NS = "customerApp.salesPartnerCommercial.recruitment";

  const resolved = await loadPublishedRecruitmentPageFromCore(slug ?? "");

  if (!resolved.ok) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 space-y-6">
        <div className="rounded-2xl bg-[color:var(--aipify-companion-purple)] px-6 py-14 text-center text-white">
          <p className="text-xs uppercase tracking-wide opacity-90">Aipify</p>
          <h1 className="mt-3 text-2xl font-semibold">
            {t(`${NS}.previewHeadlineFallback`)}
          </h1>
        </div>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {t(`${NS}.publishBlocked`)}
        </p>
        <ProductOfAipifyFooter module="sales_partner" contentKey="public_recruitment_unavailable" />
      </main>
    );
  }

  const page = resolved.page;
  return (
    <main className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <div className="overflow-hidden rounded-2xl border border-[color:var(--aipify-border)]">
        <div className="bg-[color:var(--aipify-companion-purple)] px-6 py-14 text-center text-white">
          <p className="text-xs uppercase tracking-wide opacity-90">Aipify</p>
          <h1 className="mt-3 text-2xl font-semibold">{page.headline}</h1>
        </div>
        <div className="space-y-3 bg-white px-6 py-6">
          <p className="font-semibold">{page.companyDisplayName}</p>
          {page.programDisplayName ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{page.programDisplayName}</p>
          ) : null}
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{page.intro}</p>
          {page.benefitsText ? (
            <p className="whitespace-pre-wrap text-sm text-[color:var(--aipify-text-secondary)]">
              {page.benefitsText}
            </p>
          ) : null}
          {page.commissionSummary ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{page.commissionSummary}</p>
          ) : null}
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{t(`${NS}.noIncomePromise`)}</p>
        </div>
      </div>

      <section className="space-y-3" id="apply">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
          {t(`${NS}.publicApplyTitle`)}
        </h2>
        <PublicRecruitmentApplyForm
          slug={page.slug}
          applyActivated={PUBLIC_RECRUITMENT_APPLY_ACTIVATED}
          labels={{
            fullName: t(`${NS}.publicApplyFullName`),
            email: t(`${NS}.publicApplyEmail`),
            company: t(`${NS}.publicApplyCompany`),
            submit: t(`${NS}.publicApplySubmit`),
            success: t(`${NS}.publicApplySuccess`),
            blocked: t(`${NS}.publicApplyBlocked`),
            invalid: t(`${NS}.publicApplyInvalid`),
            duplicate: t(`${NS}.publicApplyDuplicate`),
            retry: t(`${NS}.publicApplyRetry`),
          }}
        />
      </section>

      <ProductOfAipifyFooter module="sales_partner" contentKey="public_recruitment" />
    </main>
  );
}
