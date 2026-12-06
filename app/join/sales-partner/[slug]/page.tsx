import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { getLocale } from "@/lib/i18n/get-locale";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import {
  normalizeRecruitmentSlug,
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED,
  resolvePublicRecruitmentPage,
} from "@/lib/sales-partner-commercial-product/public-recruitment-page";

type Props = { params: Promise<{ slug: string }> };

/**
 * Public Aipify-hosted recruitment landing — fixed hero; no draft leak.
 * Feature owner: CUSTOMER APP (public surface) — content from published program only.
 *
 * Public published readback requires an anon-safe Core RPC (Agent 4). Until that
 * contract exists, this page stays fail-closed and never invents a published page.
 */
export default async function PublicSalesPartnerRecruitmentPage({ params }: Props) {
  const { slug: raw } = await params;
  const slug = normalizeRecruitmentSlug(raw);
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const t = createTranslator(dict);
  const NS = "customerApp.salesPartnerCommercial.recruitment";

  // Fail-closed: no anon public published-landing RPC is available in Core yet.
  const resolved = resolvePublicRecruitmentPage({
    slug: slug ?? "",
    published: false,
    snapshot: null,
  });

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
          {!PUBLIC_RECRUITMENT_APPLY_ACTIVATED ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {t(`${NS}.publishBlocked`)}
            </p>
          ) : null}
        </div>
      </div>
      <ProductOfAipifyFooter module="sales_partner" contentKey="public_recruitment" />
    </main>
  );
}
