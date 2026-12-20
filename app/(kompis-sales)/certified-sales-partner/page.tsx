import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import PublicSafeBackLink from "@/components/marketing/PublicSafeBackLink";
import { CanonicalSellerApplyRedirect } from "@/components/marketing/CanonicalSellerApplyRedirect";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import { loadKompisWebSalesRouteContext } from "@/lib/marketing/kompis-web-sales/sales-route";
import { createClient } from "@/lib/supabase/server";
import { resolveGrowthPartnerSignupUser } from "@/lib/growth-partner-signup/resolve-signup-user";
import { tryLoadPublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { SELLER_PANEL_ROUTE } from "@/lib/growth-partner-signup/canonical-seller-destination";
import { resolveSellerOnboardingContinueHref } from "@/lib/growth-partner-signup/submit-auth";
import { CANONICAL_SELLER_APPLY_HREF } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";

const CSP_CANONICAL = "https://aipify.ai/certified-sales-partner";

export async function generateMetadata(): Promise<Metadata> {
  const { locale } = await loadKompisWebSalesRouteContext();
  const dict = await getDictionary(locale, ["marketing", "common"]);
  const t = createTranslator(dict);
  return {
    title: t("marketing.certifiedSalesPartner.meta.title"),
    description: t("marketing.certifiedSalesPartner.meta.description"),
    robots: { index: true, follow: true },
    alternates: { canonical: CSP_CANONICAL },
  };
}

export default async function CertifiedSalesPartnerRecruitmentPage() {
  const { labels: salesLabels, appName, locale } = await loadKompisWebSalesRouteContext();
  const supabase = await createClient();
  const sellerUser = await resolveGrowthPartnerSignupUser(supabase);
  if (sellerUser) {
    const existingSeller = await tryLoadPublicSellerCanonicalProfile(sellerUser.id);
    if (!existingSeller.ok || existingSeller.profile) {
      const host = (await headers()).get("host");
      redirect(resolveSellerOnboardingContinueHref(SELLER_PANEL_ROUTE, host, locale));
    }
  }

  const dict = await getDictionary(locale, ["marketing", "common"]);
  const t = createTranslator(dict);
  const lang = String(locale ?? "").trim();
  const applyHref = lang
    ? `/growth-partners?lang=${encodeURIComponent(lang)}#apply`
    : CANONICAL_SELLER_APPLY_HREF;

  const steps = [
    t("marketing.certifiedSalesPartner.howItWorks.steps.apply"),
    t("marketing.certifiedSalesPartner.howItWorks.steps.review"),
    t("marketing.certifiedSalesPartner.howItWorks.steps.academy"),
    t("marketing.certifiedSalesPartner.howItWorks.steps.links"),
    t("marketing.certifiedSalesPartner.howItWorks.steps.sale"),
    t("marketing.certifiedSalesPartner.howItWorks.steps.commission"),
    t("marketing.certifiedSalesPartner.howItWorks.steps.settlement"),
  ];

  const fitItems = [
    t("marketing.certifiedSalesPartner.whoFor.items.registered"),
    t("marketing.certifiedSalesPartner.whoFor.items.b2b"),
    t("marketing.certifiedSalesPartner.whoFor.items.certify"),
    t("marketing.certifiedSalesPartner.whoFor.items.ethical"),
  ];

  return (
    <KompisWebSalesChrome
      labels={salesLabels}
      appName={appName}
      locale={locale}
      showTitle={false}
      contentMaxWidth={1120}
      showFinalPromo
      finalPromoAnalyticsPrefix="certified_sales_partner_final"
    >
      <div className="kompis-web-sales-section" style={{ paddingTop: 8 }}>
        <p className="kompis-web-sales-eyebrow">
          {t("marketing.certifiedSalesPartner.hero.eyebrow")}
        </p>
        <h1 className="kompis-web-sales-display" style={{ fontSize: "clamp(1.9rem, 3.4vw, 2.75rem)" }}>
          {t("marketing.certifiedSalesPartner.hero.title")}
        </h1>
        <p className="kompis-web-sales-lead" style={{ maxWidth: 640 }}>
          {t("marketing.certifiedSalesPartner.hero.subtitle")}
        </p>
        <p className="kompis-web-sales-note" style={{ maxWidth: 640, marginTop: 10 }}>
          {t("marketing.certifiedSalesPartner.hero.programNote")}
        </p>
        <div className="kompis-web-sales-cta-row" style={{ marginTop: 28 }}>
          <a href={applyHref} className="kompis-web-sales-primary">
            {t("marketing.certifiedSalesPartner.hero.cta")}
          </a>
          <a href="#how-it-works" className="kompis-web-sales-cta-quiet">
            {t("marketing.certifiedSalesPartner.hero.secondaryCta")}
          </a>
          <PublicSafeBackLink
            label={salesLabels.start.back}
            className="kompis-web-sales-cta-quiet"
            fallbackHref={salesLabels.hrefs.home}
          />
        </div>
        <p className="kompis-web-sales-note" style={{ maxWidth: 640, marginTop: 18 }}>
          {t("marketing.certifiedSalesPartner.hero.sellerProgramAlt")}{" "}
          <Link
            href={salesLabels.hrefs.becomeSeller}
            className="kompis-web-sales-inline-link"
            {...marketingDataAttr("cta_click", "certified_sales_partner_to_seller_program")}
          >
            {t("marketing.certifiedSalesPartner.hero.sellerProgramCta")}
          </Link>
        </p>
        <ul className="kompis-web-sales-feature-strip" style={{ marginTop: 32 }}>
          {[
            t("marketing.certifiedSalesPartner.points.independent"),
            t("marketing.certifiedSalesPartner.points.certification"),
            t("marketing.certifiedSalesPartner.points.commission"),
            t("marketing.certifiedSalesPartner.points.noGuarantee"),
          ].map((point) => (
            <li key={point} className="kompis-web-sales-feature-item">
              <strong>{point}</strong>
            </li>
          ))}
        </ul>
      </div>

      <section className="kompis-web-sales-section" id="who-for" style={{ scrollMarginTop: 96 }}>
        <h2 className="kompis-web-sales-section-title">
          {t("marketing.certifiedSalesPartner.whoFor.title")}
        </h2>
        <p className="kompis-web-sales-section-lead">
          {t("marketing.certifiedSalesPartner.whoFor.subtitle")}
        </p>
        <div className="kompis-web-sales-how-grid" style={{ marginTop: 24 }}>
          {fitItems.map((item) => (
            <article key={item} className="kompis-web-sales-how-card">
              <p>{item}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-section" id="how-it-works" style={{ scrollMarginTop: 96 }}>
        <h2 className="kompis-web-sales-section-title">
          {t("marketing.certifiedSalesPartner.howItWorks.title")}
        </h2>
        <p className="kompis-web-sales-section-lead">
          {t("marketing.certifiedSalesPartner.howItWorks.subtitle")}
        </p>
        <ol className="kompis-web-sales-how-grid" style={{ marginTop: 28, listStyle: "none", padding: 0 }}>
          {steps.map((step, index) => (
            <li key={step} className="kompis-web-sales-how-card">
              <div className="kompis-web-sales-how-card-top">
                <span className="kompis-web-sales-step-index">{index + 1}</span>
              </div>
              <p>{step}</p>
            </li>
          ))}
        </ol>
        <p className="kompis-web-sales-note" style={{ marginTop: 20 }}>
          {t("marketing.certifiedSalesPartner.howItWorks.honesty")}
        </p>
      </section>

      <section
        id="apply"
        className="kompis-web-sales-section"
        style={{ scrollMarginTop: 96, paddingBottom: 8 }}
      >
        <div style={{ display: "grid", gap: 28, gridTemplateColumns: "minmax(0, 1fr)" }}>
          <div>
            <h2 className="kompis-web-sales-section-title">
              {t("marketing.certifiedSalesPartner.applyIntro.title")}
            </h2>
            <p className="kompis-web-sales-section-lead">
              {t("marketing.certifiedSalesPartner.applyIntro.body")}
            </p>
            <p className="kompis-web-sales-note" style={{ marginTop: 12 }}>
              {t("marketing.certifiedSalesPartner.applyIntro.bankLater")}
            </p>
          </div>
          <div className="kompis-web-sales-panel" style={{ padding: 24 }}>
            <p className="kompis-web-sales-section-lead">
              {t("marketing.certifiedSalesPartner.applyIntro.canonicalApply")}
            </p>
            <a href={applyHref} className="kompis-web-sales-primary">
              {t("marketing.certifiedSalesPartner.hero.cta")}
            </a>
          </div>
        </div>
      </section>
      <CanonicalSellerApplyRedirect href={applyHref} />
    </KompisWebSalesChrome>
  );
}
