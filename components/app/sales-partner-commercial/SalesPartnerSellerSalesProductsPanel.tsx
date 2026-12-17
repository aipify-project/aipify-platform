"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AipifyIconTile } from "@/components/ui/aipify-icon";
import {
  buildSellerSalesProductsModel,
  filterSellerSalesRowsByCompanyNav,
  resolveSellerFamilyTitle,
  type SellerProductAvailabilityStatus,
  type SellerSalesProductInput,
  type SellerSalesProductRow,
} from "@/lib/sales-partner-commercial-product/seller-sales-products";
import type { ProductCommissionRegisterDraft } from "@/lib/sales-partner-commercial-product/product-commission-register";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import {
  buildSellerCompanyNavModel,
  type SellerAuthorizedCompany,
  type SellerCompanyNavTab,
} from "@/lib/sales-partner-commercial-product/seller-company-nav";
import {
  SELLER_AIPIFY_ACADEMY_HREF,
  SELLER_AIPIFY_APPLY_HREF,
  sellerAipifyShowsPending,
  sellerAipifyShowsRecruitment,
  type SellerAipifyLifecycleState,
} from "@/lib/sales-partner-commercial-product/seller-aipify-lifecycle";
import {
  buildSellerProductActionItems,
  type SellerProductActionId,
  type SellerProductActionLabels,
} from "@/lib/sales-partner-commercial-product/seller-product-actions";
import { SellerProductActionsMenu } from "@/components/shared/product-admin/SellerProductActionsMenu";

type Props = {
  labels: SalesPartnerCommercialLabels;
  sellerActive: boolean;
  trackingReady: boolean;
  generalReferralToken: string | null;
  referralChannel?: string | null;
  /** Prefer SellerSalesProductInput; legacy draft shape still accepted. */
  products: Array<
    SellerSalesProductInput | { id: string; draft: ProductCommissionRegisterDraft }
  >;
  promoteAllowedByProductKey?: Record<string, boolean>;
  aipifyLifecycle?: SellerAipifyLifecycleState;
  authorizedCompanies?: SellerAuthorizedCompany[];
  locale?: string;
  commissionVisible?: boolean;
};

const SELLER_FAMILY_ICON: Record<string, string> = {
  kompis_web: "product.kompis_web",
  website_kompis: "product.kompis_web",
  kompis_bedrift: "product.kompis_business",
  sales_partner: "product.sales_partner",
  sales_partner_commercial: "product.sales_partner",
  design_pack: "product.design_pack",
  aipify_design_pack: "product.design_pack",
  aipify_booking: "product.booking",
  aipify_rental: "product.rental",
  aipify_storage: "product.storage",
  faq_space_pack: "product.faq_space",
  product_space_pack: "product.product_space",
  kompis_web_extra_domain: "product.extra_domain",
  extra_domain: "product.extra_domain",
  kompis_bedrift_extra_employee: "product.extra_employee",
  extra_employee: "product.extra_employee",
};

function sellerDetailHref(productKey: string): string {
  return `/app/explore?product=${encodeURIComponent(productKey)}&view=seller`;
}

function navButtonClass(selected: boolean): string {
  return selected
    ? "inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#7C3AED] px-3 text-sm font-semibold text-white shadow-sm"
    : "inline-flex min-h-11 items-center gap-2 rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium text-[color:var(--aipify-text-secondary)] hover:bg-[#F6F7FF]";
}

export function SalesPartnerSellerSalesProductsPanel({
  labels,
  sellerActive,
  trackingReady,
  generalReferralToken,
  referralChannel,
  products,
  promoteAllowedByProductKey,
  aipifyLifecycle = "fully_eligible",
  authorizedCompanies = [],
  locale = "en",
  commissionVisible = true,
}: Props) {
  const companyNav = useMemo(
    () => buildSellerCompanyNavModel(authorizedCompanies),
    [authorizedCompanies],
  );
  const [navTab, setNavTab] = useState<SellerCompanyNavTab>({ kind: "all" });
  const [otherSearch, setOtherSearch] = useState("");
  const [otherMenuOpen, setOtherMenuOpen] = useState(false);

  const model = useMemo(
    () =>
      buildSellerSalesProductsModel({
        sellerActive:
          aipifyLifecycle === "suspended_or_revoked"
            ? false
            : sellerActive || aipifyLifecycle === "approved_not_certified",
        trackingReady,
        generalReferralToken,
        referralChannel,
        products,
        promoteAllowedByProductKey,
        commissionVisible:
          commissionVisible &&
          aipifyLifecycle !== "not_applied" &&
          aipifyLifecycle !== "application_pending" &&
          aipifyLifecycle !== "suspended_or_revoked",
      }),
    [
      sellerActive,
      trackingReady,
      generalReferralToken,
      referralChannel,
      products,
      promoteAllowedByProductKey,
      aipifyLifecycle,
      commissionVisible,
    ],
  );

  const [copied, setCopied] = useState<string | null>(null);
  const [billingInterval, setBillingInterval] = useState<"month" | "year">("month");

  const filteredRows = useMemo(() => {
    const byCompany = filterSellerSalesRowsByCompanyNav(model.rows, navTab);
    const hasIntervalRows = byCompany.some(
      (row) => row.billingInterval === "month" || row.billingInterval === "year",
    );
    if (!hasIntervalRows) return byCompany;
    return byCompany.filter(
      (row) =>
        row.billingInterval === billingInterval ||
        row.billingInterval === "one_time" ||
        row.billingInterval == null,
    );
  }, [model.rows, billingInterval, navTab]);

  const familyGroups = useMemo(() => {
    const map = new Map<string, SellerSalesProductRow[]>();
    for (const row of filteredRows) {
      const list = map.get(row.productKey) ?? [];
      list.push(row);
      map.set(row.productKey, list);
    }
    return [...map.entries()];
  }, [filteredRows]);

  const showSellerIntervalToggle = model.rows.some(
    (row) => row.billingInterval === "month" || row.billingInterval === "year",
  );

  const showRecruitment =
    (navTab.kind === "aipify" || navTab.kind === "all") &&
    sellerAipifyShowsRecruitment(aipifyLifecycle);
  const showPending =
    (navTab.kind === "aipify" || navTab.kind === "all") &&
    sellerAipifyShowsPending(aipifyLifecycle);

  const selectedCompany =
    navTab.kind === "other"
      ? companyNav.otherCompanies.find((c) => c.companyId === navTab.companyId) ?? null
      : null;

  const referralForScope = useMemo(() => {
    if (navTab.kind === "all") {
      return { token: null as string | null, channel: null as string | null, ambiguous: true };
    }
    if (navTab.kind === "aipify") {
      return {
        token: model.generalReferralToken,
        channel: referralChannel ?? null,
        ambiguous: false,
      };
    }
    return {
      token: selectedCompany?.referralToken ?? null,
      channel: selectedCompany?.referralChannel ?? null,
      ambiguous: false,
    };
  }, [navTab, model.generalReferralToken, referralChannel, selectedCompany]);

  const filteredOtherCompanies = useMemo(() => {
    const q = otherSearch.trim().toLowerCase();
    if (!q) return companyNav.otherCompanies;
    return companyNav.otherCompanies.filter((c) =>
      c.displayName.toLowerCase().includes(q),
    );
  }, [companyNav.otherCompanies, otherSearch]);

  async function copyText(value: string, key: string) {
    try {
      const absolute =
        typeof window !== "undefined" && value.startsWith("/")
          ? `${window.location.origin}${value}`
          : value;
      await navigator.clipboard.writeText(absolute);
      setCopied(key);
    } catch {
      setCopied(null);
    }
  }

  function availabilityLabel(status: SellerProductAvailabilityStatus): string {
    switch (status) {
      case "active_for_seller_sales":
        return labels.sellerProductsStatusActive;
      case "not_enabled_for_seller_sales":
        return labels.sellerProductsStatusNotEnabled;
      case "certification_required":
        return labels.sellerProductsStatusCertification;
      case "checkout_unavailable":
        return labels.sellerProductsStatusCheckoutUnavailable;
      case "variants_unavailable":
        return labels.sellerProductsStatusVariantsUnavailable;
      default:
        return labels.sellerProductsStatusDataUnavailable;
    }
  }

  function availabilityKind(
    status: SellerProductAvailabilityStatus,
  ): "completed" | "needs_attention" | "information" {
    if (status === "active_for_seller_sales") return "completed";
    if (status === "certification_required" || status === "not_enabled_for_seller_sales") {
      return "needs_attention";
    }
    return "information";
  }

  function linkCell(row: SellerSalesProductRow) {
    if (!row.canPromote) {
      return (
        <span className="text-sm text-[color:var(--aipify-text-muted)]">
          {labels.sellerProductsLinkUnavailable}
        </span>
      );
    }
    return (
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="inline-flex min-h-12 items-center rounded-xl border px-3 text-sm font-medium"
          onClick={() => void copyText(row.productLinkPath, row.productId)}
        >
          {labels.sellerProductsCopy}
        </button>
        {copied === row.productId ? (
          <span className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.sellerProductsCopied}
          </span>
        ) : null}
      </div>
    );
  }

  function commissionCell(row: SellerSalesProductRow) {
    if (
      aipifyLifecycle === "not_applied" ||
      aipifyLifecycle === "application_pending" ||
      aipifyLifecycle === "suspended_or_revoked"
    ) {
      return labels.sellerProductsValueUnavailable;
    }
    if (!model.trackingReady) {
      return labels.sellerProductsCommissionDataUnavailable;
    }
    if (row.commissionStatus === "zero") {
      return labels.sellerProductsCommissionZero;
    }
    if (row.commissionStatus === "configured") {
      return row.commissionLabel;
    }
    return labels.sellerProductsValueUnavailable;
  }

  const sellerActionLabels: SellerProductActionLabels = {
    menuAria: labels.sellerProductsActionsMenuAria,
    viewProduct: labels.sellerProductsActionViewProduct,
    openSalesLink: labels.sellerProductsActionOpenSalesLink,
    copySalesLink: labels.sellerProductsActionCopySalesLink,
    viewCommissionTerms: labels.sellerProductsActionViewCommissionTerms,
    marketingMaterials: labels.sellerProductsActionMarketingMaterials,
    downloadImages: labels.sellerProductsActionDownloadImages,
    copySalesDescription: labels.sellerProductsActionCopySalesDescription,
    productSalesStats: labels.sellerProductsActionProductSalesStats,
    productTraining: labels.sellerProductsActionProductTraining,
    kompisHelp: labels.sellerProductsActionKompisHelp,
    linkUnavailable: labels.sellerProductsLinkUnavailable,
    descriptionUnavailable: labels.sellerProductsActionDescriptionUnavailable,
    imageUnavailable: labels.sellerProductsActionImageUnavailable,
    commissionUnavailable: labels.sellerProductsValueUnavailable,
  };

  async function onSellerAction(row: SellerSalesProductRow, id: SellerProductActionId) {
    if (id === "copy_sales_link" && row.productLinkPath) {
      await copyText(row.productLinkPath, `menu-link-${row.productId}`);
      return;
    }
    if (id === "copy_sales_description" && row.approvedSalesDescription) {
      await copyText(row.approvedSalesDescription, `menu-desc-${row.productId}`);
    }
  }

  function actionsCell(row: SellerSalesProductRow) {
    const items = buildSellerProductActionItems({
      row,
      labels: sellerActionLabels,
      approvedSalesDescription: row.approvedSalesDescription,
    });
    return (
      <SellerProductActionsMenu
        labels={sellerActionLabels}
        items={items}
        onAction={(id) => onSellerAction(row, id)}
      />
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`} data-seller-products-panel="compact-v1">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.sellerProductsTitle}
          </h1>
          <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsSubtitle}
          </p>
        </div>
        {showSellerIntervalToggle && model.rows.length > 0 && !showRecruitment ? (
          <div
            className="inline-flex rounded-xl border border-[#E7E8F7] bg-white p-1"
            role="group"
            aria-label={labels.sellerProductsIntervalLabel}
          >
            {(["month", "year"] as const).map((value) => (
              <button
                key={value}
                type="button"
                className={`inline-flex min-h-12 items-center rounded-lg px-3 text-sm font-semibold ${
                  billingInterval === value
                    ? "bg-emerald-50 text-emerald-900 ring-1 ring-emerald-600"
                    : "text-[#475569] hover:bg-[#F6F7FF]"
                }`}
                aria-pressed={billingInterval === value}
                onClick={() => setBillingInterval(value)}
              >
                {value === "month"
                  ? labels.sellerProductsIntervalMonth
                  : labels.sellerProductsIntervalYear}
              </button>
            ))}
          </div>
        ) : null}
      </header>

      {/* Horizontal company navigation — inside panel, above referral */}
      <nav
        className="flex flex-wrap items-center gap-2"
        aria-label={labels.sellerProductsCompanyGroup}
        data-seller-company-nav="v1"
      >
        <button
          type="button"
          className={navButtonClass(navTab.kind === "all")}
          aria-pressed={navTab.kind === "all"}
          onClick={() => setNavTab({ kind: "all" })}
        >
          {labels.sellerProductsNavAll}
        </button>
        <button
          type="button"
          className={navButtonClass(navTab.kind === "aipify")}
          aria-pressed={navTab.kind === "aipify"}
          onClick={() => setNavTab({ kind: "aipify" })}
        >
          <AipifyIconTile
            icon={resolveAipifyProductIcon("product.generic")}
            size={16}
            variant="compact"
          />
          {labels.sellerProductsNavAipify}
        </button>
        <div className="relative">
          <button
            type="button"
            className={navButtonClass(navTab.kind === "other")}
            aria-pressed={navTab.kind === "other"}
            aria-expanded={otherMenuOpen}
            onClick={() => setOtherMenuOpen((open) => !open)}
          >
            {navTab.kind === "other" && selectedCompany
              ? selectedCompany.displayName
              : labels.sellerProductsNavOther}
            <span aria-hidden="true">▾</span>
          </button>
          {otherMenuOpen ? (
            <div
              className="absolute z-20 mt-2 w-72 rounded-xl border border-[color:var(--aipify-border)] bg-white p-2 shadow-lg"
              role="listbox"
            >
              {companyNav.useSearchableCompanySelector ||
              companyNav.otherCompanies.length > 0 ? (
                <input
                  type="search"
                  value={otherSearch}
                  onChange={(e) => setOtherSearch(e.target.value)}
                  placeholder={labels.sellerProductsNavOtherSearch}
                  className="mb-2 w-full rounded-lg border border-[color:var(--aipify-border)] px-3 py-2 text-sm"
                />
              ) : null}
              {filteredOtherCompanies.length === 0 ? (
                <p className="px-2 py-3 text-sm text-[color:var(--aipify-text-muted)]">
                  {labels.sellerProductsNavOtherEmpty}
                </p>
              ) : (
                <ul className="max-h-64 space-y-1 overflow-y-auto">
                  {filteredOtherCompanies.map((company) => (
                    <li key={company.companyId}>
                      <button
                        type="button"
                        role="option"
                        aria-selected={
                          navTab.kind === "other" && navTab.companyId === company.companyId
                        }
                        className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm hover:bg-[#F6F7FF]"
                        onClick={() => {
                          setNavTab({ kind: "other", companyId: company.companyId });
                          setOtherMenuOpen(false);
                        }}
                      >
                        {company.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={company.logoUrl}
                            alt=""
                            className="h-6 w-6 rounded object-cover"
                          />
                        ) : (
                          <AipifyIconTile
                            icon={resolveAipifyProductIcon("product.generic")}
                            size={16}
                            variant="compact"
                          />
                        )}
                        <span className="truncate font-medium">{company.displayName}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </nav>

      {showRecruitment ? (
        <section
          className={`${AppLayoutClasses.card} space-y-4`}
          data-aipify-recruitment="invitation"
        >
          <div className="space-y-2">
            <h2 className="text-xl font-semibold text-[color:var(--aipify-text-primary)]">
              {labels.sellerProductsRecruitTitle}
            </h2>
            <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.sellerProductsRecruitDescription}
            </p>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
            <li>{labels.sellerProductsRecruitBenefitProducts}</li>
            <li>{labels.sellerProductsRecruitBenefitCommission}</li>
            <li>{labels.sellerProductsRecruitBenefitAcademy}</li>
            <li>{labels.sellerProductsRecruitBenefitLinks}</li>
            <li>{labels.sellerProductsRecruitBenefitOverview}</li>
          </ul>
          <Link
            href={SELLER_AIPIFY_APPLY_HREF}
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#6D28D9]"
          >
            {labels.sellerProductsRecruitCta}
          </Link>
        </section>
      ) : null}

      {showPending ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <AipifyStatusBadge
            kind="needs_attention"
            label={labels.sellerProductsApplicationPending}
          />
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsApplicationPendingBody}
          </p>
        </section>
      ) : null}

      {aipifyLifecycle === "approved_not_certified" &&
      (navTab.kind === "aipify" || navTab.kind === "all") ? (
        <section className={`${AppLayoutClasses.card} space-y-3`}>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsApprovedNotCertified}
          </p>
          <Link
            href={SELLER_AIPIFY_ACADEMY_HREF}
            className="inline-flex min-h-11 items-center rounded-xl border border-[#7C3AED] px-3 text-sm font-semibold text-[#7C3AED]"
          >
            {labels.sellerProductsAcademyHint}
          </Link>
        </section>
      ) : null}

      {aipifyLifecycle === "suspended_or_revoked" ? (
        <AipifyStatusBadge kind="needs_attention" label={labels.sellerProductsSuspended} />
      ) : null}

      {model.unavailableReason === "seller_inactive" &&
      aipifyLifecycle !== "not_applied" &&
      aipifyLifecycle !== "application_pending" ? (
        <AipifyStatusBadge kind="needs_attention" label={labels.sellerProductsInactive} />
      ) : null}

      {/* Personal referral — company-scoped; never one ambiguous link in All mode */}
      {!showRecruitment && !showPending ? (
        <section className={`${AppLayoutClasses.card} space-y-2`}>
          <h2 className="font-semibold">{labels.sellerProductsGeneralLink}</h2>
          {referralForScope.ambiguous ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.sellerProductsReferralSelectCompany}
            </p>
          ) : referralForScope.token ? (
            <>
              <p className="text-xs text-[color:var(--aipify-text-muted)]">
                {labels.sellerProductsReferralScopedHint}
              </p>
              <code className="block break-all text-sm">
                {`/p/${referralForScope.token}/kompis_web?channel=${encodeURIComponent(referralForScope.channel ?? "referral_link")}`}
              </code>
              <button
                type="button"
                className="inline-flex min-h-12 items-center rounded-xl border px-3 text-sm font-medium"
                onClick={() =>
                  void copyText(
                    `/p/${referralForScope.token}/kompis_web?channel=${encodeURIComponent(referralForScope.channel ?? "referral_link")}`,
                    "general",
                  )
                }
              >
                {labels.sellerProductsCopy}
              </button>
              {copied === "general" ? (
                <span className="text-xs text-[color:var(--aipify-text-muted)]">
                  {labels.sellerProductsCopied}
                </span>
              ) : null}
            </>
          ) : (
            <p className="text-sm text-[color:var(--aipify-text-muted)]">
              {labels.sellerProductsLinkUnavailable}
            </p>
          )}
        </section>
      ) : null}

      {!model.trackingReady && model.unavailableReason === "integration_unverified" ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.sellerProductsTrackingUnavailable}
        </p>
      ) : null}

      {!showRecruitment && filteredRows.length === 0 ? (
        <section className={`${AppLayoutClasses.card}`}>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.sellerProductsEmpty}
          </p>
        </section>
      ) : null}

      {!showRecruitment && filteredRows.length > 0 ? (
        <div className="space-y-6" data-seller-products-view="compact-list">
          {familyGroups.map(([productKey, rows]) => {
            const icon = resolveAipifyProductIcon(
              SELLER_FAMILY_ICON[productKey] ?? "product.generic",
            );
            const familyHeading = resolveSellerFamilyTitle(productKey, locale);
            return (
              <section key={productKey} className="space-y-3" data-seller-family={productKey}>
                <div className="flex items-center gap-3">
                  <AipifyIconTile icon={icon} size={20} variant="compact" />
                  <h2 className="text-lg font-semibold text-[#7C3AED]">{familyHeading}</h2>
                </div>
                <div className="space-y-3 md:hidden">
                  {rows.map((row) => (
                    <article
                      key={row.productId}
                      className={`${AppLayoutClasses.card} space-y-3`}
                      data-product-id={row.productId}
                    >
                      <div className="flex items-start gap-3">
                        {row.thumbnailUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.thumbnailUrl}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg border border-[color:var(--aipify-border)] object-cover bg-white"
                          />
                        ) : (
                          <AipifyIconTile icon={icon} size={20} variant="compact" />
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <Link
                              href={sellerDetailHref(row.productKey)}
                              className="font-semibold text-[color:var(--aipify-text-primary)] hover:underline"
                            >
                              {row.name}
                            </Link>
                            {actionsCell(row)}
                          </div>
                          <AipifyStatusBadge
                            kind={availabilityKind(row.availabilityStatus)}
                            label={availabilityLabel(row.availabilityStatus)}
                          />
                          {row.billingInterval === "one_time" ? (
                            <p className="text-xs font-medium text-[#7C3AED]">
                              {labels.sellerProductsOneTime}
                            </p>
                          ) : row.earningTrigger ? (
                            <p className="text-xs text-[color:var(--aipify-text-muted)]">
                              <span className="sr-only">
                                {labels.sellerProductsCommissionTerms}:{" "}
                              </span>
                              {labels.productCommissionTriggers[row.earningTrigger] ??
                                row.earningTrigger}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <dl className="grid grid-cols-1 gap-2 text-sm">
                        <div>
                          <dt className="text-[color:var(--aipify-text-muted)]">
                            {labels.sellerProductsColPrice}
                          </dt>
                          <dd>
                            {row.referencePriceLabel ?? labels.sellerProductsValueUnavailable}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[color:var(--aipify-text-muted)]">
                            {labels.sellerProductsColCommission}
                          </dt>
                          <dd>{commissionCell(row)}</dd>
                        </div>
                        <div>
                          <dt className="text-[color:var(--aipify-text-muted)]">
                            {labels.sellerProductsColLink}
                          </dt>
                          <dd>{linkCell(row)}</dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
                <div className={`${AppLayoutClasses.card} hidden overflow-x-auto md:block`}>
                  <table className="min-w-full border-collapse text-left text-sm">
                    <caption className="sr-only">{familyHeading}</caption>
                    <thead>
                      <tr className="border-b border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]">
                        <th scope="col" className="px-3 py-2 font-medium">
                          {labels.sellerProductsColName}
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          {labels.sellerProductsColPrice}
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          {labels.sellerProductsColCommission}
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          {labels.sellerProductsColLink}
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          <span className="sr-only">{labels.sellerProductsColActions}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => (
                        <tr
                          key={row.productId}
                          className="border-t border-[color:var(--aipify-border)] align-top"
                          data-product-id={row.productId}
                        >
                          <td className="px-3 py-3">
                            <div className="flex items-start gap-3">
                              {row.thumbnailUrl ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={row.thumbnailUrl}
                                  alt=""
                                  className="h-10 w-10 shrink-0 rounded-lg border border-[color:var(--aipify-border)] object-cover bg-white"
                                />
                              ) : null}
                              <div className="min-w-0 space-y-1">
                                <Link
                                  href={sellerDetailHref(row.productKey)}
                                  className="font-semibold text-[color:var(--aipify-text-primary)] hover:underline"
                                >
                                  {row.name}
                                </Link>
                                <AipifyStatusBadge
                                  kind={availabilityKind(row.availabilityStatus)}
                                  label={availabilityLabel(row.availabilityStatus)}
                                />
                                {row.billingInterval === "one_time" ? (
                                  <p className="text-xs font-medium text-[#7C3AED]">
                                    {labels.sellerProductsOneTime}
                                  </p>
                                ) : row.earningTrigger ? (
                                  <p className="text-xs text-[color:var(--aipify-text-muted)]">
                                    <span className="sr-only">
                                      {labels.sellerProductsCommissionTerms}:{" "}
                                    </span>
                                    {labels.productCommissionTriggers[row.earningTrigger] ??
                                      row.earningTrigger}
                                  </p>
                                ) : null}
                              </div>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-[color:var(--aipify-text-secondary)]">
                            {row.referencePriceLabel ?? labels.sellerProductsValueUnavailable}
                          </td>
                          <td className="px-3 py-3">{commissionCell(row)}</td>
                          <td className="px-3 py-3">{linkCell(row)}</td>
                          <td className="px-3 py-3 text-right">{actionsCell(row)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      ) : null}

      <p className="text-sm text-[color:var(--aipify-text-muted)]">
        <Link
          href={FOUNDATION_NAV_BINDINGS.salesPartnerAcademy}
          className="inline-flex items-center gap-1 font-medium text-[#7C3AED] hover:underline"
        >
          {labels.sellerProductsAcademyHint}
        </Link>
      </p>
    </div>
  );
}
