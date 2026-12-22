"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  Link2,
  Package,
  ShoppingBag,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { GuidedEmptyState, SalesActionCard, SalesExperienceHero, SalesGuidanceStepper } from "./sales-experience";
import type { EmptyStateModel, GuidanceStepModel, SalesHeroModel, SuggestionModel } from "./sales-experience";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { certifiedSellerSignaturePartnerActive } from "@/lib/certified-sales-partner/certified-seller-badge-gate";
import { SELLER_ACADEMY_HUB_ROUTE } from "@/lib/certified-sales-partner/academy/seller-academy-journey";
import { buildCspPublicLinkPath } from "@/lib/certified-sales-partner/attribution-policy";
import {
  cspProductDisplayName,
  cspProductDisplayNameMap,
  getLocalizedCspCatalogProducts,
} from "@/lib/certified-sales-partner/product-catalog-display";
import { sellerRegisterProductDisplayName } from "@/lib/marketing-materials/product-names";
import { ACADEMY_VISIBLE_PRODUCT_TABS } from "@/lib/certified-sales-partner/academy/product-presentation";
import { fillAcademyTemplate } from "@/lib/certified-sales-partner/academy/fill-template";
import {
  academyProductDisplayName,
  isAcademyProductId,
  resolveAcademyCatalogTitle,
} from "@/lib/certified-sales-partner/academy/product-labels";
import { isCspShareLocale } from "@/lib/certified-sales-partner/share-locale";
import { matchCustomerActiveLocale } from "@/lib/i18n/customer-active-locale-registry";
import {
  CSP_SALES_MATERIAL_CATEGORIES,
  getPublishedProductImage,
  listPublishedSalesCopyForLocale,
  listPublishedSalesMaterials,
} from "@/lib/certified-sales-partner/sales-materials-catalog";
import { LOCALES, LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import {
  buildCspSocialShareUrl,
  composeCspShareText,
  cspSocialPlatformSupportsWebShare,
  type CspSocialPlatform,
} from "@/lib/certified-sales-partner/social-share";
import {
  parseCspCustomerRows,
  sellerListDisplayTimeZone,
  uniqueCspCurrencies,
  uniqueCspProductKeys,
  type CspCustomerRow,
} from "@/lib/certified-sales-partner/partner-leads-customers";
import {
  deriveCspNextAction,
  filterCspSaleRows,
  parseCspSaleRows,
  parseCspSettlementRows,
  type CspSaleRow,
  type CspSettlementRow,
} from "@/lib/certified-sales-partner/portal-view";
import { readCspResponse } from "@/lib/certified-sales-partner/ui-support";
import { classifyBillingInterval, presentSaleEarn } from "@/lib/certified-sales-partner/earn-interval-gate";
import { AipifyCard, AipifyStatCard, AipifyStatusBadge } from "./design";
import {
  formatLedgerPercent,
  ledgerNumericText,
} from "@/lib/sales-partner-commercial-product/ledger-numeric-display";
import { AcademyCertificatesHero } from "@/components/app/sales-partner/AcademyCertificatesHero";
import { CertifiedSalesPartnerSignaturePreview } from "./CertifiedSalesPartnerSignaturePreview";
import { CspSocialPlatformPicker } from "./CspSocialPlatformPicker";
import { writeClipboard } from "./csp-sales-links-client";
import { useCspPortal } from "./CertifiedSalesPartnerWorkspacePanel";
import { CspPortalUnavailableFallback } from "./CspPortalSessionProvider";
import { CommissionStatementPreview } from "@/components/certified-sales-partner/CommissionStatementPreview";
import type { SettlementStatementLabels } from "@/lib/certified-sales-partner/settlement-statement-labels";

/** Shared label shapes — built from `partnersPortal.certifiedSalesPartner.*` (see csp-workspace-labels.ts). */
export type CspStatusLabels = Record<string, string>;

export type CspOverviewLabels = {
  title: string;
  welcome: string;
  welcomeFallback: string;
  intro: string;
  shortcutSales: string;
  shortcutLinks: string;
  shortcutCerts: string;
  shortcutProfile: string;
  shortcutProducts: string;
  shortcutMaterials: string;
  shortcutAcademy: string;
  openShortcut: string;
  statusLabel: string;
  partnerStatus: CspStatusLabels;
  certificationsLabel: string;
  /** Template with {passed} and {total}. */
  certificationsValue: string;
  certificationsNone: string;
  linksLabel: string;
  salesLabel: string;
  salesNone: string;
  customersLabel: string;
  customersUnavailable: string;
  awaitingEarningLabel: string;
  earnedCommissionLabel: string;
  paidCommissionLabel: string;
  financialUnavailable: string;
  balanceLabel: string;
  balanceNone: string;
  kompisTitle: string;
  kompisBody: string;
  nextTitle: string;
  nextBody: CspStatusLabels;
  nextCta: CspStatusLabels;
};

export type CspCertificationsLabels = {
  title: string;
  intro: string;
  heroEyebrow: string;
  heroTitle: string;
  heroDescription: string;
  heroCta: string;
  heroImageAlt: string;
  productCol: string;
  statusCol: string;
  scoreCol: string;
  passedOnCol: string;
  requirementCol: string;
  passRequirement: string;
  unknownRequirement: string;
  notRecorded: string;
  status: CspStatusLabels;
  download: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  unknownProduct: string;
  signatureTitle: string;
  signatureIntro: string;
  signatureLockedNote: string;
  signatureBadgeActive: string;
  signatureBadgeInactive: string;
  signatureCopyHtml: string;
  signatureCopyText: string;
  signatureCopyLink: string;
  signatureMissing: string;
  signatureCopied: string;
  signatureNameMissing: string;
  signatureCompanyMissing: string;
  signatureVerifyLabel: string;
  signatureSalesPage: string;
  signatureAipifySite: string;
  overallTitle: string;
  overallPassed: string;
  overallInProgress: string;
  overallRemaining: string;
};

export type CspSalesLabels = {
  title: string;
  intro: string;
  productCol: string;
  unknownProduct: string;
  statusCol: string;
  intervalCol: string;
  intervalMonthly: string;
  intervalAnnual: string;
  intervalOneTime: string;
  intervalUnknown: string;
  periodsCol: string;
  periodsUnknown: string;
  commissionCol: string;
  registeredCol: string;
  status: CspStatusLabels;
  commissionPending: string;
  emptyTitle: string;
  emptyBody: string;
  emptyCta: string;
  loadError: string;
  retry: string;
  searchLabel: string;
  searchPlaceholder: string;
  filterStatusLabel: string;
  filterAllStatuses: string;
  productFilterLabel: string;
  productFilterAll: string;
  dateFromLabel: string;
  dateToLabel: string;
  currencyFilterLabel: string;
  currencyFilterAll: string;
  resultCount: string;
  noMatchTitle: string;
  noMatchBody: string;
  clearFilters: string;
  unavailable: string;
};

export type CspSettlementsLabels = {
  title: string;
  intro: string;
  periodCol: string;
  statusCol: string;
  linesCol: string;
  totalCol: string;
  status: CspStatusLabels;
  balanceTitle: string;
  balanceNone: string;
  emptyTitle: string;
  emptyBody: string;
  loadError: string;
  retry: string;
  unavailable: string;
};

export type CspMarketingLabels = {
  askKompis: string;
  filterSalesPartner: string;
  title: string;
  intro: string;
  centerTitle: string;
  centerIntro: string;
  tabBanners: string;
  tabTexts: string;
  tabShare: string;
  bannerIntro: string;
  bannerNotPublished: string;
  bannerCopyHtml: string;
  bannerHtmlCopied: string;
  bannerFormats: Record<string, string>;
  marketingLocaleNote: string;
  copyTextAndLink: string;
  certRequired: string;
  productName: Record<string, string>;
  linkTitle: string;
  linkEmpty: string;
  linkCta: string;
  assetsTitle: string;
  assetsEmptyTitle: string;
  assetsEmptyBody: string;
  productTabs: string;
  localeTabs: string;
  voiceNote: string;
  signatureNote: string;
  filterKompisWeb: string;
  filterKompisBedrift: string;
  filterVoice: string;
  materialsTitle: string;
  materialsIntro: string;
  materialsDownload: string;
  materialsCopy: string;
  materialsCopied: string;
  materialsEmptyCategory: string;
  materialsLanguageNote: string;
  toolsTab: string;
  libraryTab: string;
  missingLocale: string;
  materialsCategories: Record<string, string>;
  social: import("./CspSocialPlatformPicker").CspSocialPickerLabels;
  shareWorkspaceTitle: string;
  shareCopyText: string;
  shareCopyLink: string;
  shareDownloadImage: string;
  shareOpen: string;
  shareNoWeb: string;
  shareTextCopied: string;
  shareLinkCopied: string;
  sharePickPlatform: string;
  shareApprovedCopy: string;
  shareNoCopy: string;
  shareNoImage: string;
  sharePreview: string;
};

export const CARD = "rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm";
export const TH = "px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]";
export const TD = "px-3 py-2 text-sm text-[color:var(--aipify-text-primary)]";

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

export function formatMoney(amount: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

/** Confirmed empty commission balance — Global Design Standard: NOK 0,00. */
export function formatEmptyCommissionBalance(currency = "NOK"): string {
  if (currency === "NOK") return "NOK 0,00";
  return formatMoney(0, currency, "nb-NO");
}

function parseSellerListInstant(value: string): Date | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const normalized =
    /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(trimmed)
      ? `${trimmed.replace(" ", "T")}Z`
      : trimmed;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function sellerListDateLocale(locale: string): string {
  const key = locale.trim().toLowerCase().split("-")[0] ?? "en";
  if (key === "en") return "en-GB";
  if (key === "no") return "nb-NO";
  if (key === "sv") return "sv-SE";
  if (key === "da") return "da-DK";
  if (key === "pl") return "pl-PL";
  if (key === "uk") return "uk-UA";
  if (key === "es") return "es-ES";
  return locale;
}

export function formatDate(
  value: string | null,
  locale: string,
  month: boolean,
  emptyFallback: string,
): string {
  if (!value) return emptyFallback;
  const d = parseSellerListInstant(value);
  if (!d) return emptyFallback;
  try {
    return new Intl.DateTimeFormat(
      sellerListDateLocale(locale),
      month
        ? { year: "numeric", month: "long", timeZone: "UTC" }
        : { dateStyle: "medium", timeZone: sellerListDisplayTimeZone() },
    ).format(d);
  } catch {
    return emptyFallback;
  }
}

export function lookup(map: CspStatusLabels, key: string | null): string {
  return (key && map[key]) || map.unknown || "";
}

function Icon({ kind }: { kind: "ok" | "info" | "warn" }) {
  const common = {
    "aria-hidden": true as const,
    viewBox: "0 0 24 24",
    className: "h-4 w-4 shrink-0",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (kind === "ok") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <path d="m8 12.5 2.8 2.8L16 9.5" />
      </svg>
    );
  }
  if (kind === "warn") {
    return (
      <svg {...common}>
        <path d="M12 3 2.5 20h19L12 3Z" />
        <path d="M12 10v4.5M12 17.5v.01" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function Pill({ kind, children }: { kind: "ok" | "info" | "warn"; children: ReactNode }) {
  const tone =
    kind === "ok"
      ? "border-teal-300 bg-teal-50 text-teal-900"
      : kind === "warn"
        ? "border-orange-300 bg-orange-50 text-orange-900"
        : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)] text-[color:var(--aipify-text-secondary)]";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${tone}`}>
      <Icon kind={kind} />
      {children}
    </span>
  );
}

export function EmptyState({ title, body, cta, href }: { title: string; body: string; cta?: string; href?: string }) {
  const model: EmptyStateModel = {
    title,
    body,
    action: cta && href ? { href, label: cta } : undefined,
  };
  return <GuidedEmptyState model={model} />;
}

function Metric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-subtle)] p-4">
      <dt className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-muted)]">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-[color:var(--aipify-text-primary)]">{children}</dd>
    </div>
  );
}

function BalanceText({
  balances,
  none,
  locale,
  emptyAsZero = false,
}: {
  balances: Record<string, number>;
  none: string;
  locale: string;
  /** When Core returned a ready portal with no ledger rows — show NOK 0,00 as the value. */
  emptyAsZero?: boolean;
}) {
  const entries = Object.entries(balances);
  if (entries.length === 0) {
    return <>{emptyAsZero ? formatEmptyCommissionBalance("NOK") : none}</>;
  }
  return (
    <>
      {entries
        .map(([currency, amount]) =>
          amount === 0 && currency === "NOK"
            ? formatEmptyCommissionBalance("NOK")
            : formatMoney(amount, currency, locale),
        )
        .join(" · ")}
    </>
  );
}

export type CspHomeExperience = {
  hero: SalesHeroModel;
  stepsLabel: string;
  whyLabel: string;
  sayLabel: string;
  exampleLabel: string;
  notice: string;
  steps: GuidanceStepModel[];
  suggestionsTitle: string;
  suggestionNotice: string;
  suggestions: SuggestionModel[];
  metricsNote: string;
};

const AWAITING_SALE_STATUSES = new Set([
  "registered_awaiting_second_payment",
  "pending_possible",
]);

/** Partner dashboard — real metrics from the Core portal bundle; absent data is never faked. */
export function CertifiedSalesPartnerOverviewPanel({
  labels,
  locale,
  experience,
}: {
  labels: CspOverviewLabels;
  locale: string;
  experience?: CspHomeExperience;
}) {
  const portal = useCspPortal();
  const { state: customersState } = useCspList<CspCustomerRow>(
    "/api/certified-sales-partner/customers",
    parseCspCustomerRows,
    portal !== null,
  );
  if (!portal) return <CspPortalUnavailableFallback />;

  const next = deriveCspNextAction(portal);
  const status = portal.overview.partnerStatus;
  const approved = status === "approved" || status === "active" || status === "certified";
  const activeLinks = portal.links.filter((l) => l.active).length;
  const firstName = (portal.overview.displayName ?? "").trim().split(/\s+/)[0] || null;
  const welcome = firstName
    ? fill(labels.welcome, { name: firstName })
    : labels.welcomeFallback;
  const certValue =
    portal.publishedProductCount === 0
      ? labels.certificationsNone
      : fill(labels.certificationsValue, {
          passed: portal.passedCertificationCount,
          total: portal.publishedProductCount,
        });

  const awaitingSaleCount = Object.entries(portal.salesByStatus).reduce(
    (sum, [key, count]) => (AWAITING_SALE_STATUSES.has(key) ? sum + count : sum),
    0,
  );
  const paidSaleCount = portal.salesByStatus.paid ?? 0;
  const ledgerEntries = Object.entries(portal.ledgerByCurrency);
  const ledgerEmpty = ledgerEntries.length === 0 || ledgerEntries.every(([, amount]) => amount === 0);

  const customersValue =
    customersState.phase === "ready"
      ? customersState.rows.length
      : customersState.phase === "error"
        ? labels.customersUnavailable
        : "…";

  const navCards = [
    { href: "/app/sales-partner/products", label: labels.shortcutProducts, icon: Package },
    { href: "/app/sales-partner/materials", label: labels.shortcutMaterials, icon: BookOpen },
    { href: "/app/sales-partner/academy", label: labels.shortcutAcademy, icon: GraduationCap },
  ] as const;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="csp-overview-title" className="text-2xl font-semibold tracking-tight text-[#20283A]">
            {welcome}
          </h2>
          <p className="mt-1 text-sm text-[#667085]">
            {labels.intro}
            <span className="mx-2 text-[#E3E5EF]" aria-hidden>
              ·
            </span>
            <span className="sr-only">{labels.statusLabel}: </span>
            <AipifyStatusBadge tone={approved ? "success" : "info"} label={lookup(labels.partnerStatus, status)} />
          </p>
        </div>
      </div>

      <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <AipifyStatCard
          label={labels.certificationsLabel}
          value={certValue}
          icon={<GraduationCap className="h-5 w-5" aria-hidden />}
        />
        <AipifyStatCard
          label={labels.linksLabel}
          value={activeLinks}
          icon={<Link2 className="h-5 w-5" aria-hidden />}
        />
        <AipifyStatCard
          label={labels.salesLabel}
          value={portal.salesTotal}
          hint={portal.salesTotal === 0 ? labels.salesNone : undefined}
          icon={<ShoppingBag className="h-5 w-5" aria-hidden />}
        />
        <AipifyStatCard
          label={labels.customersLabel}
          value={customersValue}
          icon={<Users className="h-5 w-5" aria-hidden />}
        />
      </dl>

      <dl className="grid gap-3 sm:grid-cols-3">
        <AipifyStatCard
          label={labels.awaitingEarningLabel}
          value={
            awaitingSaleCount === 0
              ? formatEmptyCommissionBalance("NOK")
              : labels.financialUnavailable
          }
          icon={<Wallet className="h-5 w-5" aria-hidden />}
        />
        <AipifyStatCard
          label={labels.earnedCommissionLabel}
          value={
            <BalanceText
              balances={portal.ledgerByCurrency}
              none={labels.balanceNone}
              locale={locale}
              emptyAsZero
            />
          }
          hint={ledgerEmpty ? labels.balanceNone : undefined}
          icon={<Wallet className="h-5 w-5" aria-hidden />}
        />
        <AipifyStatCard
          label={labels.paidCommissionLabel}
          value={
            paidSaleCount === 0 ? formatEmptyCommissionBalance("NOK") : labels.financialUnavailable
          }
          icon={<Wallet className="h-5 w-5" aria-hidden />}
        />
      </dl>

      <AipifyCard aria-labelledby="csp-next-title">
        <h2 id="csp-next-title" className="text-lg font-semibold text-[#20283A]">
          {labels.nextTitle}
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#667085]">{labels.nextBody[next.key]}</p>
        {next.href && labels.nextCta[next.key] ? (
          <Link
            href={next.href}
            className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#7C3AED] px-4 text-sm font-semibold text-white"
          >
            {labels.nextCta[next.key]}
          </Link>
        ) : null}
      </AipifyCard>

      <section
        className="rounded-2xl border border-[#E3E5EF] bg-[#F0EAFE] p-5 sm:p-6"
        aria-labelledby="csp-kompis-title"
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#7C3AED]">
            <Sparkles className="h-4 w-4" aria-hidden />
          </span>
          <div>
            <h2 id="csp-kompis-title" className="text-lg font-semibold text-[#7C3AED]">
              {labels.kompisTitle}
            </h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-[#667085]">{labels.kompisBody}</p>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {navCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-2xl border border-[#E3E5EF] bg-white p-5 shadow-sm transition hover:border-[#C4B5FD]"
            >
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h3 className="text-base font-semibold text-[#20283A]">{item.label}</h3>
                  <p className="mt-0.5 text-sm font-semibold text-[#7C3AED]">
                    {labels.openShortcut} ↗
                  </p>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {experience ? (
        <details className="rounded-2xl border border-[#E8E4F2] bg-white p-4 open:pb-5">
          <summary className="cursor-pointer text-sm font-semibold text-[#1E293B]">
            {experience.stepsLabel}
          </summary>
          <div className="mt-4 space-y-5">
            <SalesGuidanceStepper
              label={experience.stepsLabel}
              steps={experience.steps}
              whyLabel={experience.whyLabel}
              sayLabel={experience.sayLabel}
              exampleLabel={experience.exampleLabel}
              notice={experience.notice}
            />
            <section aria-labelledby="csp-today-title" className="space-y-3">
              <div>
                <h2 id="csp-today-title" className="text-lg font-semibold text-[#1E293B]">
                  {experience.suggestionsTitle}
                </h2>
                <p className="mt-1 text-sm text-[#64748B]">{experience.suggestionNotice}</p>
              </div>
              <div className="grid gap-3 lg:grid-cols-3">
                {experience.suggestions.map((item) => (
                  <SalesActionCard key={item.id} title={item.title} body={item.body} action={item.action} />
                ))}
              </div>
            </section>
          </div>
        </details>
      ) : null}
    </div>
  );
}

/** Certifications page — per-product status from the Core portal bundle. */
export function CertifiedSalesPartnerCertificationsPanel({
  labels,
  locale,
  hideHeader = false,
}: {
  labels: CspCertificationsLabels;
  locale: string;
  hideHeader?: boolean;
}) {
  const portal = useCspPortal();
  const names = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of getLocalizedCspCatalogProducts(locale)) map[p.key] = p.title;
    for (const key of ACADEMY_VISIBLE_PRODUCT_TABS) {
      map[key] = cspProductDisplayName(key, locale) ?? academyProductDisplayName(key, locale);
    }
    return map;
  }, [locale]);
  const [issuerByProductKey, setIssuerByProductKey] = useState<
    Record<string, { kind: "platform" | "company"; name: string }>
  >({});
  const [titleByProductKey, setTitleByProductKey] = useState<Record<string, string>>({});
  const [requirementByProductKey, setRequirementByProductKey] = useState<
    Record<string, { passCorrect: number; total: number; pct: number }>
  >({});
  const [catalogRequirementByProductKey, setCatalogRequirementByProductKey] = useState<
    Record<string, { passCorrect: number; total: number; pct: number }>
  >({});
  const [learnerCertificates, setLearnerCertificates] = useState<{
    partnerId: string | null;
    partnerStatus: string | null;
    partnerActive: boolean;
    displayName: string | null;
    certificates: {
      productKey?: string;
      status?: string;
      score?: number | null;
      passedAt?: string | null;
      title?: string;
      issuerKind?: "platform" | "company";
      issuerName?: string;
      certificateId?: string;
      verifyPath?: string;
      passRequirement?: { passCorrect?: number; total?: number; pct?: number } | null;
    }[];
  } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/academy/courses?locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          courses?: {
            courseKey?: string;
            productKey?: string;
            title?: string;
            examQuestionCount?: number;
            passCorrect?: number;
            passScorePct?: number;
            issuer?: { kind?: string; legalName?: string };
          }[];
        };
        if (cancelled || !Array.isArray(data.courses)) return;
        const next: Record<string, { kind: "platform" | "company"; name: string }> = {};
        const titles: Record<string, string> = {};
        const requirements: Record<string, { passCorrect: number; total: number; pct: number }> = {};
        for (const course of data.courses) {
          if (!course.productKey) continue;
          if (course.issuer?.legalName) {
            next[course.productKey] = {
              kind: course.issuer.kind === "company" ? "company" : "platform",
              name: course.issuer.legalName,
            };
          }
          titles[course.productKey] = resolveAcademyCatalogTitle({
            title: course.title,
            productKey: course.productKey,
            courseKey: course.courseKey,
            locale,
          });
          if (
            typeof course.examQuestionCount === "number" &&
            course.examQuestionCount > 0 &&
            typeof course.passCorrect === "number" &&
            course.passCorrect >= 0 &&
            typeof course.passScorePct === "number" &&
            Number.isFinite(course.passScorePct) &&
            course.passScorePct >= 0
          ) {
            requirements[course.productKey] = {
              passCorrect: course.passCorrect,
              total: course.examQuestionCount,
              pct: course.passScorePct,
            };
          }
        }
        setIssuerByProductKey(next);
        setTitleByProductKey(titles);
        setCatalogRequirementByProductKey(requirements);
      } catch {
        // Signature stays on platform badges when catalog is unavailable.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/academy/certificates?locale=${encodeURIComponent(locale)}`,
          { credentials: "same-origin" },
        );
        const data = (await res.json().catch(() => ({}))) as {
          partnerId?: string;
          partnerStatus?: string;
          partnerActive?: boolean;
          displayName?: string;
          certificates?: {
            productKey?: string;
            status?: string;
            score?: number | null;
            passedAt?: string | null;
            title?: string;
            issuerKind?: "platform" | "company";
            issuerName?: string;
            certificateId?: string;
            verifyPath?: string;
            passRequirement?: { passCorrect?: number; total?: number; pct?: number } | null;
          }[];
        };
        if (cancelled) return;
        if (!res.ok) {
          setLearnerCertificates({
            partnerId: null,
            partnerStatus: null,
            partnerActive: false,
            displayName: null,
            certificates: [],
          });
          return;
        }
        const certificates = Array.isArray(data.certificates) ? data.certificates : [];
        setLearnerCertificates({
          partnerId: typeof data.partnerId === "string" ? data.partnerId : null,
          partnerStatus: typeof data.partnerStatus === "string" ? data.partnerStatus : null,
          partnerActive: data.partnerActive === true,
          displayName: typeof data.displayName === "string" ? data.displayName : null,
          certificates,
        });
        setRequirementByProductKey((current) => {
          const next = { ...current };
          for (const cert of certificates) {
            const key = cert.productKey?.trim();
            const requirement = cert.passRequirement;
            if (
              !key ||
              !requirement ||
              typeof requirement.passCorrect !== "number" ||
              typeof requirement.total !== "number" ||
              typeof requirement.pct !== "number" ||
              requirement.total <= 0 ||
              requirement.pct < 0
            ) {
              continue;
            }
            next[key] = {
              passCorrect: requirement.passCorrect,
              total: requirement.total,
              pct: requirement.pct,
            };
          }
          return next;
        });
      } catch {
        if (!cancelled) {
          setLearnerCertificates({
            partnerId: null,
            partnerStatus: null,
            partnerActive: false,
            displayName: null,
            certificates: [],
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale]);
  if (!portal && learnerCertificates === null) {
    return (
      <div className="flex min-h-[200px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  const publishedKeys = new Set(
    (portal?.overview.products ?? []).map((product) => product.productKey).filter(Boolean),
  );
  const academyFamilyKeys = [
    ...ACADEMY_VISIBLE_PRODUCT_TABS,
    ...Object.keys(titleByProductKey).filter(
      (key) => !(ACADEMY_VISIBLE_PRODUCT_TABS as readonly string[]).includes(key),
    ),
  ];
  const rows = (() => {
    const byKey = new Map<
      string,
      {
        key: string;
        status: string;
        score: number | null;
        passedAt: string | null;
        productKey: string | null;
      }
    >();
    for (const key of academyFamilyKeys) {
      byKey.set(key, {
        key,
        status: "not_started",
        score: null,
        passedAt: null,
        productKey: key,
      });
    }
    if (portal) {
      for (const product of portal.overview.products) {
        const key = product.productKey ?? product.id ?? "";
        if (!key) continue;
        const cert = portal.overview.certifications.find(
          (c) =>
            (product.id !== null && c.productId === product.id) ||
            (product.productKey !== null && c.productKey === product.productKey),
        );
        byKey.set(key, {
          key,
          status: cert?.status ?? product.certificationStatus ?? "not_started",
          score: cert?.score ?? null,
          passedAt: cert?.passedAt ?? null,
          productKey: product.productKey ?? key,
        });
      }
      for (const cert of portal.overview.certifications) {
        const certProductKey = cert.productKey;
        if (!certProductKey || publishedKeys.has(certProductKey) || byKey.has(certProductKey)) {
          const existing = certProductKey ? byKey.get(certProductKey) : null;
          if (existing && certProductKey) {
            byKey.set(certProductKey, {
              ...existing,
              status: cert.status ?? existing.status,
              score: cert.score,
              passedAt: cert.passedAt,
            });
          }
          continue;
        }
        byKey.set(certProductKey, {
          key: certProductKey,
          status: cert.status ?? "not_started",
          score: cert.score,
          passedAt: cert.passedAt,
          productKey: certProductKey,
        });
      }
    }
    for (const cert of learnerCertificates?.certificates ?? []) {
      if (!cert.productKey) continue;
      byKey.set(cert.productKey, {
        key: cert.productKey,
        status: cert.status ?? "passed",
        score: cert.score ?? null,
        passedAt: cert.passedAt ?? null,
        productKey: cert.productKey,
      });
    }
    return [...byKey.values()];
  })();

  const certifiedProductKeys = rows
    .filter((row) => row.status === "passed" && typeof row.productKey === "string" && row.productKey.length > 0)
    .map((row) => row.productKey as string);
  const partnerActive = portal
    ? certifiedSellerSignaturePartnerActive({
        cspStatus: portal.overview.partnerStatus,
      })
    : learnerCertificates?.partnerActive === true;
  const partnerId = portal?.overview.partnerId ?? learnerCertificates?.partnerId ?? null;
  const verifyUrlByProductKey: Record<string, string> = {};
  if (portal && partnerId) {
    for (const productKey of certifiedProductKeys) {
      verifyUrlByProductKey[productKey] =
        `https://app.aipify.ai/partners/academy/verify/${encodeURIComponent(`${productKey}-${partnerId}`)}`;
    }
  }
  if (!portal) {
    for (const cert of learnerCertificates?.certificates ?? []) {
      if (cert.productKey && cert.verifyPath) {
        verifyUrlByProductKey[cert.productKey] = `https://app.aipify.ai${cert.verifyPath}`;
      }
    }
  }
  const platformCertKeys = certifiedProductKeys.filter(
    (key) => key === "kompis_web" || key === "kompis_bedrift" || key === "sales_partner",
  );
  const hasPlatformCert = platformCertKeys.length > 0;
  const salesProductKey =
    (["kompis_web", "kompis_bedrift", "sales_partner"] as const).find((key) =>
      platformCertKeys.includes(key),
    ) ?? null;
  const companyIssuerName =
    certifiedProductKeys
      .map((key) => issuerByProductKey[key])
      .find((issuer) => issuer?.kind === "company")?.name ?? null;
  const activeLink = portal?.links.find((link) => link.active && link.code);
  const salesLink =
    salesProductKey && activeLink?.code
      ? `https://aipify.ai/p/${encodeURIComponent(activeLink.code)}/${encodeURIComponent(salesProductKey)}?channel=referral_link&lang=${encodeURIComponent(locale)}`
      : null;
  const overallPassed = rows.filter((row) => row.status === "passed").length;
  const overallInProgress = rows.filter((row) => row.status === "in_progress").length;
  const overallRemaining = rows.filter(
    (row) => row.status !== "passed" && row.status !== "in_progress",
  ).length;

  return (
    <div className="space-y-6">
      <AcademyCertificatesHero
        labels={{
          heroEyebrow: labels.heroEyebrow,
          heroTitle: labels.heroTitle,
          heroDescription: labels.heroDescription,
          heroCta: labels.heroCta,
          heroImageAlt: labels.heroImageAlt,
        }}
      />
      {rows.length > 0 ? (
        <section aria-labelledby="csp-certs-overall-title" className="space-y-3">
          <h2 id="csp-certs-overall-title" className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.overallTitle}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <AipifyStatCard label={labels.overallPassed} value={String(overallPassed)} />
            <AipifyStatCard label={labels.overallInProgress} value={String(overallInProgress)} />
            <AipifyStatCard label={labels.overallRemaining} value={String(overallRemaining)} />
          </div>
        </section>
      ) : null}
      <section className={CARD} aria-labelledby="csp-certs-title">
        {hideHeader ? (
          <h2 id="csp-certs-title" className="sr-only">
            {labels.title}
          </h2>
        ) : (
          <>
            <h2 id="csp-certs-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
              {labels.title}
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
          </>
        )}
        {rows.length === 0 ? (
          <div className="mt-4">
            <EmptyState title={labels.emptyTitle} body={labels.emptyBody} cta={labels.emptyCta} href={SELLER_ACADEMY_HUB_ROUTE} />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full divide-y divide-[color:var(--aipify-border)]">
              <thead>
                <tr>
                  <th className={TH}>{labels.productCol}</th>
                  <th className={TH}>{labels.statusCol}</th>
                  <th className={TH}>{labels.requirementCol}</th>
                  <th className={TH}>{labels.scoreCol}</th>
                  <th className={TH}>{labels.passedOnCol}</th>
                  <th className={TH}>
                    <span className="sr-only">{labels.download}</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--aipify-border)]">
                {rows.map((row) => {
                  const passed = row.status === "passed";
                  const requirement = passed
                    ? requirementByProductKey[row.key]
                    : catalogRequirementByProductKey[row.key];
                  const requirementText = requirement
                    ? fillAcademyTemplate(labels.passRequirement, {
                        passCorrect: String(requirement.passCorrect),
                        total: String(requirement.total),
                        pct: new Intl.NumberFormat(locale, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }).format(requirement.pct),
                      })
                    : passed
                      ? labels.unknownRequirement
                      : labels.notRecorded;
                  return (
                    <tr key={row.key}>
                      <td className={TD}>
                        {names[row.key] ??
                          cspProductDisplayName(row.key, locale) ??
                          titleByProductKey[row.key] ??
                          (isAcademyProductId(row.key)
                            ? academyProductDisplayName(row.key, locale)
                            : labels.unknownProduct)}
                      </td>
                      <td className={TD}>
                        <AipifyStatusBadge
                          tone={passed ? "success" : row.status === "expired" || row.status === "revoked" ? "warning" : "info"}
                          label={labels.status[row.status] ?? labels.status.unknown}
                          icon={<Icon kind={passed ? "ok" : row.status === "expired" || row.status === "revoked" ? "warn" : "info"} />}
                        />
                      </td>
                      <td className={TD}>{requirementText}</td>
                      <td className={TD}>
                        {row.score === null
                          ? labels.notRecorded
                          : ledgerNumericText(formatLedgerPercent(row.score, locale), labels.notRecorded)}
                      </td>
                      <td className={TD}>
                        {row.passedAt ? formatDate(row.passedAt, locale, false, labels.notRecorded) : labels.notRecorded}
                      </td>
                      <td className={TD}>
                        {passed && row.productKey ? (
                          <a
                            href={`/api/certified-sales-partner/academy/certificate?locale=${encodeURIComponent(locale)}&product_key=${encodeURIComponent(row.productKey)}`}
                            className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                          >
                            {labels.download}
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <CertifiedSalesPartnerSignaturePreview
        labels={{
          title: labels.signatureTitle,
          intro: labels.signatureIntro,
          lockedNote: labels.signatureLockedNote,
          badgeActive: labels.signatureBadgeActive,
          badgeInactive: labels.signatureBadgeInactive,
          copyHtml: labels.signatureCopyHtml,
          copyText: labels.signatureCopyText,
          copyLink: labels.signatureCopyLink,
          missingRequirements: labels.signatureMissing,
          copied: labels.signatureCopied,
          nameMissing: labels.signatureNameMissing,
          companyMissing: labels.signatureCompanyMissing,
          verifyLabel: labels.signatureVerifyLabel,
          salesPageLabel: labels.signatureSalesPage,
          aipifySite: labels.signatureAipifySite,
        }}
        certificationActive={certifiedProductKeys.length > 0}
        partnerActive={partnerActive}
        partnerName={portal?.overview.displayName ?? learnerCertificates?.displayName ?? ""}
        companyName={
          companyIssuerName && !hasPlatformCert
            ? companyIssuerName
            : hasPlatformCert
              ? portal?.overview.legalBusinessName ?? ""
              : ""
        }
        productLabel={
          salesProductKey
            ? names[salesProductKey] ??
              (isAcademyProductId(salesProductKey)
                ? academyProductDisplayName(salesProductKey, locale)
                : "")
            : ""
        }
        certifiedProductKeys={certifiedProductKeys}
        issuerByProductKey={issuerByProductKey}
        productLabelByKey={titleByProductKey}
        verifyUrlByProductKey={verifyUrlByProductKey}
        locale={locale}
        salesLink={salesLink}
      />
    </div>
  );
}

type ListState<T> = { phase: "loading" } | { phase: "error" } | { phase: "ready"; rows: T[] };

export function useCspList<T>(url: string, parse: (payload: unknown) => T[], enabled: boolean) {
  const [state, setState] = useState<ListState<T>>({ phase: "loading" });
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState({ phase: "loading" });
    (async () => {
      try {
        const res = await fetch(url, { cache: "no-store" });
        const outcome = await readCspResponse(res);
        if (cancelled) return;
        setState(outcome.kind === "ready" ? { phase: "ready", rows: parse(outcome.body) } : { phase: "error" });
      } catch {
        if (!cancelled) setState({ phase: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
    // `parse` is a stable module-level function.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, enabled, nonce]);
  return { state, reload: () => setNonce((n) => n + 1) };
}

export function ErrorState({ message, retry, onRetry }: { message: string; retry: string; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-orange-300 bg-orange-50 p-4 text-sm text-orange-900" role="alert">
      <p className="flex items-start gap-2">
        <Icon kind="warn" />
        <span>{message}</span>
      </p>
      <button type="button" onClick={onRetry} className="mt-2 text-sm font-semibold text-[color:var(--aipify-companion-purple)]">
        {retry}
      </button>
    </div>
  );
}

const EARNED_STATUSES = new Set(["earned", "approved_for_payout", "queued_for_payout", "paid"]);

/** Sales page — partner's own qualified sales; commission only shown once earned. */
export function CertifiedSalesPartnerSalesPanel({
  labels,
  locale,
  guide,
  emptyModel,
  hideHeader = false,
}: {
  labels: CspSalesLabels;
  locale: string;
  guide?: SalesHeroModel;
  emptyModel?: EmptyStateModel;
  hideHeader?: boolean;
}) {
  const portal = useCspPortal();
  const names = useMemo(() => cspProductDisplayNameMap(locale), [locale]);
  const { state, reload } = useCspList<CspSaleRow>("/api/certified-sales-partner/sales", parseCspSaleRows, portal !== null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<string>("all");
  const [productKey, setProductKey] = useState<string>("all");
  const [currency, setCurrency] = useState<string>("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const rows = state.phase === "ready" ? state.rows : [];
  const visible = useMemo(
    () =>
      filterCspSaleRows(rows, {
        query,
        status,
        productKey,
        currency,
        dateFrom,
        dateTo,
        productNames: names,
        statusLabels: labels.status,
      }),
    [rows, query, status, productKey, currency, dateFrom, dateTo, names, labels.status],
  );
  const productKeys = useMemo(() => uniqueCspProductKeys(rows), [rows]);
  const currencies = useMemo(() => uniqueCspCurrencies(rows), [rows]);
  const statusKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const row of rows) {
      keys.add(presentSaleEarn({ status: row.status, billingInterval: row.billingInterval }).status ?? "unknown");
    }
    return [...keys].sort();
  }, [rows]);
  if (!portal) return <CspPortalUnavailableFallback />;

  const filtering =
    query.trim() !== "" || status !== "all" || productKey !== "all" || currency !== "all" || dateFrom !== "" || dateTo !== "";
  const inputClass =
    "mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] px-3 py-2 text-sm text-[color:var(--aipify-text-primary)] [color-scheme:light]";

  return (
    <section className="space-y-5" aria-labelledby={hideHeader ? undefined : "csp-sales-title"}>
      {guide ? <SalesExperienceHero hero={guide} /> : null}
      <div className={CARD}>
      {hideHeader ? null : (
        <>
          <h2 id="csp-sales-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.title}
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        </>
      )}
      <div className="mt-4">
        {state.phase === "loading" ? <AipifyLoader centered /> : null}
        {state.phase === "error" ? <ErrorState message={labels.loadError} retry={labels.retry} onRetry={reload} /> : null}
        {state.phase === "ready" && rows.length === 0 ? (
          emptyModel ? (
            <GuidedEmptyState model={emptyModel} />
          ) : (
            <EmptyState title={labels.emptyTitle} body={labels.emptyBody} cta={labels.emptyCta} href="/app/sales-partner/products" />
          )
        ) : null}
        {state.phase === "ready" && rows.length > 0 ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.searchLabel}
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={labels.searchPlaceholder}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.filterStatusLabel}
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className={inputClass}
                >
                  <option value="all">{labels.filterAllStatuses}</option>
                  {statusKeys.map((key) => (
                    <option key={key} value={key}>
                      {lookup(labels.status, key)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.productFilterLabel}
                <select
                  value={productKey}
                  onChange={(event) => setProductKey(event.target.value)}
                  className={inputClass}
                >
                  <option value="all">{labels.productFilterAll}</option>
                  {productKeys.map((key) => (
                    <option key={key} value={key}>
                      {names[key] ?? sellerRegisterProductDisplayName(key, locale, labels.unknownProduct)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.currencyFilterLabel}
                <select
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className={inputClass}
                >
                  <option value="all">{labels.currencyFilterAll}</option>
                  {currencies.map((key) => (
                    <option key={key} value={key}>
                      {key}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.dateFromLabel}
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="block text-sm font-medium text-[color:var(--aipify-text-primary)]">
                {labels.dateToLabel}
                <input
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
            <p className="text-xs text-[color:var(--aipify-text-muted)]" role="status">
              {fill(labels.resultCount, { shown: visible.length, total: rows.length })}
            </p>
            {visible.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[color:var(--aipify-border-strong)] p-6 text-center">
                <h3 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">{labels.noMatchTitle}</h3>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.noMatchBody}</p>
                {filtering ? (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setStatus("all");
                      setProductKey("all");
                      setCurrency("all");
                      setDateFrom("");
                      setDateTo("");
                    }}
                    className="mt-4 text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                  >
                    {labels.clearFilters}
                  </button>
                ) : null}
              </div>
            ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[color:var(--aipify-border)]">
              <thead>
                <tr>
                  <th className={TH}>{labels.productCol}</th>
                  <th className={TH}>{labels.statusCol}</th>
                  <th className={TH}>{labels.intervalCol}</th>
                  <th className={TH}>{labels.periodsCol}</th>
                  <th className={TH}>{labels.commissionCol}</th>
                  <th className={TH}>{labels.registeredCol}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[color:var(--aipify-border)]">
                {visible.map((row, index) => {
                  const presented = presentSaleEarn({ status: row.status, billingInterval: row.billingInterval });
                  const earned = presented.status !== null && EARNED_STATUSES.has(presented.status);
                  const bad = presented.status === "reversed" || presented.status === "rejected";
                  const interval = classifyBillingInterval(row.billingInterval);
                  const intervalLabel =
                    interval === "monthly"
                      ? labels.intervalMonthly
                      : interval === "annual"
                        ? labels.intervalAnnual
                        : interval === "one_time"
                          ? labels.intervalOneTime
                          : labels.intervalUnknown;
                  return (
                    <tr key={row.id ?? index}>
                      <td className={TD}>
                        {(row.productKey &&
                          (names[row.productKey] ??
                            sellerRegisterProductDisplayName(row.productKey, locale, labels.unknownProduct))) ||
                          labels.unknownProduct}
                      </td>
                      <td className={TD}>
                        <Pill kind={earned ? "ok" : bad ? "warn" : "info"}>{lookup(labels.status, presented.status)}</Pill>
                      </td>
                      <td className={TD}>{intervalLabel}</td>
                      <td className={TD}>{row.paidPeriodsCount === null ? labels.periodsUnknown : row.paidPeriodsCount}</td>
                      <td className={TD}>
                        {earned && row.snapshotAmount !== null && row.snapshotCurrency
                          ? formatMoney(row.snapshotAmount, row.snapshotCurrency, locale)
                          : labels.commissionPending}
                      </td>
                      <td className={TD}>{formatDate(row.registeredAt, locale, false, labels.unavailable)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
            )}
          </div>
        ) : null}
      </div>
      </div>
    </section>
  );
}

/** Settlement page — read-only monthly settlements and Core ledger balance. */
export function CertifiedSalesPartnerSettlementsPanel({
  labels,
  statementLabels,
  locale,
}: {
  labels: CspSettlementsLabels;
  statementLabels: SettlementStatementLabels;
  locale: string;
}) {
  const portal = useCspPortal();
  const { state, reload } = useCspList<CspSettlementRow>(
    "/api/certified-sales-partner/settlements",
    parseCspSettlementRows,
    portal !== null,
  );
  const [previewId, setPreviewId] = useState<string | null>(null);
  if (!portal) return <CspPortalUnavailableFallback />;
  const preview = state.phase === "ready" ? state.rows.find((row) => row.id === previewId) ?? null : null;

  return (
    <div className="space-y-6">
      <section className={CARD} aria-labelledby="csp-balance-title">
        <h2 id="csp-balance-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.balanceTitle}
        </h2>
        <p className="mt-2 text-sm font-semibold text-[color:var(--aipify-text-primary)]">
          <BalanceText
            balances={portal.ledgerByCurrency}
            none={labels.balanceNone}
            locale={locale}
            emptyAsZero
          />
        </p>
        {Object.keys(portal.ledgerByCurrency).length === 0 ||
        Object.values(portal.ledgerByCurrency).every((amount) => amount === 0) ? (
          <p className="mt-1 text-xs text-[color:var(--aipify-text-secondary)]">{labels.balanceNone}</p>
        ) : null}
      </section>

      <section className={CARD} aria-labelledby="csp-settlements-title">
        <h2 id="csp-settlements-title" className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.title}
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        <div className="mt-4">
          {state.phase === "loading" ? <AipifyLoader centered /> : null}
          {state.phase === "error" ? <ErrorState message={labels.loadError} retry={labels.retry} onRetry={reload} /> : null}
          {state.phase === "ready" && state.rows.length === 0 ? (
            <EmptyState title={labels.emptyTitle} body={labels.emptyBody} />
          ) : null}
          {state.phase === "ready" && state.rows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-[color:var(--aipify-border)]">
                <thead>
                  <tr>
                    <th className={TH}>{labels.periodCol}</th>
                    <th className={TH}>{labels.statusCol}</th>
                    <th className={TH}>{labels.linesCol}</th>
                    <th className={TH}>{labels.totalCol}</th>
                    <th className={TH}>{statementLabels.documentNumber}</th>
                    <th className={TH}>{statementLabels.preview}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[color:var(--aipify-border)]">
                  {state.rows.map((row, index) => (
                    <tr key={row.id ?? index}>
                      <td className={TD}>{formatDate(row.periodMonth, locale, true, labels.unavailable)}</td>
                      <td className={TD}>
                        <Pill kind={row.status === "paid" ? "ok" : row.status === "voided" ? "warn" : "info"}>
                          {lookup(labels.status, row.status)}
                        </Pill>
                      </td>
                      <td className={TD}>{row.lineCount ?? labels.unavailable}</td>
                      <td className={TD}>
                        {row.totalAmount !== null && row.currency
                          ? formatMoney(row.totalAmount, row.currency, locale)
                          : labels.unavailable}
                      </td>
                      <td className={TD}>{statementLabels.notIssued}</td>
                      <td className={TD}>
                        {row.id ? (
                          <button type="button" className="font-semibold text-[#7C3AED]" onClick={() => setPreviewId(row.id)}>
                            {statementLabels.preview}
                          </button>
                        ) : (
                          labels.unavailable
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">{statementLabels.currencyNote}</p>
      <p className="text-sm text-[color:var(--aipify-text-secondary)]">{statementLabels.earnIntervalNote}</p>
      {preview?.id ? (
        <CommissionStatementPreview
          locale={locale}
          labels={statementLabels}
          statusLabel={lookup(labels.status, preview.status)}
          previewHref={`/api/certified-sales-partner/settlements/${preview.id}/preview`}
          source={{
            settlementId: preview.id,
            periodMonth: preview.periodMonth,
            status: preview.status,
            totalAmount: preview.totalAmount,
            currency: preview.currency,
            lineCount: preview.lineCount,
            partnerReference: null,
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Sales tools — approved materials registry + social share workspace.
 * Never invents assets or auto-publishes; Aipify never posts on the partner's behalf.
 */
export function CertifiedSalesPartnerMarketingPanel({
  labels,
  locale,
}: {
  labels: CspMarketingLabels;
  locale: string;
}) {
  const portal = useCspPortal();
  const router = useRouter();
  const pathname = usePathname();
  const [product, setProduct] = useState<"kompis_web" | "kompis_bedrift" | "sales_partner">("kompis_web");
  const [marketingLocale, setMarketingLocale] = useState<Locale>(
    matchCustomerActiveLocale(locale) ?? "en",
  );
  const [section, setSection] = useState<"tools" | "library">("tools");
  const [platforms, setPlatforms] = useState<CspSocialPlatform[]>([]);
  const [copyId, setCopyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [origin, setOrigin] = useState("");
  useEffect(() => {
    setOrigin(window.location.origin);
    const query = new URLSearchParams(window.location.search);
    setSection(query.get("section") === "library" ? "library" : "tools");
  }, []);

  function chooseSection(next: "tools" | "library") {
    setSection(next);
    const query = new URLSearchParams(window.location.search);
    if (next === "library") query.set("section", "library");
    else query.delete("section");
    const suffix = query.toString();
    router.replace(suffix ? `${pathname}?${suffix}` : pathname, { scroll: false });
  }

  const activeLink = portal?.links.find((l) => l.active && l.code) ?? null;
  const publicPath =
    activeLink?.code
      ? (() => {
          const path = buildCspPublicLinkPath({
            code: activeLink.code,
            productKey: product,
            channel: "referral_link",
          });
          return path ? `${path}&lang=${marketingLocale}` : null;
        })()
      : null;
  const publicUrl = publicPath ? `${origin || ""}${publicPath}` : null;
  const [coreMaterials, setCoreMaterials] = useState<ReturnType<typeof listPublishedSalesMaterials> | null>(null);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          `/api/certified-sales-partner/materials?product_key=${encodeURIComponent(product)}`,
          { cache: "no-store" },
        );
        const body = (await res.json().catch(() => null)) as {
          found?: boolean;
          materials?: Array<{
            material_key?: string;
            category?: string;
            asset_path?: string;
            version?: string;
            mime_hint?: string;
            published?: boolean;
            product_keys?: string[];
          }>;
        } | null;
        if (cancelled) return;
        if (res.status === 403 || res.status === 503) {
          // Portal blocked / Core unavailable — show empty, never invent materials.
          setCoreMaterials([]);
          return;
        }
        if (!res.ok || !body?.found || !Array.isArray(body.materials)) {
          setCoreMaterials([]);
          return;
        }
        setCoreMaterials(
          body.materials
            .filter(
              (m) =>
                m.published !== false &&
                typeof m.asset_path === "string" &&
                CSP_SALES_MATERIAL_CATEGORIES.some((category) => category === m.category),
            )
            .map((m) => ({
              id: String(m.material_key ?? m.asset_path),
              category: CSP_SALES_MATERIAL_CATEGORIES.find((category) => category === m.category) ?? "pdf_sheets",
              labelKey: String(m.material_key ?? "material"),
              href: String(m.asset_path),
              format: String(m.asset_path).endsWith(".pdf")
                ? ("pdf" as const)
                : String(m.asset_path).endsWith(".svg")
                  ? ("svg" as const)
                  : ("png" as const),
              assetPath: String(m.asset_path),
              version: Number(m.version) || 1,
              mimeHint: String(m.mime_hint ?? ""),
              published: true,
              productKeys: Array.isArray(m.product_keys) ? m.product_keys : [],
            })),
        );
      } catch {
        if (!cancelled) setCoreMaterials([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [product]);
  const materials = useMemo(() => {
    return coreMaterials ?? [];
  }, [product, coreMaterials]);
  const copyItems = useMemo(
    () =>
      listPublishedSalesCopyForLocale({ productKey: product, locale: marketingLocale }),
    [product, marketingLocale],
  );
  const selectedCopy = copyItems.find((c) => c.id === copyId) ?? copyItems[0] ?? null;
  const productImage = getPublishedProductImage(product);

  async function copyText() {
    if (!selectedCopy) {
      setNotice(labels.shareNoCopy);
      return;
    }
    const payload = publicUrl ? composeCspShareText(selectedCopy.text, publicUrl) : selectedCopy.text;
    setNotice((await writeClipboard(payload)) ? labels.shareTextCopied : labels.shareNoCopy);
  }

  async function copyLink() {
    if (!publicUrl) {
      setNotice(labels.linkEmpty);
      return;
    }
    setNotice((await writeClipboard(publicUrl)) ? labels.shareLinkCopied : labels.linkEmpty);
  }

  function openShare(platform: CspSocialPlatform) {
    if (!publicUrl) {
      setNotice(labels.linkEmpty);
      return;
    }
    if (!cspSocialPlatformSupportsWebShare(platform)) {
      setNotice(labels.shareNoWeb);
      return;
    }
    const shareUrl = buildCspSocialShareUrl(platform, {
      url: publicUrl,
      text: selectedCopy?.text ?? "",
    });
    if (!shareUrl) {
      setNotice(labels.shareNoWeb);
      return;
    }
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  }

  const filledCategories = CSP_SALES_MATERIAL_CATEGORIES.filter((category) =>
    materials.some((item) => item.category === category),
  );

  return (
    <div className="w-full space-y-6">
      <section className={CARD}>
        <h2 className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">{labels.title}</h2>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.intro}</p>
        <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.signatureNote}</p>
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={labels.title}>
          <button
            type="button"
            role="tab"
            aria-selected={section === "tools"}
            onClick={() => chooseSection("tools")}
            className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${
              section === "tools"
                ? "bg-[color:var(--aipify-companion-purple)] text-white"
                : "border border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]"
            }`}
          >
            {labels.toolsTab}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === "library"}
            onClick={() => chooseSection("library")}
            className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${
              section === "library"
                ? "bg-[color:var(--aipify-companion-purple)] text-white"
                : "border border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]"
            }`}
          >
            {labels.libraryTab}
          </button>
        </div>
      </section>

      {section === "tools" ? (
      <>
      <section className={CARD} aria-labelledby="csp-marketing-link">
        <h3 id="csp-marketing-link" className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.linkTitle}
        </h3>
        {publicPath ? (
          <p className="mt-3 break-all rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)] px-3 py-2 font-mono text-sm text-[color:var(--aipify-text-primary)]">
            <a href={publicPath} className="underline-offset-2 hover:underline">
              {publicUrl || publicPath}
            </a>
          </p>
        ) : (
          <EmptyState title={labels.linkEmpty} body={labels.linkEmpty} cta={labels.linkCta} href="/partners/referrals/links" />
        )}
      </section>

      <section className={CARD} aria-labelledby="csp-share-workspace">
        <h3 id="csp-share-workspace" className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.shareWorkspaceTitle}
        </h3>
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label={labels.productTabs}>
          {(
            [
              ["kompis_web", labels.filterKompisWeb],
              ["kompis_bedrift", labels.filterKompisBedrift],
              ["sales_partner", labels.filterSalesPartner],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={product === key}
              onClick={() => {
                setProduct(key);
                setCopyId(null);
                setNotice(null);
              }}
              className={`rounded-xl px-3 py-1.5 text-sm font-semibold ${
                product === key
                  ? "bg-[color:var(--aipify-companion-purple)] text-white"
                  : "border border-[color:var(--aipify-border)] text-[color:var(--aipify-text-secondary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="mt-4 block text-sm font-medium text-[color:var(--aipify-text-primary)]">
          {labels.localeTabs}
          <select
            className="mt-2 block w-full max-w-xs rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm"
            value={marketingLocale}
            onChange={(event) => {
              const next = event.target.value;
              if (!isCspShareLocale(next)) return;
              setMarketingLocale(next);
              setCopyId(null);
              setNotice(null);
            }}
          >
            {LOCALES.map((code) => (
              <option key={code} value={code}>
                {LOCALE_LABELS[code]}
              </option>
            ))}
          </select>
        </label>

        <div className="mt-5 space-y-5">
            <CspSocialPlatformPicker labels={labels.social} value={platforms} onChange={setPlatforms} />

            <div>
              <p className="text-sm font-medium text-[color:var(--aipify-text-primary)]">{labels.shareApprovedCopy}</p>
              {copyItems.length === 0 ? (
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.missingLocale}</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {copyItems.map((item) => {
                    const selected = (selectedCopy?.id ?? null) === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setCopyId(item.id)}
                          className={`w-full rounded-xl border-2 px-3 py-3 text-left text-sm transition ${
                            selected
                              ? "border-emerald-600 bg-emerald-50 text-emerald-950"
                              : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] text-[color:var(--aipify-text-primary)]"
                          }`}
                        >
                          {item.text}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div>
              <p className="text-sm font-medium text-[color:var(--aipify-text-primary)]">{labels.sharePreview}</p>
              {productImage ? (
                // eslint-disable-next-line @next/next/no-img-element -- static brand asset
                <img
                  src={productImage.href}
                  alt=""
                  className="mt-3 h-40 w-full max-w-md rounded-xl border border-[color:var(--aipify-border)] object-cover"
                />
              ) : (
                <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.shareNoImage}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyText()}
                className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-3 py-2 text-sm font-semibold text-white"
              >
                {labels.shareCopyText}
              </button>
              <button
                type="button"
                onClick={() => void copyLink()}
                className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold"
              >
                {labels.shareCopyLink}
              </button>
              {productImage ? (
                <a
                  href={productImage.href}
                  download
                  className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold"
                >
                  {labels.shareDownloadImage}
                </a>
              ) : null}
              {platforms.length === 0 ? (
                <p className="self-center text-xs text-[color:var(--aipify-text-secondary)]">{labels.sharePickPlatform}</p>
              ) : (
                platforms.map((platform) =>
                  cspSocialPlatformSupportsWebShare(platform) ? (
                    <button
                      key={platform}
                      type="button"
                      onClick={() => openShare(platform)}
                      className="rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-sm font-semibold"
                    >
                      {labels.shareOpen}: {labels.social.platforms[platform]}
                    </button>
                  ) : (
                    <p key={platform} className="self-center text-xs text-[color:var(--aipify-text-secondary)]">
                      {labels.social.platforms[platform]}: {labels.shareNoWeb}
                    </p>
                  ),
                )
              )}
            </div>
            {notice ? (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
                {notice}
              </p>
            ) : null}
        </div>
      </section>
      </>
      ) : null}

      {section === "library" ? (
      <section className={CARD} aria-labelledby="csp-materials">
        <h3 id="csp-materials" className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.materialsTitle}
        </h3>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.materialsIntro}</p>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.materialsLanguageNote}</p>
        {filledCategories.length === 0 ? (
          <div className="mt-4">
            <EmptyState title={labels.assetsEmptyTitle} body={labels.assetsEmptyBody} />
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {filledCategories.map((category) => {
              const items = materials.filter((item) => item.category === category);
              return (
                <div key={category} className="rounded-xl border border-[color:var(--aipify-border)] p-4">
                  <p className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                    {labels.materialsCategories[category] ?? category}
                  </p>
                  <ul className="mt-3 space-y-2">
                    {items.map((item) => (
                      <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="text-[color:var(--aipify-text-primary)]">{item.href.split("/").pop()}</span>
                        <a
                          href={item.href}
                          download
                          className="font-semibold text-[color:var(--aipify-companion-purple)]"
                        >
                          {labels.materialsDownload}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>
      ) : null}
    </div>
  );
}
