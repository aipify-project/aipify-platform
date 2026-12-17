import Link from "next/link";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { CatalogAvailabilityBadge } from "./CatalogAvailabilityBadge";
import { ProductStoreMedia } from "./ProductStoreMedia";
import { ProductStorePlans } from "./ProductStorePlans";
import type { CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import {
  catalogHref, type StoreProductTab,
} from "@/lib/app-portal/customer-catalog/presentation";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import {
  resolveCatalogProductBenefits, resolveCatalogProductDescription, resolveCatalogProductTitle, resolveDependencyProductLabel,
} from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import {
  STORE_DETAIL_HERO_GRID_CLASS,
  STORE_FEATURE_GRID_CLASS,
  STORE_MEDIA_ASPECT_CLASS,
} from "@/lib/app-portal/customer-catalog/store-geometry";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS, resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";
import type { AipifyIconDefinition } from "@/lib/design/icons/types";

type Props = {
  product: CatalogProduct;
  category: string;
  interval: CatalogInterval | null;
  /** Kept for deep-link scroll compatibility (`?tab=pricing` → #plans). */
  tab: StoreProductTab;
  labels: CustomerCatalogLabels;
  locale: string;
  licenseStatus?: string | null;
  /** Seller catalog context — shared presentation without customer purchase CTAs. */
  sellerView?: boolean;
};

const linkClass = `inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${AppPremiumShell.focusRing}`;

function benefitIconForText(raw: string): AipifyIconDefinition {
  const text = raw.toLowerCase();
  if (/domain|domen|nettsted|website|site|globe/.test(text)) return AIPIFY_APP_ICONS["nav.domains"];
  if (/ansatt|employee|seat|sete|team|rolle|role|onboard/.test(text)) return AIPIFY_APP_ICONS["nav.team"];
  if (/provisjon|commission|settlement|oppgjør/.test(text)) return AIPIFY_APP_ICONS["sales.commission"];
  if (/lenke|link|referral|henvisning/.test(text)) return AIPIFY_APP_ICONS["sales.referral"];
  if (/statistikk|analytics|rapport|report/.test(text)) return AIPIFY_APP_ICONS["sales.analytics"];
  if (/rekrut|seller|selger|lead/.test(text)) return AIPIFY_APP_ICONS["sales.leads"];
  if (/marked|marketing|tema|theme|design|merkevare|brand/.test(text)) return AIPIFY_APP_ICONS["comm.marketing"];
  if (/melding|message|chat|besøk|visitor|svar|answer/.test(text)) return AIPIFY_APP_ICONS["comm.messages"];
  if (/faq|kunnskap|knowledge|rutine|document|dokument|prosedyre/.test(text)) {
    return AIPIFY_APP_ICONS["nav.knowledge"];
  }
  if (/lagring|storage|gb/.test(text)) return AIPIFY_PRODUCT_ICONS["product.storage"] ?? AIPIFY_APP_ICONS["nav.domains"];
  if (/kalender|calendar|åpningstid|opening hour/.test(text)) {
    return AIPIFY_APP_ICONS["nav.calendar"];
  }
  if (/bookbar|bookable|ressurs|resource|kapasitet|capacity band/.test(text)) {
    return AIPIFY_APP_ICONS["action.select"];
  }
  if (/reservasjon|reservation|avtale|appointment|opphold|stay/.test(text)) {
    return AIPIFY_PRODUCT_ICONS["product.booking"];
  }
  if (/booking/.test(text)) return AIPIFY_PRODUCT_ICONS["product.booking"];
  if (/utleie|rental|lease|objekt/.test(text)) {
    return AIPIFY_PRODUCT_ICONS["product.rental"];
  }
  if (/betaling|payment|commission|transaksjon/.test(text)) {
    return AIPIFY_APP_ICONS["sales.commission"];
  }
  if (/sikker|security|trust|tillit/.test(text)) return AIPIFY_APP_ICONS["nav.security"];
  return AIPIFY_APP_ICONS["action.select"];
}

function splitBenefit(raw: string): { title: string; body: string | null } {
  const value = raw.trim();
  const em = value.split(/\s+[—–-]\s+/);
  if (em.length >= 2) {
    return { title: em[0]!.trim(), body: em.slice(1).join(" — ").trim() || null };
  }
  const colon = value.indexOf(": ");
  if (colon > 0 && colon < 48) {
    return { title: value.slice(0, colon).trim(), body: value.slice(colon + 2).trim() || null };
  }
  return { title: value, body: null };
}

function gettingStartedLinks(
  product: CatalogProduct,
  labels: CustomerCatalogLabels,
): Array<{ href: string; label: string }> {
  const id = product.id;
  const links: Array<{ href: string; label: string }> = [];
  if (id === "website_kompis" || id === "kompis_web") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisWebDashboard, label: labels.kompisWebTitle });
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisWebFaq, label: labels.kompisWebTitle });
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisWebConnection, label: labels.extraDomainTitle });
  } else if (id === "kompis_bedrift") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisBedriftDashboard, label: labels.kompisBedriftTitle });
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees, label: labels.extraEmployeeTitle });
  } else if (id === "sales_partner") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.salesPartnerOverview, label: labels.salesPartnerTitle });
  } else if (id === "design_pack") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisWebDesignStudio, label: labels.designPackTitle });
  } else if (id === "kompis_web_extra_domain" || id === "extra_domain") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisWebConnection, label: labels.extraDomainTitle });
  } else if (id === "kompis_bedrift_extra_employee" || id === "extra_employee") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisBedriftEmployees, label: labels.extraEmployeeTitle });
  } else if (id === "faq_space_pack") {
    links.push({ href: FOUNDATION_NAV_BINDINGS.kompisWebFaq, label: labels.faqSpacePackTitle });
  }
  return links;
}

/**
 * Single professional sales page per product.
 * Geometry contract: 55/45 hero, 2.15:1 media, 3-col features, equal-width plans.
 */
export function ProductStoreDetails({
  product,
  category,
  interval,
  tab,
  labels,
  locale,
  licenseStatus = null,
  sellerView = false,
}: Props) {
  const title = resolveCatalogProductTitle(product, labels);
  const description = resolveCatalogProductDescription(product, labels, locale);
  const benefits = [...new Set(resolveCatalogProductBenefits(product, labels, locale))].slice(0, 9);
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));
  const paragraphs = (description ?? "")
    .split(/\n\n+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const startLinks = sellerView ? [] : gettingStartedLinks(product, labels);
  const backHref = sellerView
    ? "/app/sales-partner/products"
    : catalogHref({ category, interval });
  const backLabel = sellerView ? labels.backToSellerProducts : labels.backToStore;

  return (
    <div
      className="space-y-6"
      data-product-store-details
      data-product-store-sales-page="v1"
      data-seller-view={sellerView ? "true" : undefined}
    >
      <Link href={backHref} className={`${linkClass} -ml-3 text-[var(--app-primary)]`}>
        <AipifyIcon icon={AIPIFY_APP_ICONS["action.back"]} size={16} /> {backLabel}
      </Link>

      <section className={STORE_DETAIL_HERO_GRID_CLASS}>
        <div className="min-w-0 space-y-4 self-center">
          <div className="flex flex-wrap items-center gap-3">
            <AipifyIconTile icon={icon} variant="large" size={32} />
            <div className="min-w-0 space-y-1">
              <h1 className="break-words font-semibold tracking-tight text-[var(--app-text)]" style={{ fontSize: 26 }}>
                {title}
              </h1>
              <CatalogAvailabilityBadge product={product} labels={labels} licenseStatus={licenseStatus} />
            </div>
          </div>
          {product.state === "active" && product.openHref ? (
            <Link
              href={product.openHref}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 text-sm font-semibold text-white ${AppPremiumShell.focusRing}`}
            >
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.open"]} size={16} />
              {labels.openProduct}
            </Link>
          ) : null}
          {paragraphs.length > 0 ? (
            <div className="max-w-prose space-y-3">
              {paragraphs.slice(0, 2).map((paragraph) => (
                <p key={paragraph.slice(0, 48)} className="break-words text-[var(--app-text-muted)]" style={{ fontSize: 16, lineHeight: 1.6 }}>
                  {paragraph}
                </p>
              ))}
            </div>
          ) : null}
        </div>
        <ProductStoreMedia product={product} className={`${STORE_MEDIA_ASPECT_CLASS} max-h-[320px] rounded-xl`} />
      </section>

      {benefits.length > 0 ? (
        <section aria-labelledby="product-benefits-heading" className="space-y-4 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-6">
          <h2 id="product-benefits-heading" className="font-semibold" style={{ fontSize: 20 }}>{labels.includedHeading}</h2>
          <ul className={STORE_FEATURE_GRID_CLASS}>
            {benefits.map((benefit) => {
              const parts = splitBenefit(benefit);
              const benefitIcon = benefitIconForText(benefit);
              return (
                <li key={benefit} className="flex min-w-0 items-start gap-3 rounded-xl border border-[var(--app-border)] p-4">
                  <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE]">
                    <AipifyIcon icon={benefitIcon} size={16} />
                  </span>
                  <div className="min-w-0 space-y-1">
                    <p className="break-words font-semibold text-[var(--app-text)]" style={{ fontSize: 15 }}>{parts.title}</p>
                    {parts.body ? (
                      <p className="break-words leading-relaxed text-[var(--app-text-muted)]" style={{ fontSize: 14 }}>{parts.body}</p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
          {product.dependsOnProductKeys.length > 0 ? (
            <p className="text-sm text-[var(--app-text-muted)]">
              {labels.requiresProduct}:{" "}
              {product.dependsOnProductKeys.map((key) => resolveDependencyProductLabel(key, labels)).join(", ")}
            </p>
          ) : null}
        </section>
      ) : null}

      <section
        id="plans"
        aria-labelledby="product-plans-heading"
        className="scroll-mt-24 space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-6"
        data-focus-tab={tab === "pricing" ? "pricing" : undefined}
      >
        <h2 id="product-plans-heading" className="font-semibold" style={{ fontSize: 20 }}>{labels.pricingHeading}</h2>
        <ProductStorePlans
          key={product.id}
          product={product}
          title={title}
          description={description}
          labels={labels}
          locale={locale}
          initialInterval={interval}
          sellerView={sellerView}
        />
      </section>

      {startLinks.length > 0 ? (
        <section aria-labelledby="product-getting-started" className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-6">
          <h2 id="product-getting-started" className="font-semibold" style={{ fontSize: 20 }}>
            {labels.gettingStartedHeading}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {startLinks.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={`${linkClass} border border-[var(--app-border)] bg-[var(--app-soft-surface)]`}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
