import Link from "next/link";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { PublicRecruitmentApplyForm } from "@/components/app/sales-partner-commercial/PublicRecruitmentApplyForm";
import { SalesPartnerRecruitmentLandingView } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentLandingView";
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
 * Public Aipify-hosted recruitment landing — shared Page Studio renderer.
 * Feature owner: CUSTOMER APP (Agent 2) — published content from Core anon RPC only.
 */
export default async function PublicSalesPartnerRecruitmentPage({ params }: Props) {
  const { slug: raw } = await params;
  const slug = normalizeRecruitmentSlug(raw);
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  const t = createTranslator(dict);
  const NS = "customerApp.salesPartnerCommercial.recruitment";
  const FIELDS = "customerApp.salesPartnerCommercial.fields";

  const resolved = await loadPublishedRecruitmentPageFromCore(slug ?? "");

  if (!resolved.ok) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 space-y-6">
        <div className="rounded-2xl bg-[color:var(--aipify-companion-purple)] px-6 py-14 text-center text-white">
          <p className="text-xs uppercase tracking-wide opacity-90">Aipify</p>
          <h1 className="mt-3 text-2xl font-semibold">
            {t(`${NS}.publicUnavailableTitle`)}
          </h1>
        </div>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {t(`${NS}.publicUnavailableBody`)}
        </p>
        <p>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-semibold text-white"
          >
            {t(`${NS}.publicUnavailableHome`)}
          </Link>
        </p>
        <ProductOfAipifyFooter module="sales_partner" contentKey="public_recruitment_unavailable" />
      </main>
    );
  }

  const page = resolved.page;
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <SalesPartnerRecruitmentLandingView
        model={{
          companyDisplayName: page.companyDisplayName,
          programDisplayName: page.programDisplayName,
          headline: page.headline,
          intro: page.intro,
          benefitsText: page.benefitsText,
          supportContact: page.supportContact,
          termsUrl: page.termsUrl,
          privacyUrl: page.privacyUrl,
          logoPath: page.logoPath,
          design: page.design,
        }}
        labels={{
          formPreview: t(`${NS}.formPreview`),
          formSubmit: t(`${NS}.formSubmit`),
          formSubmitDisabled: t(`${NS}.formSubmitDisabled`),
          noIncomePromise: t(`${NS}.noIncomePromise`),
          benefitsTitle: t(`${NS}.benefitsSectionTitle`),
          criteriaTitle: t(`${NS}.criteriaSectionTitle`),
          terms: t(`${FIELDS}.terms`),
          privacy: t(`${FIELDS}.privacy`),
          applyName: t(`${NS}.applyName`),
          applyEmail: t(`${NS}.applyEmail`),
        }}
      />

      <section className="space-y-3" id="apply">
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
          {t(`${NS}.publicApplyTitle`)}
        </h2>
        <PublicRecruitmentApplyForm
          slug={page.slug}
          applyActivated={PUBLIC_RECRUITMENT_APPLY_ACTIVATED}
          language={locale}
          labels={{
            fullName: t(`${NS}.publicApplyFullName`),
            email: t(`${NS}.publicApplyEmail`),
            company: t(`${NS}.publicApplyCompany`),
            phone: t(`${NS}.publicApplyPhone`),
            country: t(`${NS}.publicApplyCountry`),
            address: t(`${NS}.publicApplyAddress`),
            website: t(`${NS}.publicApplyWebsite`),
            salesBackground: t(`${NS}.publicApplySalesBackground`),
            salesBackgroundHelp: t(`${NS}.publicApplySalesBackgroundHelp`),
            salesBackgroundOptional: t(`${NS}.publicApplyOptional`),
            gender: t(`${NS}.publicApplyGender`),
            genderOptional: t(`${NS}.publicApplyOptional`),
            genderNone: t(`${NS}.publicApplyGenderNone`),
            genderFemale: t(`${NS}.publicApplyGenderFemale`),
            genderMale: t(`${NS}.publicApplyGenderMale`),
            genderOther: t(`${NS}.publicApplyGenderOther`),
            genderPreferNot: t(`${NS}.publicApplyGenderPreferNot`),
            genderUseNote: t(`${NS}.publicApplyGenderUseNote`),
            submit: t(`${NS}.publicApplySubmit`),
            success: t(`${NS}.publicApplySuccess`),
            blocked: t(`${NS}.publicApplyBlocked`),
            invalid: t(`${NS}.publicApplyInvalid`),
            duplicate: t(`${NS}.publicApplyDuplicate`),
            retry: t(`${NS}.publicApplyRetry`),
            consentLabel: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.consentLabel",
            ),
            consentRequired: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.consentRequired",
            ),
            termsMissing: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.termsMissing",
            ),
            termsUnavailable: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.termsUnavailable",
            ),
            staleVersion: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.staleVersion",
            ),
            versionLabel: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.versionLabel",
            ),
            effectiveLabel: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.effectiveLabel",
            ),
            companyFallback: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.companyFallback",
            ),
            openFullDocument: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.openDocument",
            ),
            closeDocument: t(
              "customerApp.salesPartnerCommercial.sellerCommissionTerms.closeDocument",
            ),
          }}
        />
      </section>

      <ProductOfAipifyFooter module="sales_partner" contentKey="public_recruitment" />
    </main>
  );
}
