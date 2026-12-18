import Image from "next/image";
import Link from "next/link";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import KompisWebSalesFinalPromo from "@/components/marketing/kompis-web-sales/KompisWebSalesFinalPromo";
import SalesPartnerCalculator from "@/components/marketing/public-platform/SalesPartnerCalculator";
import type { KompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import type { PublicPlatformLabels } from "@/lib/marketing/public-platform/labels";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import { getKompisWebSalesPlanTruth } from "@/lib/marketing/kompis-web-sales/plans-from-catalog";
import { buildPublicSalesPartnerPlanCards } from "@/lib/marketing/public-platform/plans";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import "@/components/marketing/kompis-web-sales/kompis-web-sales.css";
import "./sales-partner-landing.css";

type Props = {
  chromeLabels: KompisWebSalesLabels;
  labels: PublicPlatformLabels;
  locale: PublicFooterEnabledLocale;
  appName: string;
};

const LEVEL_LABELS: Record<string, string> = {
  starter: "Starter",
  business: "Business",
  professional: "Professional",
  enterprise: "Enterprise",
};

/** Approved APP workspace hero mascot (KompisWorkspaceMascot) — not the sales-partner product visual. */
const SP_HERO_MASCOT = "/website-kompis/dashboard/kompis_mascot_idea_facing_in.png";
const HERO_GLOW = "/website-kompis/dashboard/kompis_hero_glow_premium_v2.png";
/** Product visual retained only for experience section illustration. */
const SP_PRODUCT_VISUAL = "/brand/sales-partner-product-visual.png";
const SHOPIFY_MARK = "/branding/commerce-integrations/shopify-mark.svg";
const WOO_MARK = "/branding/commerce-integrations/woocommerce-mark.svg";

const SEGMENT_ICONS = [
  <path key="e" d="M4 7h16v12H4V7Zm2 2v8h12V9H6Zm3-5h6v2H9V4Z" fill="currentColor" />,
  <path key="c" d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 10c4.4 0 8 2.2 8 5v1H4v-1c0-2.8 3.6-5 8-5Z" fill="currentColor" />,
  <path key="b" d="M3 19V9l9-5 9 5v10H3Zm2-2h14v-7.2L12 6.2 5 9.8V17Z" fill="currentColor" />,
];

const BENEFIT_ICONS = [
  <path key="r" d="M4 12a8 8 0 1 1 16 0H4Zm8-6a6 6 0 0 0-5.65 4h11.3A6 6 0 0 0 12 6Z" fill="currentColor" />,
  <path key="br" d="M5 4h14v4H5V4Zm1 6h12v10H6V10Zm3 2v6h6v-6H9Z" fill="currentColor" />,
  <path key="co" d="M12 3 4 7v4c0 5 3.4 9.4 8 10 4.6-.6 8-5 8-10V7l-8-4Zm0 2.2 6 3v3.5c0 3.7-2.4 7-6 7.7-3.6-.7-6-4-6-7.7V8.2l6-3Z" fill="currentColor" />,
  <path key="ws" d="M4 5h7v14H4V5Zm9 0h7v6h-7V5Zm0 8h7v6h-7v-6Z" fill="currentColor" />,
];

function PlanCheckIcon() {
  return (
    <svg className="kompis-web-sales-plan-check" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.12" />
      <path
        d="M6.2 10.2 8.7 12.7 13.8 7.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FaqChevron() {
  return (
    <svg className="sp-faq-chevron" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export default function SalesPartnerLandingPage({ chromeLabels, labels, locale, appName }: Props) {
  const sp = labels.salesPartner;
  const plans = buildPublicSalesPartnerPlanCards(locale);
  const segments = [
    { title: sp.segmentEcommerceTitle, body: sp.segmentEcommerce, icon: SEGMENT_ICONS[0] },
    { title: sp.segmentCreatorsTitle, body: sp.segmentCreators, icon: SEGMENT_ICONS[1] },
    { title: sp.segmentBusinessTitle, body: sp.segmentBusiness, icon: SEGMENT_ICONS[2] },
  ];
  const benefits =
    sp.featureItems.length > 0
      ? sp.featureItems.map((item, index) => ({
          title: item.title,
          body: item.body,
          icon: BENEFIT_ICONS[index % BENEFIT_ICONS.length],
        }))
      : [
          { title: sp.benefitReachTitle, body: sp.benefitReach, icon: BENEFIT_ICONS[0] },
          { title: sp.benefitBrandTitle, body: sp.benefitBrand, icon: BENEFIT_ICONS[1] },
          { title: sp.benefitCommissionTitle, body: sp.benefitCommission, icon: BENEFIT_ICONS[2] },
          { title: sp.benefitCentralTitle, body: sp.benefitCentral, icon: BENEFIT_ICONS[3] },
        ];

  return (
    <KompisWebSalesChrome
      labels={chromeLabels}
      locale={locale}
      appName={appName}
      showTitle={false}
      mainClassName="sp-landing"
    >
      <section className="kompis-web-sales-shell sp-hero" aria-labelledby="sp-title">
        <div className="sp-hero-copy">
          <p className="kompis-web-sales-eyebrow">{sp.eyebrow}</p>
          <h1 id="sp-title" className="kompis-web-sales-display">
            {sp.title}
          </h1>
          <p className="kompis-web-sales-lead" style={{ marginBottom: 12 }}>
            {sp.subtitle}
          </p>
          {sp.heroBody ? (
            <p className="kompis-web-sales-note" style={{ marginBottom: 12 }}>
              {sp.heroBody}
            </p>
          ) : null}
          {sp.tagline ? (
            <p className="kompis-web-sales-note" style={{ marginBottom: 28 }}>
              {sp.tagline}
            </p>
          ) : null}
          <div className="kompis-web-sales-cta-row" style={{ marginTop: 4 }}>
            <a
              href="#plans"
              className="kompis-web-sales-primary"
              {...marketingDataAttr("cta_click", "sales_partner_hero_plans")}
            >
              {sp.primaryCta}
            </a>
            <a href="#how" className="kompis-web-sales-cta-quiet">
              {sp.secondaryCta}
            </a>
            <Link
              href={labels.hrefs.contact}
              className="kompis-web-sales-cta-quiet"
              {...marketingDataAttr("cta_click", "sales_partner_hero_sales_contact")}
            >
              {sp.salesContactCta}
            </Link>
          </div>
        </div>

        <div className="sp-hero-visual" aria-hidden="true">
          <div className="kompis-web-sales-mascot-glow" />
          <Image
            src={HERO_GLOW}
            alt=""
            width={560}
            height={320}
            className="kompis-web-sales-mascot-glow-img"
            priority
          />
          <Image
            className="sp-hero-product"
            src={SP_HERO_MASCOT}
            alt=""
            width={1100}
            height={872}
            priority
          />
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" aria-labelledby="sp-segments">
        <div className="sp-section-head">
          <h2 id="sp-segments">{sp.segmentsTitle}</h2>
          {sp.segmentsIntro ? <p>{sp.segmentsIntro}</p> : null}
        </div>
        <div className="sp-card-grid is-3">
          {segments.map((item) => (
            <article key={item.title} className="sp-card">
              <span className="kompis-web-sales-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">{item.icon}</svg>
              </span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" aria-labelledby="sp-benefits">
        <div className="sp-section-head">
          <h2 id="sp-benefits">{sp.benefitsTitle}</h2>
          {sp.benefitsIntro ? <p>{sp.benefitsIntro}</p> : null}
        </div>
        <div className="sp-card-grid is-3">
          {benefits.map((item) => (
            <article key={item.title} className="sp-card">
              <span className="kompis-web-sales-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">{item.icon}</svg>
              </span>
              <h3>{item.title}</h3>
              <p>{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" aria-labelledby="sp-integrations">
        <div className="sp-section-head">
          <h2 id="sp-integrations">{sp.integrationsTitle}</h2>
          {sp.integrationsIntro ? <p>{sp.integrationsIntro}</p> : null}
        </div>
        <div className="sp-card-grid is-3">
          <article className="sp-card">
            <div className="sp-integration-logo-well">
              <Image
                src={SHOPIFY_MARK}
                alt=""
                width={160}
                height={46}
                className="sp-integration-logo"
              />
            </div>
            <h3>{sp.integrationsShopifyTitle}</h3>
            <p>{sp.shopifyStatus}</p>
          </article>
          <article className="sp-card">
            <div className="sp-integration-logo-well">
              <Image
                src={WOO_MARK}
                alt=""
                width={180}
                height={46}
                className="sp-integration-logo"
              />
            </div>
            <h3>{sp.integrationsWooTitle}</h3>
            <p>{sp.wooCommerceStatus}</p>
          </article>
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" id="how" aria-labelledby="sp-how">
        <div className="sp-section-head">
          <h2 id="sp-how">{sp.howTitle}</h2>
        </div>
        <div className="sp-how-grid">
          {sp.howSteps.map((step, index) => {
            const title = typeof step === "string" ? "" : step.title;
            const body = typeof step === "string" ? step : step.body;
            return (
              <article key={`${index}-${title || body}`} className="kompis-web-sales-how-card">
                <div className="kompis-web-sales-how-card-top">
                  <span className="kompis-web-sales-step-index">{index + 1}</span>
                </div>
                {title ? <h3>{title}</h3> : null}
                <p>{body}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" aria-labelledby="sp-experience">
        <div className="sp-section-head">
          <h2 id="sp-experience">{sp.experienceTitle}</h2>
          <p>{sp.experienceBody}</p>
        </div>
        <div className="sp-experience-grid">
          <article className="sp-card">
            <Image src={SP_PRODUCT_VISUAL} alt="" width={420} height={240} style={{ width: "100%", height: "auto", borderRadius: 12 }} />
            <h3>{sp.experienceAdminTitle}</h3>
            <p>{sp.experienceAdminBody}</p>
            {sp.experienceAdminPoints.length ? (
              <ul className="kompis-web-sales-plan-features">
                {sp.experienceAdminPoints.map((point) => (
                  <li key={point}>
                    <PlanCheckIcon />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
          <article className="sp-card">
            <Image src={SP_PRODUCT_VISUAL} alt="" width={420} height={240} style={{ width: "100%", height: "auto", borderRadius: 12 }} />
            <span className="kompis-web-sales-badge">{sp.illustrationBadge}</span>
            <h3>{sp.experienceSellerTitle}</h3>
            <p>{sp.experienceSellerBody}</p>
            {sp.experienceSellerPoints.length ? (
              <ul className="kompis-web-sales-plan-features">
                {sp.experienceSellerPoints.map((point) => (
                  <li key={point}>
                    <PlanCheckIcon />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        </div>
        {sp.kompisHelp ? <p className="kompis-web-sales-note">{sp.kompisHelp}</p> : null}
      </section>

      <section className="kompis-web-sales-shell sp-section" id="calculator" aria-labelledby="sp-calc">
        <div className="sp-section-head">
          <h2 id="sp-calc">{sp.calculatorTitle}</h2>
          <p>{sp.calculatorSubtitle}</p>
        </div>
        <SalesPartnerCalculator
          labels={sp}
          locale={locale}
          currency={getKompisWebSalesPlanTruth().paidCurrency}
        />
      </section>

      <section className="kompis-web-sales-shell sp-section" id="plans" aria-labelledby="sp-plans">
        <div className="sp-section-head">
          <h2 id="sp-plans">{sp.plansTitle}</h2>
          <p>{sp.plansSubtitle}</p>
        </div>
        <div className="sp-plans-grid">
          {plans.map((plan) => (
            <article
              key={plan.levelKey}
              className={`kompis-web-sales-plan sp-plan${plan.bestChoice ? " kompis-web-sales-plan-featured sp-plan-featured" : ""}`}
            >
              {plan.bestChoice ? <span className="sp-ribbon">{sp.plansBestChoice}</span> : null}
              <div className="sp-plan-body">
                <h3>{LEVEL_LABELS[plan.levelKey] ?? plan.levelKey}</h3>
                <p className="kompis-web-sales-plan-figure">
                  <span className="kompis-web-sales-plan-figure-num">{plan.maxActiveSellers}</span>
                  <span className="kompis-web-sales-plan-figure-unit">
                    {sp.plansFeatureCapacity.replace("{count}", String(plan.maxActiveSellers))}
                  </span>
                </p>
                {plan.monthlyPriceLabel ? (
                  <p className="kompis-web-sales-hint">
                    {plan.monthlyPriceLabel}
                    {sp.plansExVatHint ? ` · ${sp.plansExVatHint}` : ""}
                    {plan.annualPriceLabel
                      ? ` · ${plan.annualPriceLabel} ${sp.plansYearSuffix}`
                      : ""}
                  </p>
                ) : (
                  <p className="kompis-web-sales-hint">{sp.plansPriceUnavailable}</p>
                )}
                <ul className="kompis-web-sales-plan-features">
                  <li>
                    <PlanCheckIcon />
                    <span>{sp.plansFeatureSame}</span>
                  </li>
                  <li>
                    <PlanCheckIcon />
                    <span>{sp.plansFeatureCapacity.replace("{count}", String(plan.maxActiveSellers))}</span>
                  </li>
                </ul>
                <Link
                  href={plan.purchaseUiAllowed ? plan.checkoutHref : labels.hrefs.contact}
                  className={
                    plan.bestChoice
                      ? "kompis-web-sales-primary kompis-web-sales-plan-cta"
                      : "kompis-web-sales-secondary kompis-web-sales-plan-cta"
                  }
                  {...marketingDataAttr("cta_click", `sales_partner_plan_${plan.levelKey}`)}
                >
                  {plan.purchaseUiAllowed ? sp.plansInterestCta : sp.salesContactCta}
                </Link>
                {plan.purchaseUiAllowed ? null : (
                  <p className="kompis-web-sales-hint">{sp.plansUnavailableNote}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" id="faq" aria-labelledby="sp-faq">
        <div className="sp-section-head">
          <h2 id="sp-faq">{sp.faqTitle}</h2>
        </div>
        <div className="sp-faq-grid">
          {sp.faqs.map((item) => (
            <details key={item.q} className="kompis-web-sales-faq-item">
              <summary>
                <span>{item.q}</span>
                <FaqChevron />
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell sp-section" aria-labelledby="sp-trust">
        <div className="sp-section-head">
          <h2 id="sp-trust">{sp.trustTitle}</h2>
          <p>{sp.trustBody}</p>
        </div>
        {sp.trustPoints?.length ? (
          <ul className="sp-trust-points">
            {sp.trustPoints.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        ) : null}
      </section>

      <KompisWebSalesFinalPromo
        labels={{
          title: sp.finalTitle,
          subtitle: sp.finalBody,
          primary: sp.finalCta,
          secondary: sp.salesContactCta,
        }}
        primaryHref="#plans"
        secondaryHref={labels.hrefs.contact}
        analyticsPrefix="sales_partner_final"
      />
    </KompisWebSalesChrome>
  );
}
