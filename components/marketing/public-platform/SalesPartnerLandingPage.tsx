import Link from "next/link";
import PublicPlatformChrome from "@/components/marketing/public-platform/PublicPlatformChrome";
import SalesPartnerCalculator from "@/components/marketing/public-platform/SalesPartnerCalculator";
import type { PublicPlatformLabels } from "@/lib/marketing/public-platform/labels";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import {
  buildPublicSalesPartnerPlanCards,
  publicSalesPartnerInterestHref,
} from "@/lib/marketing/public-platform/plans";

type Props = {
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

export default function SalesPartnerLandingPage({ labels, locale, appName }: Props) {
  const sp = labels.salesPartner;
  const plans = buildPublicSalesPartnerPlanCards();

  return (
    <PublicPlatformChrome labels={labels} locale={locale} appName={appName} active="sales-partner">
      <section className="public-platform-shell public-platform-hero" aria-labelledby="sp-title">
        <p className="public-platform-eyebrow">{sp.eyebrow}</p>
        <h1 id="sp-title">{sp.title}</h1>
        <p>{sp.subtitle}</p>
        <p className="public-platform-note">{sp.distinctFromGrowth}</p>
        <div className="public-platform-cta-row">
          <Link href={labels.hrefs.contact} className="public-platform-primary">
            {sp.primaryCta}
          </Link>
          <a href="#how" className="public-platform-secondary">
            {sp.secondaryCta}
          </a>
        </div>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-network">
        <h2 id="sp-network">{sp.networkTitle}</h2>
        <p className="public-platform-section-lead">{sp.networkBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-benefits">
        <h2 id="sp-benefits">{sp.benefitsTitle}</h2>
        <div className="public-platform-grid">
          <article className="public-platform-card">
            <h3>{sp.benefitReach}</h3>
          </article>
          <article className="public-platform-card">
            <h3>{sp.benefitBrand}</h3>
          </article>
          <article className="public-platform-card">
            <h3>{sp.benefitCommission}</h3>
          </article>
        </div>
        <p className="public-platform-section-lead" style={{ marginTop: 16 }}>
          {sp.benefitCentral}
        </p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-segments">
        <h2 id="sp-segments">{sp.segmentsTitle}</h2>
        <div className="public-platform-grid">
          <article className="public-platform-card">
            <p>{sp.segmentEcommerce}</p>
          </article>
          <article className="public-platform-card">
            <p>{sp.segmentCreators}</p>
          </article>
          <article className="public-platform-card">
            <p>{sp.segmentBusiness}</p>
          </article>
        </div>
        <p className="public-platform-note" style={{ marginTop: 14 }}>
          {sp.shopifyStatus}
        </p>
        <p className="public-platform-note">{sp.tiktokOmittedNote}</p>
      </section>

      <section className="public-platform-shell public-platform-section" id="how" aria-labelledby="sp-how">
        <h2 id="sp-how">{sp.howTitle}</h2>
        <ol className="public-platform-section-lead" style={{ paddingLeft: 18 }}>
          {sp.howSteps.map((step) => (
            <li key={step} style={{ marginBottom: 8 }}>
              {step}
            </li>
          ))}
        </ol>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-exp">
        <h2 id="sp-exp">{sp.experienceTitle}</h2>
        <p className="public-platform-section-lead">{sp.experienceBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-comm">
        <h2 id="sp-comm">{sp.commissionTitle}</h2>
        <p className="public-platform-section-lead">{sp.commissionBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-email">
        <h2 id="sp-email">{sp.emailStudioTitle}</h2>
        <p className="public-platform-section-lead">{sp.emailStudioBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-kompis">
        <h2 id="sp-kompis">{sp.kompisTitle}</h2>
        <p className="public-platform-section-lead">{sp.kompisBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-analytics">
        <h2 id="sp-analytics">{sp.analyticsTitle}</h2>
        <p className="public-platform-section-lead">{sp.analyticsBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" id="calculator" aria-labelledby="sp-calc">
        <h2 id="sp-calc">{sp.calculatorTitle}</h2>
        <p className="public-platform-section-lead">{sp.calculatorSubtitle}</p>
        <div style={{ marginTop: 18 }}>
          <SalesPartnerCalculator labels={sp} locale={locale} />
        </div>
      </section>

      <section className="public-platform-shell public-platform-section" id="plans" aria-labelledby="sp-plans">
        <h2 id="sp-plans">{sp.plansTitle}</h2>
        <p className="public-platform-section-lead">{sp.plansSubtitle}</p>
        <div className="public-platform-grid" style={{ marginTop: 22 }}>
          {plans.map((plan) => (
            <article
              key={plan.levelKey}
              className={`public-platform-plan${plan.bestChoice ? " is-best" : ""}`}
            >
              {plan.bestChoice ? (
                <span className="public-platform-best-badge">{sp.plansBestChoice}</span>
              ) : null}
              <h3>{LEVEL_LABELS[plan.levelKey] ?? plan.levelKey}</h3>
              <p>
                {sp.plansSellers.replace("{count}", String(plan.maxActiveSellers))}
              </p>
              <p className="public-platform-note">{sp.plansPriceUnavailable}</p>
              <p className="public-platform-note">
                {sp.plansExVatHint}: {plan.referencePriceMajorNokExVat}
              </p>
              <Link
                href={publicSalesPartnerInterestHref(plan.levelKey)}
                className="public-platform-primary"
              >
                {sp.plansInterestCta}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="public-platform-shell public-platform-section public-platform-faq" aria-labelledby="sp-faq">
        <h2 id="sp-faq">{sp.faqTitle}</h2>
        {sp.faqs.map((item) => (
          <details key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-trust">
        <h2 id="sp-trust">{sp.trustTitle}</h2>
        <p className="public-platform-section-lead">{sp.trustBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="sp-final">
        <h2 id="sp-final">{sp.finalTitle}</h2>
        <p className="public-platform-section-lead">{sp.finalBody}</p>
        <div className="public-platform-cta-row">
          <Link href={labels.hrefs.contact} className="public-platform-primary">
            {sp.finalCta}
          </Link>
        </div>
      </section>
    </PublicPlatformChrome>
  );
}
