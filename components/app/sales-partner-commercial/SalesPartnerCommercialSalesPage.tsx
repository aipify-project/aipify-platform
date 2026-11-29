"use client";

import Image from "next/image";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { buildSalesPartnerSalesPageModel } from "@/lib/sales-partner-commercial-product";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";

type Props = {
  labels: SalesPartnerCommercialLabels;
};

function featureStatusKind(
  availability: "available" | "coming_soon" | "depends_agent",
): "completed" | "waiting" | "needs_attention" {
  if (availability === "available") return "completed";
  if (availability === "coming_soon") return "waiting";
  return "needs_attention";
}

export function SalesPartnerCommercialSalesPage({ labels }: Props) {
  const model = buildSalesPartnerSalesPageModel();

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="grid gap-6 md:grid-cols-[1fr_auto] md:items-center">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.salesTitle}
          </h1>
          <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.salesSubtitle}
          </p>
        </div>
        {model.heroLogoSrc ? (
          <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[color:var(--aipify-border)] bg-white p-3">
            <Image
              src={model.heroLogoSrc}
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 object-contain"
              unoptimized
            />
          </div>
        ) : null}
      </header>

      <section className={AppLayoutClasses.card}>
        <h2 className="font-semibold">{labels.howTitle}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.howBody}</p>
        <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.capacityDiffersNote}
        </p>
        <Link
          href={model.marketplaceHref}
          className="mt-4 inline-flex text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
        >
          {labels.marketplaceLink}
        </Link>
      </section>

      <section className={AppLayoutClasses.card} aria-live="polite">
        <h2 className="font-semibold">{labels.licenseTitle}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">
          {model.license.source === "core" && model.license.active
            ? labels.licenseActive
            : labels.licenseUnavailable}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{labels.adminVsSellerTitle}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <article className={AppLayoutClasses.card}>
            <h3 className="font-semibold">{labels.adminTitle}</h3>
            <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.adminRole}</p>
          </article>
          <article className={AppLayoutClasses.card}>
            <h3 className="font-semibold">{labels.sellerTitle}</h3>
            <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.sellerRole}</p>
          </article>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{labels.pricingTitle}</h2>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.pricingCheckoutClosed}
        </p>
        {!model.levels.some((l) => l.priceAvailable) ? (
          <p className="text-sm text-[color:var(--aipify-text-muted)]" role="status">
            {labels.emptyCatalog}
          </p>
        ) : null}
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {model.levels.map((level) => (
            <article key={String(level.licenseLevelKey)} className={AppLayoutClasses.card}>
              <h3 className="font-semibold capitalize">{level.label}</h3>
              <p className="mt-2 text-2xl font-semibold">
                {level.priceAvailable
                  ? `${level.currency} ${level.priceAmountMajor}`
                  : labels.pricingUnavailable}
              </p>
              <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">
                {labels.pricingExVat} · {labels.pricingMonthly}
              </p>
              <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">
                {level.maxActiveSellers != null
                  ? `${level.maxActiveSellers} ${labels.seatsLabel}`
                  : level.requirementHint?.maxActiveSellers != null
                    ? `${level.requirementHint.maxActiveSellers} ${labels.seatsLabel}`
                    : labels.pricingContact}
              </p>
              <button
                type="button"
                disabled
                className="mt-4 rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold opacity-60"
              >
                {level.contactOnly || !level.checkoutAllowed
                  ? labels.pricingContact
                  : labels.pricingCheckoutClosed}
              </button>
            </article>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{labels.featuresTitle}</h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {model.features.map((feature) => (
            <li
              key={feature.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm"
            >
              <span className="font-medium">
                {labels.featureLabels[feature.id] ?? feature.id}
              </span>
              <AipifyStatusBadge
                kind={featureStatusKind(feature.availability)}
                label={
                  feature.availability === "available"
                    ? labels.statusAvailable
                    : feature.availability === "coming_soon"
                      ? labels.statusComingSoon
                      : labels.statusDepends
                }
              />
            </li>
          ))}
        </ul>
      </section>

      <section className={AppLayoutClasses.card}>
        <h2 className="font-semibold">{labels.faqTitle}</h2>
        <dl className="mt-3 space-y-3">
          {labels.faq.map((item) => (
            <div key={item.q}>
              <dt className="text-sm font-semibold">{item.q}</dt>
              <dd className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={AppLayoutClasses.card}>
        <h2 className="font-semibold">{labels.termsTitle}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.termsBody}</p>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          href={model.brandingRoute}
          className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold"
        >
          {labels.ctaViewBranding}
        </Link>
        <Link
          href={model.emailTemplatesRoute}
          className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold"
        >
          {labels.ctaViewEmails}
        </Link>
        <Link
          href={model.onboardingRoute}
          className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold"
        >
          {labels.ctaOnboarding}
        </Link>
        <span className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white opacity-70">
          {labels.ctaContact}
        </span>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="commercial_sales_page" />
    </div>
  );
}
