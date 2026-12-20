"use client";

import { AddExtraWebsitesCard } from "@/components/app/settings/billing/AddExtraWebsitesCard";
import { KompisProductPortfolio } from "@/components/app/settings/billing/KompisProductPortfolio";
import {
  SubscriptionTabNav,
  type SubscriptionTabLabels,
} from "@/components/app/settings/billing/SubscriptionTabNav";
import { TrustLicenseCenterPanel } from "@/components/app/license";
import { CommerceInvoicesPanel } from "@/components/app/settings/billing/CommerceInvoicesPanel";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  buildBillingViewModel,
  presentationOptionsFromMaps,
  type BillingPresentationMaps,
  type BillingReferenceLabels,
  type BillingViewModel,
} from "@/lib/commercial-packages";
import { formatAppMoney } from "@/lib/commercial-packages/format-app-money";
import type { PortfolioLabels } from "@/lib/commercial-packages/portfolio-labels";
import {
  isLegacyCommercialPackage,
  productAccessReadsUnavailable,
  renewalPresentation,
  subscriptionShowsDistinctLicense,
  type KompisProductAccessRead,
  type WorkspaceLicenseRead,
} from "@/lib/commercial-packages/portfolio-presentation";
import { buildWorkspaceProductCards } from "@/lib/commercial-packages/product-hero";
import {
  parseSubscriptionTab,
  subscriptionTabHref,
  type SubscriptionTabId,
} from "@/lib/commercial-packages/subscription-tabs";
import { CUSTOMER_CATALOG_ROUTE } from "@/lib/app-portal/customer-catalog/model";
import type { CommercialInvoiceProfileRead } from "@/lib/app-commerce/agent2-commercial-read-contract";
import { AGENT2_COMMERCIAL_READ_RULES } from "@/lib/app-commerce/agent2-commercial-read-contract";
import type { EnterpriseInvoicingLabels } from "@/lib/enterprise-invoicing";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import type { AipifyStatusKind } from "@/lib/design/status-system";
import { formatDate } from "@/lib/i18n/format-date";
import {
  CircleAlert,
  CreditCard,
  FileText,
  Globe,
  Monitor,
  Package,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";

export type SubscriptionPaymentAddress = {
  street: string | null;
  postalCode: string | null;
  city: string | null;
  country: string | null;
};

type SubscriptionWorkspaceProps = {
  labels: BillingReferenceLabels;
  portfolio: PortfolioLabels;
  tabLabels: SubscriptionTabLabels;
  license: WorkspaceLicenseRead;
  access: KompisProductAccessRead;
  locale: string;
  presentation?: BillingPresentationMaps;
  initialTab: SubscriptionTabId;
  /** @deprecated Tilleggsmoduler removed — kept optional for call-site compatibility. */
  modulesLabels?: unknown;
  licenseLabels: React.ComponentProps<typeof TrustLicenseCenterPanel>["labels"];
  invoiceLabels: EnterpriseInvoicingLabels;
  existingWebsiteHostnames?: string[];
  paymentAddress?: SubscriptionPaymentAddress | null;
  /** Agent 1 commercial read contract v2 — invoice profile quality. */
  invoiceProfile?: CommercialInvoiceProfileRead | null;
  /** Server-resolved license_center.view. Null means the permission read failed. */
  canViewLicenseCenter?: boolean | null;
};

function statusKind(statusKey: string | null): AipifyStatusKind {
  switch ((statusKey ?? "").trim().toLowerCase()) {
    case "active":
    case "lifetime":
      return "verified";
    case "trial":
    case "trialing":
      return "information";
    case "past_due":
      return "needs_attention";
    case "cancelled":
      return "restricted";
    default:
      return "waiting";
  }
}

function statusLabel(labels: BillingReferenceLabels, statusKey: string | null): string {
  if (!statusKey) return labels.statusLabels.unknown;
  const key = statusKey.trim().toLowerCase();
  return labels.statusLabels[key] ?? labels.statusLabels.unknown;
}

function limitIcon(key: string): LucideIcon {
  if (key === "users") return Users;
  if (key === "installations") return Monitor;
  return Globe;
}

function meterBarClass(percent: number | null): string {
  if (percent == null) return "bg-[var(--app-primary)]";
  if (percent >= 100) return "bg-[#C24141]";
  if (percent >= 80) return "bg-[#B7791F]";
  return "bg-[var(--app-primary)]";
}

function UsageMeter({
  label,
  used,
  max,
  percent,
  state,
  unlimitedLabel,
  unknownLabel,
  usedOfMax,
  icon: Icon,
}: {
  label: string;
  used: number | null;
  max: number | null;
  percent: number | null;
  state: "meter" | "unlimited" | "unknown";
  unlimitedLabel: string;
  unknownLabel: string;
  usedOfMax: string;
  icon: LucideIcon;
}) {
  if (state !== "meter" || max == null || max <= 0) {
    return (
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
        <div className="flex items-center gap-2">
          <Icon aria-hidden className="size-4 text-[var(--app-primary)]" strokeWidth={2} />
          <p className="text-sm font-medium text-[var(--app-text)]">{label}</p>
        </div>
        <p className="mt-2 text-sm text-[var(--app-text-muted)]">
          {state === "unlimited"
            ? `${used == null ? unknownLabel : used} · ${unlimitedLabel}`
            : unknownLabel}
        </p>
      </div>
    );
  }
  const remaining =
    used == null ? null : Math.max(0, max - used);
  const valueText = usedOfMax.replace("{used}", String(used ?? 0)).replace("{max}", String(max));
  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4">
      <div className="flex items-baseline justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7950DF]">
            <Icon aria-hidden className="size-4" strokeWidth={2} />
          </span>
          <p className="text-sm font-medium text-[var(--app-text)]">{label}</p>
        </div>
        <p className="text-sm tabular-nums text-[var(--app-text-muted)]">
          {valueText}
          {remaining != null ? ` · ${remaining}` : ""}
        </p>
      </div>
      <div
        className="mt-3 h-2.5 overflow-hidden rounded-full bg-[var(--app-primary-soft)]"
        role="progressbar"
        aria-valuenow={percent ?? 0}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div
          className={`h-full rounded-full motion-reduce:transition-none ${meterBarClass(percent)}`}
          style={{ width: `${percent == null ? 0 : Math.min(100, percent)}%` }}
        />
      </div>
    </div>
  );
}

function ActionCard({
  icon: Icon,
  title,
  onClick,
  href,
}: {
  icon: LucideIcon;
  title: string;
  onClick?: () => void;
  href?: string;
}) {
  const className = `flex min-h-[4.5rem] flex-col justify-between rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-left shadow-[var(--app-shadow-card)] transition-colors hover:border-[#7950DF]/40 ${AppPremiumShell.focusRing}`;
  const body = (
    <>
      <Icon aria-hidden className="size-5 text-[#7950DF]" strokeWidth={2} />
      <span className="mt-3 text-sm font-semibold text-[var(--app-text)]">{title}</span>
    </>
  );
  if (href) {
    return (
      <Link href={href} className={className}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className}>
      {body}
    </button>
  );
}

export function SubscriptionWorkspace({
  labels,
  portfolio,
  tabLabels,
  license,
  access,
  locale,
  presentation,
  initialTab,
  modulesLabels: _modulesLabels,
  licenseLabels,
  invoiceLabels,
  existingWebsiteHostnames = [],
  paymentAddress = null,
  invoiceProfile = null,
  canViewLicenseCenter = null,
}: SubscriptionWorkspaceProps) {
  void _modulesLabels;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const urlTab = parseSubscriptionTab(searchParams.get("tab"));
  const [activeTab, setActiveTab] = useState<SubscriptionTabId>(initialTab);

  useEffect(() => {
    setActiveTab(urlTab);
  }, [urlTab]);

  useEffect(() => {
    if (urlTab === "store" || urlTab === "addons") {
      startTransition(() => {
        router.replace(CUSTOMER_CATALOG_ROUTE);
      });
    }
  }, [urlTab, router]);

  const selectTab = useCallback(
    (tab: SubscriptionTabId) => {
      if (tab === "store" || tab === "addons") {
        startTransition(() => {
          router.push(CUSTOMER_CATALOG_ROUTE);
        });
        return;
      }
      setActiveTab(tab);
      startTransition(() => {
        router.replace(subscriptionTabHref(tab), { scroll: false });
      });
    },
    [router]
  );

  const [vm, setVm] = useState<BillingViewModel | null>(null);
  const [stripeNextBillingDate, setStripeNextBillingDate] = useState<string | null>(null);
  const [billingStatusKey, setBillingStatusKey] = useState<string | null>(null);
  const [latestInvoiceAmount, setLatestInvoiceAmount] = useState<{
    amount: number;
    currency: string;
  } | null>(null);
  const [openInvoiceAmount, setOpenInvoiceAmount] = useState<{
    amount: number;
    currency: string;
    count: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [portalPending, setPortalPending] = useState(false);
  const [portalError, setPortalError] = useState(false);
  const presentationOptions = useMemo(
    () => presentationOptionsFromMaps(presentation),
    [presentation]
  );

  const refreshBilling = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [billingRes, statusRes, invoicesRes] = await Promise.all([
        fetch("/api/commercial-packages/billing"),
        fetch("/api/app-commerce/billing-status"),
        fetch("/api/app-commerce/invoices"),
      ]);
      if (!billingRes.ok) {
        setVm(null);
        setLoadError(true);
        return;
      }
      setVm(buildBillingViewModel(await billingRes.json(), presentationOptions));
      if (statusRes.ok) {
        const status = (await statusRes.json()) as {
          nextBillingDate?: string | null;
          subscriptionStatus?: string | null;
        };
        setStripeNextBillingDate(
          typeof status.nextBillingDate === "string" ? status.nextBillingDate : null
        );
        setBillingStatusKey(
          typeof status.subscriptionStatus === "string" ? status.subscriptionStatus : null
        );
      } else {
        setStripeNextBillingDate(null);
        setBillingStatusKey(null);
      }
      if (invoicesRes.ok) {
        const inv = (await invoicesRes.json()) as {
          invoices?: Array<{
            amount: number | null;
            currency: string | null;
            status?: string | null;
          }>;
        };
        const rows = Array.isArray(inv.invoices) ? inv.invoices : [];
        const paidOrLatest = rows.find((r) => (r.status || "").toLowerCase() === "paid") ?? rows[0];
        if (
          paidOrLatest &&
          typeof paidOrLatest.amount === "number" &&
          Number.isFinite(paidOrLatest.amount) &&
          typeof paidOrLatest.currency === "string" &&
          paidOrLatest.currency
        ) {
          setLatestInvoiceAmount({
            amount: paidOrLatest.amount,
            currency: paidOrLatest.currency,
          });
        } else {
          setLatestInvoiceAmount(null);
        }
        const openRows = rows.filter((r) => {
          const s = (r.status || "").toLowerCase();
          return s === "open" || s === "unpaid";
        });
        if (openRows.length === 0) {
          const zeroCurrency =
            typeof paidOrLatest?.currency === "string" &&
            /^[A-Z]{3}$/i.test(paidOrLatest.currency)
              ? paidOrLatest.currency.toUpperCase()
              : "";
          setOpenInvoiceAmount({ amount: 0, currency: zeroCurrency, count: 0 });
        } else {
          const currency =
            openRows.find((r) => typeof r.currency === "string" && r.currency)?.currency || null;
          if (!currency || !/^[A-Z]{3}$/i.test(currency)) {
            setOpenInvoiceAmount(null);
          } else {
            const sameCurrency = openRows.every(
              (r) => (r.currency || "").toUpperCase() === currency.toUpperCase(),
            );
            if (!sameCurrency) {
              setOpenInvoiceAmount(null);
            } else {
              const sum = openRows.reduce(
                (acc, r) => acc + (typeof r.amount === "number" && Number.isFinite(r.amount) ? r.amount : 0),
                0,
              );
              setOpenInvoiceAmount({
                amount: sum,
                currency: currency.toUpperCase(),
                count: openRows.length,
              });
            }
          }
        }
      } else {
        setLatestInvoiceAmount(null);
        setOpenInvoiceAmount(null);
      }
    } catch {
      setVm(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [presentationOptions]);

  useEffect(() => {
    if (
      activeTab === "overview" ||
      activeTab === "capacity" ||
      activeTab === "products" ||
      activeTab === "payment" ||
      activeTab === "sites"
    ) {
      void refreshBilling();
    }
  }, [activeTab, refreshBilling]);

  const openPaymentPortal = useCallback(async () => {
    setPortalPending(true);
    setPortalError(false);
    try {
      const res = await fetch("/api/billing/create-portal-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        setPortalError(true);
        return;
      }
      const data = (await res.json()) as { portal_url?: string; demo_mode?: boolean };
      if (typeof data.portal_url === "string" && data.portal_url && !data.demo_mode) {
        window.location.assign(data.portal_url);
        return;
      }
      setPortalError(true);
    } catch {
      setPortalError(true);
    } finally {
      setPortalPending(false);
    }
  }, []);

  const productCards = buildWorkspaceProductCards(access);
  const productsUnavailable = productAccessReadsUnavailable(access);
  const activeProducts = productCards.filter((c) => c.inMyProducts);
  const shownStatusKey = license.licenseStatus || billingStatusKey || vm?.statusKey || null;
  const packageStatus = statusLabel(labels, shownStatusKey);
  const legacyPackage = isLegacyCommercialPackage(vm?.packageKey);
  const distinctLicense = subscriptionShowsDistinctLicense(vm?.packageName ?? null, license);
  const subscriptionTitle = distinctLicense
    ? license.planName
    : license.planName || (legacyPackage ? null : vm?.packageName) || vm?.packageName;
  const effectiveRenewalDate = stripeNextBillingDate ?? vm?.renewalDate ?? null;
  const renewal = renewalPresentation({
    statusKey: vm?.statusKey ?? null,
    licenseStatus: license.licenseStatus,
    renewalDate: effectiveRenewalDate,
    planName: subscriptionTitle ?? license.planName ?? vm?.packageName ?? null,
  });
  const knownLimits = (vm?.limits ?? []).filter((limit) => limit.state !== "unknown");
  const knownUsage = (vm?.usageItems ?? []).filter((item) => item.value != null);
  const fixedCostLabel =
    latestInvoiceAmount != null
      ? formatAppMoney(latestInvoiceAmount.amount, latestInvoiceAmount.currency, locale)
      : null;
  const openInvoiceLabel =
    openInvoiceAmount == null
      ? null
      : openInvoiceAmount.count === 0 && !/^[A-Z]{3}$/.test(openInvoiceAmount.currency)
        ? "0"
        : formatAppMoney(openInvoiceAmount.amount, openInvoiceAmount.currency, locale);
  const paymentAddressLine = paymentAddress
    ? [paymentAddress.street, [paymentAddress.postalCode, paymentAddress.city].filter(Boolean).join(" "), paymentAddress.country]
        .filter(Boolean)
        .join(", ")
    : "";
  const invoiceProfileQuality = invoiceProfile?.quality ?? "unavailable";
  const invoiceProfilePartial =
    invoiceProfileQuality === "partial" || invoiceProfileQuality === "needs_verification";
  const partialAddressLine =
    invoiceProfilePartial && invoiceProfile
      ? [[invoiceProfile.postalCode, invoiceProfile.city].filter(Boolean).join(" "), invoiceProfile.country]
          .filter(Boolean)
          .join(", ")
      : "";
  const overCapacityLimits = knownLimits.filter(
    (limit) =>
      limit.state === "meter" &&
      limit.max != null &&
      limit.max > 0 &&
      limit.used != null &&
      limit.used > limit.max,
  );
  const unverified = portfolio.valueUnverified;
  const salesPartnerRenewalLabel =
    access.salesPartnerCommercial === "licensed"
      ? access.salesPartnerCapacity?.licenseLevelKey
        ? portfolio.salesPartnerMonthlyHint.replace(
            "{plan}",
            access.salesPartnerCapacity.licenseLevelKey,
          )
        : portfolio.salesPartnerMonthlyHint.replace("{plan}", portfolio.salesPartner)
      : null;

  return (
    <div className={`w-full ${AppLayoutClasses.sectionGap}`}>
      <header className="rounded-[var(--app-radius-lg)] border border-[var(--app-border)] bg-[var(--app-card)] p-4 shadow-[var(--app-shadow-card)] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AipifyStatusBadge kind={statusKind(shownStatusKey)} label={packageStatus} />
        </div>
        <div className="mt-4">
          <SubscriptionTabNav
            active={activeTab}
            labels={tabLabels}
            onSelect={selectTab}
            hiddenTabs={canViewLicenseCenter === false ? ["license"] : []}
          />
        </div>
      </header>

      <div
        role="tabpanel"
        id={`subscription-panel-${activeTab}`}
        aria-labelledby={`subscription-tab-${activeTab}`}
        className={pending ? "opacity-90" : undefined}
      >
        {activeTab === "overview" ? (
          loading && !vm ? (
            <AipifyLoader centered />
          ) : loadError && !vm ? (
            <div className={`${AppLayoutClasses.card} border-rose-200 bg-rose-50/70`}>
              <p className="text-sm text-rose-800">{portfolio.loadUnavailableRetry}</p>
              <button
                type="button"
                onClick={() => void refreshBilling()}
                className={`mt-4 rounded-lg bg-aipify-companion px-4 py-2 text-sm font-medium text-white ${AppPremiumShell.focusRing}`}
              >
                {labels.retry}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <article className={`${AppLayoutClasses.card} flex h-full flex-col`}>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
                    {portfolio.kpiActiveProducts}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--app-text)]">
                    {productsUnavailable ? unverified : activeProducts.length}
                  </p>
                  <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                    {productsUnavailable
                      ? portfolio.productsUnavailable
                      : activeProducts.length > 0
                        ? activeProducts
                            .map((p) =>
                              p.id === "kompis_web"
                                ? portfolio.kompisWeb
                                : p.id === "kompis_bedrift"
                                  ? portfolio.kompisBedrift
                                  : portfolio.salesPartner
                            )
                            .join(" · ")
                        : portfolio.detailsUnavailable}
                  </p>
                </article>

                <article className={`${AppLayoutClasses.card} flex h-full flex-col`}>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
                    {portfolio.kpiFixedCosts}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--app-text)]">
                    {fixedCostLabel ?? unverified}
                  </p>
                  <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                    {fixedCostLabel
                      ? portfolio.fixedCostsHint
                      : portfolio.fixedCostsUnavailable}
                  </p>
                </article>

                <article className={`${AppLayoutClasses.card} flex h-full flex-col`}>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
                    {portfolio.kpiOpenInvoices}
                  </p>
                  <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--app-text)]">
                    {openInvoiceLabel ?? unverified}
                  </p>
                  <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                    {openInvoiceAmount == null
                      ? portfolio.openInvoicesUnavailable
                      : portfolio.openInvoicesHint.replace(
                          "{count}",
                          String(openInvoiceAmount.count),
                        )}
                  </p>
                </article>

                <article className={`${AppLayoutClasses.card} flex h-full flex-col`}>
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
                    {portfolio.kpiPaymentStatus}
                  </p>
                  <div className="mt-3">
                    <AipifyStatusBadge kind={statusKind(shownStatusKey)} label={packageStatus} />
                  </div>
                  <p className="mt-3 text-sm text-[var(--app-text-muted)]">
                    {renewal === "lifetime"
                      ? portfolio.noRenewal
                      : renewal === "date" && effectiveRenewalDate
                        ? `${labels.renewalDate}: ${formatDate(effectiveRenewalDate, locale)}`
                        : unverified}
                  </p>
                  {renewal === "lifetime" && salesPartnerRenewalLabel ? (
                    <p className="mt-2 text-sm font-medium text-[var(--app-text)]">
                      {salesPartnerRenewalLabel}
                    </p>
                  ) : null}
                </article>
              </div>

              {!productsUnavailable && activeProducts.length > 0 ? (
                <section className={AppLayoutClasses.card}>
                  <h3 className={AppPremiumShell.sectionTitle}>{portfolio.productAgreementsTitle}</h3>
                  <ul className="mt-4 divide-y divide-[var(--app-border)] rounded-xl border border-[var(--app-border)]">
                    {activeProducts.map((p) => {
                      const name =
                        p.id === "kompis_web"
                          ? portfolio.kompisWeb
                          : p.id === "kompis_bedrift"
                            ? portfolio.kompisBedrift
                            : portfolio.salesPartner;
                      const plan =
                        p.id === "kompis_web" && p.planChip
                          ? p.planChip === "free"
                            ? portfolio.freeName
                            : p.planChip === "standard"
                              ? portfolio.standardName
                              : portfolio.proName
                          : p.id === "sales_partner" && access.salesPartnerCapacity?.licenseLevelKey
                            ? access.salesPartnerCapacity.licenseLevelKey
                            : subscriptionTitle || unverified;
                      const renewalText =
                        p.id === "sales_partner"
                          ? salesPartnerRenewalLabel || portfolio.salesPartnerMonthlySeparate
                          : renewal === "lifetime"
                            ? portfolio.noRenewal
                            : renewal === "date" && effectiveRenewalDate
                              ? formatDate(effectiveRenewalDate, locale)
                              : unverified;
                      return (
                        <li
                          key={p.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[var(--app-text)]">{name}</p>
                            <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                              {portfolio.agreementPlanLabel}: {plan}
                            </p>
                          </div>
                          <div className="text-right text-xs text-[var(--app-text-muted)]">
                            <p>{portfolio.agreementRenewalLabel}</p>
                            <p className="mt-0.5 font-medium tabular-nums text-[var(--app-text)]">
                              {renewalText}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <ActionCard
                  icon={Package}
                  title={portfolio.myProducts}
                  onClick={() => selectTab("products")}
                />
                <ActionCard
                  icon={Globe}
                  title={portfolio.actionAddWebsite}
                  onClick={() => selectTab("sites")}
                />
                <ActionCard
                  icon={FileText}
                  title={portfolio.viewInvoices}
                  onClick={() => selectTab("invoices")}
                />
                <ActionCard
                  icon={CreditCard}
                  title={portfolio.actionPaymentInfo}
                  onClick={() => selectTab("payment")}
                />
              </div>

              <p className="text-sm text-[var(--app-text-muted)]">
                <Link
                  href={CUSTOMER_CATALOG_ROUTE}
                  className={`font-medium text-[var(--app-primary)] hover:underline ${AppPremiumShell.focusRing}`}
                >
                  {portfolio.exploreStoreLink}
                </Link>
              </p>
            </div>
          )
        ) : null}

        {activeTab === "products" ? (
          <div className={AppLayoutClasses.card}>
            <KompisProductPortfolio
              labels={portfolio}
              access={access}
              mineOnly
              onExploreStore={() => {
                startTransition(() => {
                  router.push(CUSTOMER_CATALOG_ROUTE);
                });
              }}
            />
          </div>
        ) : null}

        {activeTab === "store" ? (
          <div className={`${AppLayoutClasses.card} flex flex-col items-start gap-4`}>
            <AipifyLoader centered />
            <p className="sr-only">{portfolio.exploreProducts}</p>
          </div>
        ) : null}

        {activeTab === "capacity" ? (
          loading && !vm ? (
            <AipifyLoader centered />
          ) : (
            <div className="space-y-6">
              <section className={AppLayoutClasses.card}>
                <h3 className={AppPremiumShell.sectionTitle}>{labels.sections.limits}</h3>
                {AGENT2_COMMERCIAL_READ_RULES.lifetimeDoesNotImplyUnlimitedCapacity ? (
                  <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                    {portfolio.capacityPackageSeparateHint}
                  </p>
                ) : null}
                {overCapacityLimits.length > 0 ? (
                  <p
                    className="mt-3 inline-flex items-start gap-2 text-sm text-[#B45309]"
                    role="status"
                  >
                    <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                    <span>{portfolio.overCapacityNotice}</span>
                  </p>
                ) : null}
                {knownLimits.length > 0 ||
                access.salesPartnerCapacity?.state === "meter" ||
                access.salesPartnerCommercial === "licensed" ||
                access.salesPartnerCommercial === "unknown" ? (
                  <div className={`mt-5 ${AppLayoutClasses.metricGrid}`}>
                    {knownLimits.map((limit) => (
                      <UsageMeter
                        key={limit.key}
                        label={labels.limits[limit.key]}
                        used={limit.used}
                        max={limit.max}
                        percent={limit.percent}
                        state={
                          limit.state === "unlimited" &&
                          AGENT2_COMMERCIAL_READ_RULES.lifetimeDoesNotImplyUnlimitedCapacity &&
                          renewal === "lifetime"
                            ? "unknown"
                            : limit.state
                        }
                        unlimitedLabel={labels.unlimited}
                        unknownLabel={portfolio.limitUnavailable}
                        usedOfMax={labels.usedOfMax}
                        icon={limitIcon(limit.key)}
                      />
                    ))}
                    {access.salesPartnerCapacity?.state === "meter" &&
                    access.salesPartnerCapacity.max != null &&
                    access.salesPartnerCapacity.max > 0 ? (
                      <UsageMeter
                        key="sales-partner-sellers"
                        label={portfolio.salesPartnerSellers}
                        used={access.salesPartnerCapacity.used}
                        max={access.salesPartnerCapacity.max}
                        percent={
                          access.salesPartnerCapacity.used == null
                            ? null
                            : Math.min(
                                100,
                                Math.round(
                                  (access.salesPartnerCapacity.used /
                                    access.salesPartnerCapacity.max) *
                                    100
                                )
                              )
                        }
                        state="meter"
                        unlimitedLabel={labels.unlimited}
                        unknownLabel={portfolio.limitUnavailable}
                        usedOfMax={labels.usedOfMax}
                        icon={Package}
                      />
                    ) : access.salesPartnerCommercial === "licensed" ||
                      access.salesPartnerCommercial === "unknown" ? (
                      <UsageMeter
                        key="sales-partner-sellers-unknown"
                        label={portfolio.salesPartnerSellers}
                        used={null}
                        max={null}
                        percent={null}
                        state="unknown"
                        unlimitedLabel={labels.unlimited}
                        unknownLabel={portfolio.limitUnavailable}
                        usedOfMax={labels.usedOfMax}
                        icon={Package}
                      />
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[var(--app-text-muted)]">{portfolio.capacityEmpty}</p>
                )}
              </section>
              <section className={AppLayoutClasses.card}>
                <h3 className={AppPremiumShell.sectionTitle}>{labels.sections.usage}</h3>
                {knownUsage.length > 0 ? (
                  <ul className="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {knownUsage.map((item) => (
                      <li
                        key={item.key}
                        className="flex items-center justify-between gap-3 rounded-xl border border-aipify-border bg-aipify-canvas/40 px-3.5 py-3"
                      >
                        <span className="text-sm text-aipify-text-secondary">
                          {labels.usage[item.key] ?? labels.unavailable}
                        </span>
                        <span className="text-sm font-semibold tabular-nums text-aipify-text">
                          {item.value}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 text-sm text-[var(--app-text-muted)]">{portfolio.usageEmpty}</p>
                )}
              </section>
            </div>
          )
        ) : null}

        {activeTab === "sites" ? (
          <div className="space-y-6">
            <section className={AppLayoutClasses.card}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className={AppPremiumShell.sectionTitle}>{portfolio.tabSites}</h3>
                <Link
                  href="/app/website-kompis/connection?section=domains"
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] px-3.5 text-sm font-medium text-[var(--app-text)] hover:border-[#7950DF]/40 ${AppPremiumShell.focusRing}`}
                >
                  <Globe aria-hidden className="size-4 text-[#7950DF]" />
                  {portfolio.sitesManage}
                </Link>
              </div>
              {existingWebsiteHostnames.length > 0 ? (
                <ul className="mt-5 divide-y divide-[var(--app-border)] rounded-xl border border-[var(--app-border)]">
                  {existingWebsiteHostnames.map((host) => (
                    <li
                      key={host}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Globe aria-hidden className="size-4 shrink-0 text-[#7950DF]" />
                        <span className="truncate text-sm font-medium text-[var(--app-text)]">
                          {host}
                        </span>
                      </div>
                      <span className="text-xs text-[var(--app-text-muted)]">
                        {portfolio.kompisWeb}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[var(--app-text-muted)]">{portfolio.sitesEmpty}</p>
              )}
            </section>
            <AddExtraWebsitesCard
              labels={{
                title: portfolio.extraWebsitesTitle,
                subtitle: portfolio.extraWebsitesSubtitle,
                discountBadge: "",
                manageSites: portfolio.extraWebsitesManage,
                manageSitesHref: "/app/website-kompis/connection?section=domains",
                checkoutUnavailable: portfolio.extraWebsitesCheckoutUnavailable,
                orderSetup: portfolio.extraWebsitesOrder,
                addLine: portfolio.extraWebsitesAddLine,
                removeLine: portfolio.extraWebsitesRemoveLine,
                urlPlaceholder: portfolio.extraWebsitesUrlPlaceholder,
                invalidUrl: portfolio.extraWebsitesInvalidUrl,
                duplicateUrl: portfolio.extraWebsitesDuplicateUrl,
                currentSite: portfolio.extraWebsitesCurrentSite,
              }}
              existingHostnames={existingWebsiteHostnames}
            />
          </div>
        ) : null}

        {activeTab === "license" ? (
          <div className={AppLayoutClasses.card}>
            {canViewLicenseCenter === false ? (
              <div className="space-y-3">
                <p className="text-sm text-[var(--app-text)]" role="status">
                  {portfolio.licensePermissionDenied}
                </p>
                <Link
                  href={CUSTOMER_CATALOG_ROUTE}
                  className="inline-flex min-h-10 items-center rounded-xl border border-[var(--app-border)] px-4 text-sm font-medium text-[var(--app-text)]"
                >
                  {portfolio.exploreStoreLink}
                </Link>
              </div>
            ) : (
              <TrustLicenseCenterPanel locale={locale} labels={licenseLabels} />
            )}
          </div>
        ) : null}

        {activeTab === "invoices" ? (
          <div className={AppLayoutClasses.card}>
            <CommerceInvoicesPanel
              locale={locale}
              licenseStatus={license.licenseStatus}
              planName={license.planName}
              labels={{
                title: invoiceLabels.title,
                subtitle: invoiceLabels.subtitle,
                loading: invoiceLabels.loading,
                loadError: invoiceLabels.customerWorkspace.loadError,
                retry: invoiceLabels.customerWorkspace.retry,
                empty: invoiceLabels.customerWorkspace.historyEmptyBody,
                nextRenewal: labels.renewalDate,
                noRenewal: portfolio.noRenewal,
                renewalUnknown: portfolio.renewalUnknown,
                noActiveSubscriptions: portfolio.noActiveSubscriptions,
                exploreStore: portfolio.exploreStoreLink,
                invoicesEmpty: portfolio.invoicesEmpty,
                issued: invoiceLabels.customerWorkspace.issuedLabel,
                amount: invoiceLabels.customerWorkspace.amountLabel,
                status: invoiceLabels.customerWorkspace.statusLabel,
                openInvoice: invoiceLabels.customerWorkspace.showDetails,
                downloadPdf: invoiceLabels.actions.downloadPdf,
                openReceipt: invoiceLabels.actions.openReceipt,
                stripeBound: portfolio.mySubscription,
                stripeUnbound: portfolio.detailsUnavailable,
                statusPaid: portfolio.invoiceStatusPaid,
                statusOpen: portfolio.invoiceStatusOpen,
                statusDraft: portfolio.invoiceStatusDraft,
                statusVoid: portfolio.invoiceStatusVoid,
                statusUncollectible: portfolio.invoiceStatusUncollectible,
                statusUnknown: portfolio.invoiceStatusUnknown,
              }}
            />
          </div>
        ) : null}

        {activeTab === "payment" ? (
          <div className="space-y-4">
            <section className={AppLayoutClasses.card}>
              <h3 className={AppPremiumShell.sectionTitle}>{portfolio.paymentMethodsTitle}</h3>
              <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                {portfolio.paymentMethodsBody}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <AipifyStatusBadge kind={statusKind(shownStatusKey)} label={packageStatus} />
                <button
                  type="button"
                  disabled={portalPending}
                  onClick={() => void openPaymentPortal()}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--app-primary)] px-4 text-sm font-semibold text-white disabled:opacity-60 ${AppPremiumShell.focusRing}`}
                >
                  <CreditCard aria-hidden className="size-4" />
                  {portfolio.paymentPortalCta}
                </button>
              </div>
              {portalError ? (
                <p className="mt-3 text-sm text-[#C24141]">{portfolio.paymentPortalUnavailable}</p>
              ) : null}
            </section>

            <section className={AppLayoutClasses.card}>
              <h3 className={AppPremiumShell.sectionTitle}>{portfolio.paymentInvoiceAddress}</h3>
              {paymentAddressLine && invoiceProfile?.isCompleteLegalBillingProfile ? (
                <p className="mt-2 text-sm text-[var(--app-text)]">{paymentAddressLine}</p>
              ) : invoiceProfilePartial ? (
                <div className="mt-2 space-y-2">
                  <AipifyStatusBadge
                    kind="needs_attention"
                    label={portfolio.paymentAddressPartial}
                  />
                  {partialAddressLine ? (
                    <p className="text-sm text-[var(--app-text-muted)]">{partialAddressLine}</p>
                  ) : null}
                  <p className="text-sm text-[var(--app-text-muted)]">
                    {portfolio.paymentAddressPartialHint}
                  </p>
                  <p className="text-sm font-medium text-[var(--app-text)]">
                    {portfolio.paymentAddressCompleteCta}
                  </p>
                </div>
              ) : (
                <p className="mt-2 text-sm text-[var(--app-text-muted)]">
                  {portfolio.paymentAddressUnavailable}
                </p>
              )}
            </section>

            <section className={AppLayoutClasses.card}>
              <h3 className={AppPremiumShell.sectionTitle}>{portfolio.paymentUpcoming}</h3>
              <p className="mt-2 text-sm tabular-nums text-[var(--app-text)]">
                {renewal === "lifetime"
                  ? portfolio.noRenewal
                  : effectiveRenewalDate
                    ? formatDate(effectiveRenewalDate, locale)
                    : unverified}
              </p>
              {renewal === "lifetime" && salesPartnerRenewalLabel ? (
                <p className="mt-2 text-sm font-medium text-[var(--app-text)]">
                  {salesPartnerRenewalLabel}
                </p>
              ) : null}
              {fixedCostLabel ? (
                <p className="mt-1 text-sm tabular-nums text-[var(--app-text-muted)]">
                  {portfolio.kpiFixedCosts}: {fixedCostLabel}
                </p>
              ) : null}
              {openInvoiceLabel ? (
                <p className="mt-1 text-sm tabular-nums text-[var(--app-text-muted)]">
                  {portfolio.kpiOpenInvoices}: {openInvoiceLabel}
                </p>
              ) : null}
            </section>
          </div>
        ) : null}
      </div>
    </div>
  );
}
