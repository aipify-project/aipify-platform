import Image from "next/image";
import Link from "next/link";
import type { KompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import { kompisWebFreeRegistrationHref } from "@/lib/marketing/kompis-web-sales/plan-cta";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import KompisWebSalesFinalPromo from "./KompisWebSalesFinalPromo";
import KompisWebSalesLocaleSwitcher from "./KompisWebSalesLocaleSwitcher";
import "./kompis-web-sales.css";

const BRAND_MARK = "/website-kompis/dashboard/kompis_mascot_premium_v2.png";

type Props = {
  labels: KompisWebSalesLabels;
  appName: string;
  locale: PublicFooterEnabledLocale;
  children: React.ReactNode;
  /** Content max width; legal pages stay narrow, seller/contact can be wider. */
  contentMaxWidth?: number | string;
  title?: string;
  subtitle?: string;
  /** When false, omit page title block (caller supplies its own hero). */
  showTitle?: boolean;
  /** Extra class on the main content shell. */
  mainClassName?: string;
  /**
   * Mount the shared homepage-style final promo before the footer.
   * Leave false when the page already renders its own final CTA (home, sales-partner landing).
   */
  showFinalPromo?: boolean;
  finalPromoAnalyticsPrefix?: string;
};

/**
 * Shared public sales chrome for Kompis Web surfaces.
 * Same header/footer family as the homepage — never the legacy mega-nav.
 */
export default function KompisWebSalesChrome({
  labels,
  appName,
  locale,
  children,
  contentMaxWidth = 760,
  title,
  subtitle,
  showTitle = true,
  mainClassName,
  showFinalPromo = false,
  finalPromoAnalyticsPrefix = "public_chrome_final",
}: Props) {
  const maxWidth =
    typeof contentMaxWidth === "number" ? `${contentMaxWidth}px` : contentMaxWidth;

  return (
    <div className="kompis-web-sales">
      <header className="kompis-web-sales-nav">
        <div className="kompis-web-sales-shell kompis-web-sales-nav-inner">
          <Link href={labels.hrefs.home} className="kompis-web-sales-brand" aria-label={appName}>
            <Image src={BRAND_MARK} alt="" width={40} height={40} priority />
            <span>{appName}</span>
          </Link>
          <nav className="kompis-web-sales-nav-links" aria-label={labels.footer.product}>
            <Link href={`${labels.hrefs.home}#product`}>{labels.nav.product}</Link>
            <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
            <Link href={`${labels.hrefs.home}#how`}>{labels.nav.how}</Link>
            <Link href={`${labels.hrefs.home}#pricing`}>{labels.nav.pricing}</Link>
            <Link href={labels.hrefs.faq}>{labels.nav.faq}</Link>
            <Link href={labels.hrefs.becomeSeller}>{labels.nav.becomeSeller}</Link>
          </nav>
          <div className="kompis-web-sales-nav-actions">
            <KompisWebSalesLocaleSwitcher
              locale={locale}
              languageMenuLabel={labels.nav.languageMenu}
              languageSwitchFailed={labels.nav.languageSwitchFailed}
            />
            <Link href={labels.hrefs.login} className="kompis-web-sales-secondary">
              {labels.nav.login}
            </Link>
            <Link
              href={kompisWebFreeRegistrationHref(labels.hrefs.start)}
              className="kompis-web-sales-primary"
              {...marketingDataAttr("cta_click", "kompis_web_sales_chrome_start_free")}
            >
              {labels.nav.startFree}
            </Link>
          </div>
        </div>
        <div className="kompis-web-sales-shell kompis-web-sales-mobile-nav" aria-label={labels.footer.product}>
          <Link href={`${labels.hrefs.home}#product`}>{labels.nav.product}</Link>
          <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
          <Link href={`${labels.hrefs.home}#how`}>{labels.nav.how}</Link>
          <Link href={`${labels.hrefs.home}#pricing`}>{labels.nav.pricing}</Link>
          <Link href={labels.hrefs.faq}>{labels.nav.faq}</Link>
          <Link href={labels.hrefs.becomeSeller}>{labels.nav.becomeSeller}</Link>
        </div>
      </header>

      <main
        className={mainClassName ?? "kompis-web-sales-shell"}
        style={
          mainClassName
            ? undefined
            : { paddingBlock: "40px 64px", maxWidth, width: "100%", marginInline: "auto" }
        }
      >
        {showTitle && title ? (
          <>
            <p className="kompis-web-sales-eyebrow">{appName}</p>
            <h1
              className="kompis-web-sales-display"
              style={{ fontSize: "clamp(1.75rem, 3vw, 2.35rem)" }}
            >
              {title}
            </h1>
            {subtitle ? <p className="kompis-web-sales-lead">{subtitle}</p> : null}
            <div style={{ marginTop: 28 }}>{children}</div>
          </>
        ) : (
          children
        )}
      </main>

      {showFinalPromo ? (
        <KompisWebSalesFinalPromo
          labels={labels.finalCta}
          primaryHref={kompisWebFreeRegistrationHref(labels.hrefs.start)}
          secondaryHref={labels.hrefs.contact}
          analyticsPrefix={finalPromoAnalyticsPrefix}
        />
      ) : null}

      <footer className="kompis-web-sales-footer">
        <div className="kompis-web-sales-shell kompis-web-sales-footer-inner">
          <Link href={labels.hrefs.home} className="kompis-web-sales-brand">
            <Image src={BRAND_MARK} alt="" width={32} height={32} />
            <span>{labels.footer.tagline}</span>
          </Link>
          <nav className="kompis-web-sales-footer-links" aria-label={labels.footer.home}>
            <Link href={`${labels.hrefs.home}#product`}>{labels.footer.product}</Link>
            <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
            <Link href={`${labels.hrefs.home}#how`}>{labels.footer.how}</Link>
            <Link href={`${labels.hrefs.home}#pricing`}>{labels.footer.pricing}</Link>
            <Link href={labels.hrefs.faq}>{labels.footer.faq}</Link>
            <Link href={labels.hrefs.contact}>{labels.footer.contact}</Link>
            <Link
              href={labels.hrefs.becomeSeller}
              {...marketingDataAttr("cta_click", "kompis_web_sales_chrome_become_seller")}
            >
              {labels.footer.becomeSeller}
            </Link>
            <Link href={labels.hrefs.privacy}>{labels.footer.privacy}</Link>
            <Link href={labels.hrefs.terms}>{labels.footer.terms}</Link>
            <Link href={labels.hrefs.cookies}>{labels.footer.cookies}</Link>
            <Link href={labels.hrefs.subscription}>{labels.footer.subscriptionPolicy}</Link>
            <Link href={labels.hrefs.dpa}>{labels.footer.dpa}</Link>
            <Link href={labels.hrefs.home}>{labels.footer.home}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
