import Image from "next/image";
import Link from "next/link";
import KompisWebSalesChrome from "@/components/marketing/kompis-web-sales/KompisWebSalesChrome";
import SalesPartnerCalculator from "@/components/marketing/public-platform/SalesPartnerCalculator";
import type { KompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import type { PublicPlatformLabels } from "@/lib/marketing/public-platform/labels";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import {
  buildPublicSalesPartnerPlanCards,
  publicSalesPartnerInterestHref,
} from "@/lib/marketing/public-platform/plans";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import "@/components/marketing/kompis-web-sales/kompis-web-sales.css";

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

const SP_VISUAL = "/brand/sales-partner-product-visual.png";
const HERO_GLOW = "/website-kompis/dashboard/kompis_hero_glow_premium_v2.png";

const SEGMENT_ICONS = [
  <path key="e" d="M4 7h16v12H4V7Zm2 2v8h12V9H6Zm3-5h6v2H9V4Z" fill="currentColor" />,
  <path key="c" d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 10c4.4 0 8 2.2 8 5v1H4v-1c0-2.8 3.6-5 8-5Z" fill="currentColor" />,
  <path key="b" d="M3 19V9l9-5 9 5v10H3Zm2-2h14v-7.2L12 6.2 5 9.8V17Z" fill="currentColor" />,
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

export default function SalesPartnerLandingPage({ chromeLabels, labels, locale, appName }: Props) {
  const sp = labels.salesPartner;
  const plans = buildPublicSalesPartnerPlanCards();
  const segments = [sp.segmentEcommerce, sp.segmentCreators, sp.segmentBusiness];
  const benefits = [sp.benefitReach, sp.benefitBrand, sp.benefitCommission, sp.benefitCentral];
  const demoCards = [
    { title: sp.experienceTitle, body: sp.experienceBody },
    { title: sp.commissionTitle, body: sp.commissionBody },
    { title: sp.emailStudioTitle, body: sp.emailStudioBody },
    { title: sp.kompisTitle, body: sp.kompisBody },
    { title: sp.analyticsTitle, body: sp.analyticsBody },
    { title: sp.networkTitle, body: sp.networkBody },
  ];

  return (
    <KompisWebSalesChrome
      labels={chromeLabels}
      locale={locale}
      appName={appName}
      showTitle={false}
      mainClassName=" "
    >
      <section className="kompis-web-sales-shell kompis-web-sales-hero" aria-labelledby="sp-title">
        <div className="kompis-web-sales-hero-copy">
          <p className="kompis-web-sales-eyebrow">{sp.eyebrow}</p>
          <h1 id="sp-title" className="kompis-web-sales-display">
            {sp.title}
          </h1>
          <p className="kompis-web-sales-lead">{sp.subtitle}</p>
          <p className="kompis-web-sales-note">{sp.distinctFromGrowth}</p>
          <div className="kompis-web-sales-cta-row">
            <Link
              href={labels.hrefs.contact}
              className="kompis-web-sales-primary"
              {...marketingDataAttr("cta_click", "sales_partner_hero_interest")}
            >
              {sp.primaryCta}
            </Link>
            <a href="#how" className="kompis-web-sales-cta-quiet">
              {sp.secondaryCta}
            </a>
          </div>
        </div>

        <div className="kompis-web-sales-mascot-stage">
          <div className="kompis-web-sales-mascot-glow" aria-hidden="true" />
          <Image
            src={HERO_GLOW}
            alt=""
            width={520}
            height={292}
            className="kompis-web-sales-mascot-glow-img"
            priority
          />
          <Image
            className="kompis-web-sales-mascot"
            src={SP_VISUAL}
            alt=""
            width={420}
            height={320}
            priority
            style={{ objectFit: "contain" }}
          />
        </div>
      </section>

      <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sp-segments">
        <div className="kompis-web-sales-demo-intro">
          <h2 id="sp-segments" className="kompis-web-sales-section-title">
            {sp.segmentsTitle}
          </h2>
        </div>
        <div className="kompis-web-sales-feature-strip">
          {segments.map((body, index) => (
            <article key={body} className="kompis-web-sales-feature-item">
              <span className="kompis-web-sales-feature-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24">{SEGMENT_ICONS[index]}</svg>
              </span>
              <span>{body}</span>
            </article>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sp-benefits">
        <div className="kompis-web-sales-demo-intro">
          <h2 id="sp-benefits" className="kompis-web-sales-section-title">
            {sp.benefitsTitle}
          </h2>
        </div>
        <div className="kompis-web-sales-how-grid">
          {benefits.map((text) => (
            <article key={text} className="kompis-web-sales-how-card">
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sp-integrations">
        <div className="kompis-web-sales-demo-intro">
          <h2 id="sp-integrations" className="kompis-web-sales-section-title">
            {sp.integrationsTitle}
          </h2>
          <p className="kompis-web-sales-section-lead">{sp.shopifyStatus}</p>
          <p className="kompis-web-sales-note">{sp.tiktokOmittedNote}</p>
        </div>
      </section>

      <section
        className="kompis-web-sales-shell kompis-web-sales-section"
        id="how"
        aria-labelledby="sp-how"
      >
        <div className="kompis-web-sales-how">
          <div className="kompis-web-sales-how-copy">
            <h2 id="sp-how">{sp.howTitle}</h2>
          </div>
          <div className="kompis-web-sales-how-grid">
            {sp.howSteps.map((step, index) => (
              <article key={step} className="kompis-web-sales-how-card">
                <div className="kompis-web-sales-how-card-top">
                  <span className="kompis-web-sales-step-index">{index + 1}</span>
                </div>
                <p>{step}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sp-demo">
        <div className="kompis-web-sales-demo-intro">
          <h2 id="sp-demo" className="kompis-web-sales-section-title">
            {sp.experienceTitle}
          </h2>
          <span className="kompis-web-sales-badge">{sp.illustrationBadge}</span>
        </div>
        <div className="kompis-web-sales-demo-grid">
          {demoCards.map((card) => (
            <article key={card.title} className="kompis-web-sales-demo-card">
              <h3>{card.title}</h3>
              <p className="kompis-web-sales-section-lead">{card.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className="kompis-web-sales-shell kompis-web-sales-section"
        id="calculator"
        aria-labelledby="sp-calc"
      >
        <div className="kompis-web-sales-demo-intro">
          <h2 id="sp-calc" className="kompis-web-sales-section-title">
            {sp.calculatorTitle}
          </h2>
          <p className="kompis-web-sales-section-lead">{sp.calculatorSubtitle}</p>
        </div>
        <SalesPartnerCalculator labels={sp} locale={locale} />
      </section>

      <section
        className="kompis-web-sales-shell kompis-web-sales-section"
        id="plans"
        aria-labelledby="sp-plans"
      >
        <div className="kompis-web-sales-pricing">
          <div className="kompis-web-sales-pricing-copy">
            <h2 id="sp-plans">{sp.plansTitle}</h2>
            <p className="kompis-web-sales-pricing-lead">{sp.plansSubtitle}</p>
            <p className="kompis-web-sales-note">{sp.plansPriceUnavailable}</p>
          </div>
          <div className="kompis-web-sales-plans">
            {plans.map((plan) => (
              <article
                key={plan.levelKey}
                className={
                  plan.bestChoice
                    ? "kompis-web-sales-plan kompis-web-sales-plan-featured"
                    : "kompis-web-sales-plan kompis-web-sales-plan-standard"
                }
              >
                {plan.bestChoice ? (
                  <span className="kompis-web-sales-plan-badge">{sp.plansBestChoice}</span>
                ) : (
                  <span className="kompis-web-sales-plan-tagline">
                    {LEVEL_LABELS[plan.levelKey] ?? plan.levelKey}
                  </span>
                )}
                <h3>{LEVEL_LABELS[plan.levelKey] ?? plan.levelKey}</h3>
                <p className="kompis-web-sales-plan-figure">
                  <span className="kompis-web-sales-plan-figure-num">{plan.maxActiveSellers}</span>
                  <span className="kompis-web-sales-plan-figure-unit">
                    {sp.plansSellers.replace("{count}", "").trim() || "sellers"}
                  </span>
                </p>
                <p className="kompis-web-sales-hint">
                  {sp.plansExVatHint}: {plan.referencePriceMajorNokExVat}
                </p>
                <ul className="kompis-web-sales-plan-features">
                  <li>
                    <PlanCheckIcon />
                    <span>{sp.plansSellers.replace("{count}", String(plan.maxActiveSellers))}</span>
                  </li>
                  <li>
                    <PlanCheckIcon />
                    <span>{sp.plansPriceUnavailable}</span>
                  </li>
                </ul>
                <Link
                  href={publicSalesPartnerInterestHref(plan.levelKey)}
                  className={
                    plan.bestChoice
                      ? "kompis-web-sales-primary kompis-web-sales-plan-cta"
                      : "kompis-web-sales-secondary kompis-web-sales-plan-cta"
                  }
                  {...marketingDataAttr("cta_click", `sales_partner_plan_${plan.levelKey}`)}
                >
                  {sp.plansInterestCta}
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        className="kompis-web-sales-shell kompis-web-sales-section"
        id="faq"
        aria-labelledby="sp-faq"
      >
        <h2 id="sp-faq" className="kompis-web-sales-section-title">
          {sp.faqTitle}
        </h2>
        <div className="kompis-web-sales-faq-grid" style={{ marginTop: 18 }}>
          {sp.faqs.map((item) => (
            <details key={item.q} className="kompis-web-sales-faq-item">
              <summary>
                <span>{item.q}</span>
              </summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sp-trust">
        <h2 id="sp-trust" className="kompis-web-sales-section-title">
          {sp.trustTitle}
        </h2>
        <p className="kompis-web-sales-section-lead">{sp.trustBody}</p>
      </section>

      <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sp-final">
        <div className="kompis-web-sales-final">
          <h2 id="sp-final">{sp.finalTitle}</h2>
          <p>{sp.finalBody}</p>
          <div className="kompis-web-sales-cta-row">
            <Link
              href={labels.hrefs.contact}
              className="kompis-web-sales-primary"
              {...marketingDataAttr("cta_click", "sales_partner_final_interest")}
            >
              {sp.finalCta}
            </Link>
          </div>
        </div>
      </section>
    </KompisWebSalesChrome>
  );
}
