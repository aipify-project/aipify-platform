import Link from "next/link";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductStoreMedia } from "./ProductStoreMedia";
import { ProductStorePlans } from "./ProductStorePlans";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import type { CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import {
  catalogHref, catalogProductStatus, type StoreProductTab,
} from "@/lib/app-portal/customer-catalog/presentation";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import {
  resolveCatalogProductBenefits, resolveCatalogProductDescription, resolveCatalogProductTitle, resolveDependencyProductLabel,
} from "@/lib/app-portal/customer-catalog/resolve-product-copy";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS, resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";

type Props = {
  product: CatalogProduct;
  category: string;
  interval: CatalogInterval | null;
  /** Kept for deep-link scroll compatibility (`?tab=pricing` → #plans). */
  tab: StoreProductTab;
  labels: CustomerCatalogLabels;
  locale: string;
};

const linkClass = `inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${AppPremiumShell.focusRing}`;

/**
 * Single professional sales page per product.
 * No sparse multi-tab panels — overview, features, plans, help on one page.
 */
export function ProductStoreDetails({ product, category, interval, tab, labels, locale }: Props) {
  const title = resolveCatalogProductTitle(product, labels);
  const description = resolveCatalogProductDescription(product, labels, locale);
  const benefits = [...new Set(resolveCatalogProductBenefits(product, labels, locale))];
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));
  const pricingHref = `${catalogHref({ category, interval, product: product.id })}#plans`;
  const faqEntries = [
    { q: labels.faqPurchaseQ, a: labels.faqPurchaseA },
    { q: labels.faqSupportQ, a: labels.faqSupportA },
  ].filter((entry) => entry.q.trim() && entry.a.trim());

  return (
    <div className="space-y-6" data-product-store-details data-product-store-sales-page="v1">
      <Link href={catalogHref({ category, interval })} className={`${linkClass} -ml-3 text-[var(--app-primary)]`}>
        <AipifyIcon icon={AIPIFY_APP_ICONS["action.back"]} size={16} /> {labels.backToStore}
      </Link>

      <section className="grid gap-5 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        <div className="min-w-0 space-y-4 self-center">
          <div className="flex flex-wrap items-center gap-3">
            <AipifyIconTile icon={icon} variant="large" size={28} />
            <div className="min-w-0 space-y-1">
              <h1 className="break-words text-2xl font-semibold tracking-tight text-[var(--app-text)] sm:text-[1.75rem]">
                {title}
              </h1>
              <AipifyStatusBadge {...catalogProductStatus(product, labels)} />
            </div>
          </div>
          {description ? (
            <p className="max-w-prose break-words text-base leading-relaxed text-[var(--app-text-muted)]">
              {description}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {product.openHref ? (
              <Link href={product.openHref} className={`${linkClass} bg-[var(--app-primary)] text-white`}>
                <AipifyIcon icon={AIPIFY_APP_ICONS["action.manage"]} size={16} /> {labels.manageProduct}
              </Link>
            ) : (
              <a href="#plans" className={`${linkClass} bg-[var(--app-primary)] text-white`}>
                <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} /> {labels.selectPlan}
              </a>
            )}
            {product.openHref ? (
              <a href="#plans" className={`${linkClass} border border-[var(--app-border)]`}>
                <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.upgrade"]} size={16} /> {labels.pricingHeading}
              </a>
            ) : null}
          </div>
        </div>
        <ProductStoreMedia product={product} className="aspect-video max-h-[280px] rounded-xl" />
      </section>

      {benefits.length > 0 ? (
        <section aria-labelledby="product-benefits-heading" className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6">
          <h2 id="product-benefits-heading" className="text-lg font-semibold">{labels.includedHeading}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.slice(0, 9).map((benefit) => (
              <li key={benefit} className="flex min-w-0 items-start gap-2 rounded-xl border border-[var(--app-border)] p-4">
                <AipifyIcon icon={AIPIFY_APP_ICONS["action.select"]} size={16} tone="success" className="mt-0.5" />
                <span className="min-w-0 break-words text-sm">{benefit}</span>
              </li>
            ))}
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
        className="scroll-mt-24 space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6"
        data-focus-tab={tab === "pricing" ? "pricing" : undefined}
      >
        <h2 id="product-plans-heading" className="text-lg font-semibold">{labels.pricingHeading}</h2>
        <ProductStorePlans
          key={product.id}
          product={product}
          title={title}
          description={description}
          labels={labels}
          locale={locale}
          initialInterval={interval}
        />
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <AipifyIcon icon={AIPIFY_APP_ICONS["system.integrations"]} size={16} />
            {labels.integrations}
          </h2>
          <p className="mt-2 text-sm text-[var(--app-text-muted)]">{labels.integrationsBody}</p>
          <Link href={FOUNDATION_NAV_BINDINGS.accountIntegrations} className={`${linkClass} mt-3 border border-[var(--app-border)]`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["system.integrations"]} size={16} /> {labels.integrations}
          </Link>
        </div>
        <div className="rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <AipifyIcon icon={AIPIFY_APP_ICONS["nav.security"]} size={16} />
            {labels.security}
          </h2>
          <p className="mt-2 text-sm text-[var(--app-text-muted)]">{labels.securityBody}</p>
          <Link href="/security" className={`${linkClass} mt-3 border border-[var(--app-border)]`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["nav.security"]} size={16} /> {labels.security}
          </Link>
        </div>
      </section>

      <section aria-labelledby="product-faq-heading" className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6">
        <h2 id="product-faq-heading" className="text-lg font-semibold">{labels.faq}</h2>
        <p className="text-sm text-[var(--app-text-muted)]">{labels.faqIntro}</p>
        {faqEntries.length > 0 ? (
          <dl className="space-y-3">
            {faqEntries.map((entry) => (
              <div key={entry.q} className="rounded-xl border border-[var(--app-border)] p-4">
                <dt className="text-sm font-semibold">{entry.q}</dt>
                <dd className="mt-1 text-sm text-[var(--app-text-muted)]">{entry.a}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href={FOUNDATION_NAV_BINDINGS.supportTickets} className={`${linkClass} border border-[var(--app-border)]`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["comm.support"]} size={16} /> {labels.askKompis}
          </Link>
          <Link href={pricingHref} className={`${linkClass} border border-[var(--app-border)]`}>
            <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} /> {labels.selectPlan}
          </Link>
        </div>
      </section>
    </div>
  );
}
