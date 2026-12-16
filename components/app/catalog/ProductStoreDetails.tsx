import Link from "next/link";
import { AipifyIcon, AipifyIconTile } from "@/components/ui/aipify-icon";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductStoreMedia } from "./ProductStoreMedia";
import { ProductStorePlans } from "./ProductStorePlans";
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
import { resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";
import type { AipifyIconDefinition } from "@/lib/design/icons/types";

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

/** Rotate semantic Lucide icons across feature rows — no generic check-everywhere. */
const BENEFIT_ICONS: AipifyIconDefinition[] = [
  AIPIFY_APP_ICONS["nav.knowledge"],
  AIPIFY_APP_ICONS["nav.team"],
  AIPIFY_APP_ICONS["sales.referral"],
  AIPIFY_APP_ICONS["sales.commission"],
  AIPIFY_APP_ICONS["sales.analytics"],
  AIPIFY_APP_ICONS["sales.leads"],
  AIPIFY_APP_ICONS["comm.marketing"],
  AIPIFY_APP_ICONS["comm.messages"],
  AIPIFY_APP_ICONS["sales.settlement"],
];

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

/**
 * Single professional sales page per product.
 * Hero: name, image, sales intro — no Administrer/Pris dual CTAs.
 * No generic Integrasjoner / Sikkerhet / FAQ blocks.
 */
export function ProductStoreDetails({ product, category, interval, tab, labels, locale }: Props) {
  const title = resolveCatalogProductTitle(product, labels);
  const description = resolveCatalogProductDescription(product, labels, locale);
  const benefits = [...new Set(resolveCatalogProductBenefits(product, labels, locale))].slice(0, 9);
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));

  return (
    <div className="space-y-6" data-product-store-details data-product-store-sales-page="v1">
      <Link href={catalogHref({ category, interval })} className={`${linkClass} -ml-3 text-[var(--app-primary)]`}>
        <AipifyIcon icon={AIPIFY_APP_ICONS["action.back"]} size={16} /> {labels.backToStore}
      </Link>

      <section className="grid gap-5 overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
        <div className="min-w-0 space-y-4 self-center">
          <div className="flex flex-wrap items-center gap-3">
            <AipifyIconTile icon={icon} variant="large" size={32} />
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
        </div>
        <ProductStoreMedia product={product} className="aspect-video max-h-[280px] rounded-xl" />
      </section>

      {benefits.length > 0 ? (
        <section aria-labelledby="product-benefits-heading" className="space-y-3 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 sm:p-6">
          <h2 id="product-benefits-heading" className="text-lg font-semibold">{labels.includedHeading}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {benefits.map((benefit, index) => {
              const parts = splitBenefit(benefit);
              const benefitIcon = BENEFIT_ICONS[index % BENEFIT_ICONS.length]!;
              return (
                <li key={benefit} className="flex min-w-0 items-start gap-3 rounded-xl border border-[var(--app-border)] p-4">
                  <AipifyIconTile icon={benefitIcon} size={16} variant="compact" />
                  <div className="min-w-0 space-y-1">
                    <p className="break-words text-sm font-semibold text-[var(--app-text)]">{parts.title}</p>
                    {parts.body ? (
                      <p className="break-words text-sm leading-relaxed text-[var(--app-text-muted)]">{parts.body}</p>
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
    </div>
  );
}
