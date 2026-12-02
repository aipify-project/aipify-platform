import Link from "next/link";
import { AppSectionTabs } from "@/components/app/design/AppSectionTabs";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductStoreMedia } from "./ProductStoreMedia";
import { ProductStorePlans } from "./ProductStorePlans";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import type { CatalogInterval, CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import {
  catalogHref, catalogProductStatus, STORE_PRODUCT_TABS, type StoreProductTab,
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
  tab: StoreProductTab;
  labels: CustomerCatalogLabels;
  locale: string;
};

const linkClass = `inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold ${AppPremiumShell.focusRing}`;

export function ProductStoreDetails({ product, category, interval, tab, labels, locale }: Props) {
  const title = resolveCatalogProductTitle(product, labels);
  const description = resolveCatalogProductDescription(product, labels, locale);
  const benefits = [...new Set(resolveCatalogProductBenefits(product, labels, locale))];
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));
  const detailsHref = (next: StoreProductTab) => catalogHref({ category, interval, product: product.id, tab: next });
  const tabs = {
    overview: { label: labels.overview, icon: AIPIFY_APP_ICONS["nav.dashboard"] },
    features: { label: labels.includedHeading, icon: AIPIFY_PRODUCT_ICONS["product.modules"] },
    pricing: { label: labels.pricingHeading, icon: AIPIFY_APP_ICONS["sales.payment"] },
    integrations: { label: labels.integrations, icon: AIPIFY_APP_ICONS["system.integrations"] },
    security: { label: labels.security, icon: AIPIFY_APP_ICONS["nav.security"] },
    faq: { label: labels.faq, icon: AIPIFY_APP_ICONS["nav.help"] },
  };

  return (
    <div className="space-y-6" data-product-store-details>
      <Link href={catalogHref({ category, interval })} className={`${linkClass} -ml-3 text-[var(--app-primary)]`}>
        <AipifyIcon icon={AIPIFY_APP_ICONS["action.back"]} size={16} /> {labels.backToStore}
      </Link>
      <section className="grid gap-5 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        <div className="min-w-0 space-y-3 self-center">
          <div className="flex flex-wrap items-center gap-3">
            <AipifyIconTile icon={icon} variant="large" size={32} />
            <AipifyStatusBadge {...catalogProductStatus(product, labels)} />
          </div>
          {description ? <p className="max-w-prose break-words text-base text-[var(--app-text-muted)]">{description}</p> : null}
          {product.openHref ? (
            <Link href={product.openHref} className={`${linkClass} bg-[var(--app-primary)] text-white`}>
              <AipifyIcon icon={AIPIFY_APP_ICONS["action.manage"]} size={16} /> {labels.manageProduct}
            </Link>
          ) : tab !== "pricing" ? (
            <Link href={detailsHref("pricing")} className={`${linkClass} border border-[var(--app-border)]`}>
              <AipifyIcon icon={AIPIFY_PRODUCT_ICONS["product.store"]} size={16} /> {labels.pricingHeading}
            </Link>
          ) : null}
        </div>
        <ProductStoreMedia product={product} className="aspect-video max-h-[280px] rounded-xl" />
      </section>
      <AppSectionTabs appearance="outline" ariaLabel={labels.productInfo} activeKey={tab}
        items={STORE_PRODUCT_TABS.map((id) => ({
          key: id,
          href: detailsHref(id),
          label: tabs[id].label,
          icon: <AipifyIcon icon={tabs[id].icon} size={16} />,
        }))} />
      <section aria-label={tabs[tab].label} className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6">
        <h2 className="text-lg font-semibold">{tabs[tab].label}</h2>
        {tab === "overview" || tab === "features" ? (
          <>
            {benefits.length ? (
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {benefits.slice(0, tab === "overview" ? 4 : 12).map((benefit) => (
                  <li key={benefit} className="flex min-w-0 items-start gap-2 rounded-xl border border-[var(--app-border)] p-4">
                    <AipifyIcon icon={AIPIFY_APP_ICONS["action.select"]} size={16} tone="success" className="mt-0.5" /> <span className="min-w-0 break-words">{benefit}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-[var(--app-text-muted)]">{labels.unavailableDetails}</p>}
            {product.dependsOnProductKeys.length > 0 ? (
              <p className="text-sm">{labels.requiresProduct}: {product.dependsOnProductKeys.map((key) => resolveDependencyProductLabel(key, labels)).join(", ")}</p>
            ) : null}
          </>
        ) : null}
        {tab === "pricing" ? <ProductStorePlans key={product.id} product={product} title={title} description={description}
          labels={labels} locale={locale} initialInterval={interval} /> : null}
        {tab === "integrations" ? (
          <Link href={FOUNDATION_NAV_BINDINGS.accountIntegrations} className={`${linkClass} border border-[var(--app-border)]`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["system.integrations"]} size={16} /> {labels.integrations}
          </Link>
        ) : null}
        {tab === "security" ? (
          <Link href="/security" className={`${linkClass} border border-[var(--app-border)]`}>
            <AipifyIcon icon={AIPIFY_APP_ICONS["nav.security"]} size={16} /> {labels.security}
          </Link>
        ) : null}
        {tab === "faq" ? (
          <>
            <p className="text-sm text-[var(--app-text-muted)]">{labels.unavailableDetails}</p>
            <Link href={FOUNDATION_NAV_BINDINGS.supportTickets} className={`${linkClass} border border-[var(--app-border)]`}>
              <AipifyIcon icon={AIPIFY_APP_ICONS["comm.support"]} size={16} /> {labels.contactSupport}
            </Link>
          </>
        ) : null}
      </section>
    </div>
  );
}
