import Link from "next/link";
import PublicPlatformChrome from "@/components/marketing/public-platform/PublicPlatformChrome";
import type { PublicPlatformLabels } from "@/lib/marketing/public-platform/labels";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";

type Props = {
  labels: PublicPlatformLabels;
  locale: PublicFooterEnabledLocale;
  appName: string;
};

export default function PublicPlatformHome({ labels, locale, appName }: Props) {
  const home = labels.home;
  return (
    <PublicPlatformChrome labels={labels} locale={locale} appName={appName} active="home">
      <section className="public-platform-shell public-platform-hero" aria-labelledby="pp-home-title">
        <p className="public-platform-eyebrow">{home.eyebrow}</p>
        <h1 id="pp-home-title">{home.title}</h1>
        <p>{home.subtitle}</p>
        <div className="public-platform-cta-row">
          <Link href={labels.hrefs.salesPartner} className="public-platform-primary">
            {home.primaryCta}
          </Link>
          <Link href={labels.hrefs.buddyWeb} className="public-platform-secondary">
            {home.secondaryCta}
          </Link>
        </div>
      </section>

      <section className="public-platform-shell public-platform-section" id="products" aria-labelledby="pp-products-title">
        <h2 id="pp-products-title">{home.productsTitle}</h2>
        <p className="public-platform-section-lead">{home.productsSubtitle}</p>
        <div className="public-platform-grid">
          <article className="public-platform-card">
            <h3>{home.buddyWebName}</h3>
            <p>{home.buddyWebBody}</p>
            <Link href={labels.hrefs.buddyWeb}>{home.buddyWebCta}</Link>
          </article>
          <article className="public-platform-card">
            <h3>{home.salesPartnerName}</h3>
            <p>{home.salesPartnerBody}</p>
            <Link href={labels.hrefs.salesPartner}>{home.salesPartnerCta}</Link>
          </article>
          <article className="public-platform-card">
            <h3>{home.growthName}</h3>
            <p>{home.growthBody}</p>
            <Link href={labels.hrefs.growthPartners}>{home.growthCta}</Link>
          </article>
        </div>
      </section>

      <section className="public-platform-shell public-platform-section" id="how" aria-labelledby="pp-how-title">
        <h2 id="pp-how-title">{home.howTitle}</h2>
        <p className="public-platform-section-lead">{home.howBody}</p>
      </section>

      <section className="public-platform-shell public-platform-section" aria-labelledby="pp-trust-title">
        <h2 id="pp-trust-title">{home.trustTitle}</h2>
        <p className="public-platform-section-lead">{home.trustBody}</p>
      </section>
    </PublicPlatformChrome>
  );
}
