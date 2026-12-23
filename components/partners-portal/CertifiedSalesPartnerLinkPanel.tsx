"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { CSP_CHANNEL_ORIGINS } from "@/lib/certified-sales-partner/constants";
import { evaluateCspCopyLinkEligibility } from "@/lib/certified-sales-partner/copy-link-eligibility";
import { cspProductDisplayName } from "@/lib/certified-sales-partner/product-catalog-display";
import { resolveCspProductDestination } from "@/lib/certified-sales-partner/attribution-policy";
import { matchesCspDateRange } from "@/lib/certified-sales-partner/partner-leads-customers";
import { sellerListDisplayTimeZone } from "@/lib/certified-sales-partner/partner-leads-customers";
import { SELLER_ACADEMY_HUB_ROUTE } from "@/lib/certified-sales-partner/academy/seller-academy-journey";
import {
  SELLER_COMPANY_NAV_AIPIFY_ID,
  buildSellerCompanyNavModel,
  type SellerAuthorizedCompany,
  type SellerCompanyNavTab,
} from "@/lib/sales-partner-commercial-product/seller-company-nav";
import {
  CSP_OTHER_SELF_SERVICE_CHANNELS,
  isCspSocialPlatform,
  type CspSocialPlatform,
} from "@/lib/certified-sales-partner/social-share";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { CspSocialPlatformPicker, type CspSocialPickerLabels } from "./CspSocialPlatformPicker";
import { CspCampaignProductCombobox } from "./CspCampaignProductCombobox";
import { useCspCampaignStats } from "./csp-campaign-stats-client";
import {
  buildCspLinkUrl,
  deactivateCspSalesLink,
  ensureCspSalesLink,
  useCspSalesLinks,
  writeClipboard,
} from "./csp-sales-links-client";
import { SalesExperienceHero } from "./sales-experience";
import type { SalesHeroModel } from "./sales-experience";
import { useCspPortal } from "./CertifiedSalesPartnerWorkspacePanel";
import { CspPortalUnavailableFallback } from "./CspPortalSessionProvider";
import { useSellerCompanyScope } from "@/components/app/sales-partner-commercial/use-seller-company-scope";
import { sellerCompanyInitials } from "@/lib/sales-partner-commercial-product/seller-company-scope";

export type CspLinkLabels = {
  title: string;
  product: string;
  productPlaceholder: string;
  certificationNeeded: string;
  noProducts: string;
  channel: string;
  /** channel id -> translated label (self-service channels only). */
  channels: Record<string, string>;
  submit: string;
  creating: string;
  howItWorks: string;
  failClosed: string;
  error: string;
  /** Template with {url}. */
  success: string;
  copy: string;
  copied: string;
  gatesHint: string;
  productNotYet: string;
  existingTitle: string;
  existingEmpty: string;
  codeCol: string;
  visitsCol: string;
  statusActive: string;
  statusBlocked: string;
  statusDeactivated: string;
  visitsUnknown: string;
  socialSection: string;
  otherChannels: string;
  deactivate: string;
  deactivateOk: string;
  deactivateError: string;
  copyLink: string;
  copyLinkOk: string;
  copyLinkNeedProduct: string;
  openLink: string;
  tabMine: string;
  tabCreate: string;
  tabHelp: string;
  actionsCol: string;
  productCol: string;
  allProducts: string;
  productUnknown: string;
  deactivateConfirm: string;
  deactivateCancel: string;
  unavailable: string;
  social: CspSocialPickerLabels;
};

export type CspCampaignLabels = {
  tabOverview: string;
  tabMine: string;
  tabCreate: string;
  intro: string;
  resultsTitle: string;
  resultsBody: string;
  clicks: string;
  clicksHint: string;
  registrations: string;
  paidSales: string;
  earnedCommission: string;
  registrationConversion: string;
  paidConversion: string;
  notCalculable: string;
  notMeasured: string;
  statsUnavailable: string;
  statsError: string;
  retry: string;
  campaignName: string;
  campaignNameHint: string;
  campaignNameUnsupported: string;
  campaignNameTooLong: string;
  unnamedCampaign: string;
  chooseCompany: string;
  chooseProduct: string;
  companySearch: string;
  productSearch: string;
  noMatch: string;
  destinationTitle: string;
  destinationBody: string;
  destinationUnknown: string;
  createdCol: string;
  campaignCol: string;
  channelCompareTitle: string;
  periodAll: string;
  period7: string;
  period30: string;
  period90: string;
  periodCustom: string;
  periodLabel: string;
  filterAny: string;
  statusLabel: string;
  filterSearch: string;
  dateFrom: string;
  dateTo: string;
  filterCompanyAll: string;
  filterCompanyAipify: string;
  filterCompanyOther: string;
  emptyCreateCta: string;
  academyCta: string;
  deactivateMeaning: string;
  nameNotStored: string;
  generalLink: string;
  oneCompany: string;
  noCompany: string;
  merchantStatsUnavailable: string;
};

export type CspCampaignMerchantLink = {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  productKey: string | null;
  path: string | null;
  unavailable: string | null;
  general: boolean;
};

const CAMPAIGN_NAME_MAX = 80;

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? values[key] : match));
}

const OTHER_CHANNELS = CSP_OTHER_SELF_SERVICE_CHANNELS.filter((c) =>
  (CSP_CHANNEL_ORIGINS as readonly string[]).includes(c),
);

function sellerListDateLocale(locale: string): string {
  const key = locale.trim().toLowerCase();
  if (key === "no" || key === "nb") return "nb-NO";
  if (key === "sv") return "sv-SE";
  if (key === "da") return "da-DK";
  if (key === "pl") return "pl-PL";
  if (key === "uk") return "uk-UA";
  if (key === "es") return "es-ES";
  if (key === "en") return "en-GB";
  return locale;
}

function formatCampaignDate(value: string | null, locale: string, emptyFallback: string): string {
  if (!value) return emptyFallback;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return emptyFallback;
  try {
    return new Intl.DateTimeFormat(sellerListDateLocale(locale), {
      dateStyle: "medium",
      timeZone: sellerListDisplayTimeZone(),
    }).format(parsed);
  } catch {
    return emptyFallback;
  }
}

function formatMeasuredCount(value: number | null, notMeasured: string): string {
  return value == null ? notMeasured : String(value);
}

function formatConversion(
  conversion: { calculable: boolean; rate: number | null } | null,
  locale: string,
  notCalculable: string,
  notMeasured: string,
): string {
  if (!conversion) return notMeasured;
  if (!conversion.calculable || conversion.rate == null) return notCalculable;
  try {
    return new Intl.NumberFormat(sellerListDateLocale(locale), {
      style: "percent",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(conversion.rate / 100);
  } catch {
    return notCalculable;
  }
}

function formatCommission(
  amounts: Record<string, number> | null,
  locale: string,
  unavailable: string,
): string {
  if (!amounts) return unavailable;
  const entries = Object.entries(amounts);
  if (entries.length === 0) return "0";
  return entries
    .map(([currency, amount]) => {
      try {
        return new Intl.NumberFormat(sellerListDateLocale(locale), {
          style: "currency",
          currency,
        }).format(amount);
      } catch {
        return `${amount} ${currency}`;
      }
    })
    .join(" · ");
}

function periodRange(preset: "all" | "7" | "30" | "90" | "custom", from: string, to: string): {
  from: string;
  to: string;
} {
  if (preset === "custom") return { from, to };
  if (preset === "all") return { from: "", to: "" };
  const days = Number(preset);
  const end = new Date();
  const start = new Date(end.getTime() - (days - 1) * 24 * 60 * 60 * 1000);
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: sellerListDisplayTimeZone(),
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  return { from: fmt(start), to: fmt(end) };
}

function campaignLinkCodeFromUrl(url: string): string | null {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean);
    return parts[0] === "p" && parts[1] ? parts[1] : null;
  } catch {
    return null;
  }
}

function campaignNameValid(raw: string): { ok: true; value: string } | { ok: false } {
  const value = raw.replace(/\s+/g, " ").trim();
  if (!value) return { ok: true, value: "" };
  if (value.length > CAMPAIGN_NAME_MAX) return { ok: false };
  if (/[\u0000-\u001F]/.test(value)) return { ok: false };
  return { ok: true, value };
}

/**
 * Seller campaigns + existing links. Social platforms use a visual multi-select;
 * other channels use visual chips. Gates are always re-checked server-side.
 */
export function CertifiedSalesPartnerLinkPanel({
  labels,
  locale,
  guide,
  attribution = null,
  campaign = null,
  companies = [],
  merchantLinks = [],
  aipifyProgramName = null,
}: {
  labels: CspLinkLabels;
  locale: string;
  guide?: SalesHeroModel;
  attribution?: {
    title: string;
    body: string;
    recordedTitle: string;
    recordedBody: string;
    visitsNote: string;
    flowTitle: string;
    flowBody: string;
    channels: { id: string; title: string; body: string }[];
  } | null;
  campaign?: CspCampaignLabels | null;
  companies?: SellerAuthorizedCompany[];
  merchantLinks?: CspCampaignMerchantLink[];
  aipifyProgramName?: string | null;
}) {
  const portal = useCspPortal();
  const { state: linksState, reload: reloadLinks } = useCspSalesLinks(portal !== null);
  const { state: statsState, reload: reloadStats } = useCspCampaignStats(portal !== null && campaign !== null);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [createdUrl, setCreatedUrl] = useState<string | null>(null);
  const [createdDestination, setCreatedDestination] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [deactivatingCode, setDeactivatingCode] = useState<string | null>(null);
  const [confirmDeactivateCode, setConfirmDeactivateCode] = useState<string | null>(null);
  const [social, setSocial] = useState<CspSocialPlatform[]>([]);
  const [otherChannel, setOtherChannel] = useState<string>("referral_link");
  const [productKey, setProductKey] = useState("");
  const [campaignName, setCampaignName] = useState("");
  const [tab, setTab] = useState<"overview" | "mine" | "create" | "help">(campaign ? "overview" : "mine");
  const companyNav = useMemo(() => buildSellerCompanyNavModel(companies), [companies]);
  const hasOtherCompanies = companyNav.otherCompanies.length > 0;
  const [companyId, setCompanyId] = useState<string>(SELLER_COMPANY_NAV_AIPIFY_ID);
  const { companyId: scopeCompanyId, setCompanyId: setScopeCompanyId } = useSellerCompanyScope(companies);
  const createCompanyId = scopeCompanyId !== "all" ? scopeCompanyId : companyId;
  const filterTab: SellerCompanyNavTab =
    scopeCompanyId === "all"
      ? { kind: "all" }
      : scopeCompanyId === SELLER_COMPANY_NAV_AIPIFY_ID
        ? { kind: "aipify" }
        : { kind: "other", companyId: scopeCompanyId };
  const [period, setPeriod] = useState<"all" | "7" | "30" | "90" | "custom">("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "deactivated">("all");
  const [channelFilter, setChannelFilter] = useState("all");
  const [productFilter, setProductFilter] = useState("all");

  const options = useMemo(() => {
    if (!portal) return [];
    return portal.overview.products
      .filter((p) => p.productKey !== null && resolveCspProductDestination(p.productKey) !== null)
      .map((p) => {
        const key = p.productKey as string;
        const eligibility = evaluateCspCopyLinkEligibility(portal.overview, key);
        return {
          key,
          title: cspProductDisplayName(key, locale) ?? labels.productNotYet,
          certified: eligibility.allowed,
          reason: eligibility.reason,
          certificationHref: eligibility.certificationHref,
        };
      });
  }, [portal, locale, labels.productNotYet]);

  const selectedProduct = options.find((row) => row.key === productKey) ?? null;
  const selectedDestination = productKey ? resolveCspProductDestination(productKey) : null;
  const range = periodRange(period, dateFrom, dateTo);

  const filteredAipifyLinks = useMemo(() => {
    if (linksState.phase !== "ready") return [];
    return linksState.links.filter((link) => {
      if (statusFilter === "active" && !link.active) return false;
      if (statusFilter === "deactivated" && link.active) return false;
      if (channelFilter !== "all" && link.channel !== channelFilter) return false;
      if (productFilter !== "all") {
        if (productFilter === "unknown") {
          if (link.productKey) return false;
        } else if (link.productKey !== productFilter) return false;
      }
      if (!matchesCspDateRange(link.createdAt, range.from, range.to)) return false;
      return true;
    });
  }, [linksState, statusFilter, channelFilter, productFilter, range.from, range.to]);

  const showAipify =
    filterTab.kind === "all" || filterTab.kind === "aipify" || (!hasOtherCompanies && filterTab.kind !== "other");
  const showMerchant =
    hasOtherCompanies && (filterTab.kind === "all" || filterTab.kind === "other");
  const visibleMerchantLinks = merchantLinks.filter((row) => {
    if (filterTab.kind === "other") return row.companyId === filterTab.companyId;
    return showMerchant;
  });

  if (!portal) return <CspPortalUnavailableFallback />;

  const copy = campaign ?? {
    tabOverview: labels.existingTitle,
    tabMine: labels.tabMine,
    tabCreate: labels.tabCreate,
    intro: labels.howItWorks,
    resultsTitle: labels.existingTitle,
    resultsBody: labels.howItWorks,
    clicks: labels.visitsCol,
    clicksHint: labels.visitsUnknown,
    registrations: labels.unavailable,
    paidSales: labels.unavailable,
    earnedCommission: labels.unavailable,
    registrationConversion: labels.unavailable,
    paidConversion: labels.unavailable,
    notCalculable: labels.unavailable,
    notMeasured: labels.visitsUnknown,
    statsUnavailable: labels.failClosed,
    statsError: labels.error,
    retry: labels.copy,
    campaignName: labels.title,
    campaignNameHint: labels.howItWorks,
    campaignNameUnsupported: labels.unavailable,
    campaignNameTooLong: labels.error,
    unnamedCampaign: labels.productUnknown,
    chooseCompany: labels.product,
    chooseProduct: labels.productPlaceholder,
    companySearch: labels.productPlaceholder,
    productSearch: labels.productPlaceholder,
    noMatch: labels.noProducts,
    destinationTitle: labels.product,
    destinationBody: labels.howItWorks,
    destinationUnknown: labels.productUnknown,
    createdCol: labels.unavailable,
    campaignCol: labels.existingTitle,
    channelCompareTitle: labels.channel,
    periodAll: labels.existingTitle,
    period7: "7",
    period30: "30",
    period90: "90",
    periodCustom: labels.channel,
    periodLabel: labels.channel,
    filterAny: labels.existingTitle,
    statusLabel: labels.statusActive,
    filterSearch: labels.productPlaceholder,
    dateFrom: labels.unavailable,
    dateTo: labels.unavailable,
    filterCompanyAll: labels.existingTitle,
    filterCompanyAipify: labels.product,
    filterCompanyOther: labels.product,
    emptyCreateCta: labels.submit,
    academyCta: labels.certificationNeeded,
    deactivateMeaning: labels.deactivateConfirm,
    nameNotStored: labels.unavailable,
    generalLink: labels.product,
    oneCompany: labels.product,
    noCompany: labels.noProducts,
    merchantStatsUnavailable: labels.unavailable,
  };

  function resetCreateResult() {
    setCreatedUrl(null);
    setCreatedDestination(null);
    setMessage(null);
    setCopied(false);
  }

  function onCompanyChange(next: string) {
    if (next === "all") return;
    setCompanyId(next);
    setScopeCompanyId(next);
    setProductKey("");
    resetCreateResult();
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const named = campaignNameValid(campaignName);
    if (!named.ok) {
      setMessage({ text: copy.campaignNameTooLong, ok: false });
      return;
    }
    if (createCompanyId !== SELLER_COMPANY_NAV_AIPIFY_ID) {
      setMessage({ text: copy.merchantStatsUnavailable, ok: false });
      return;
    }
    setPending(true);
    setMessage(null);
    setCreatedUrl(null);
    setCreatedDestination(null);
    setCopied(false);
    const key = productKey;
    const channel =
      social.length > 0 ? social[0] : OTHER_CHANNELS.includes(otherChannel as (typeof OTHER_CHANNELS)[number])
        ? otherChannel
        : "referral_link";
    try {
      const existing = linksState.phase === "ready" ? [...linksState.links] : [];
      const outcome = await ensureCspSalesLink({ productKey: key, channel, existing });
      if (!outcome.ok) {
        const text =
          outcome.reason === "unavailable"
            ? labels.failClosed
            : outcome.reason === "gates"
              ? labels.gatesHint
              : outcome.reason === "not_sellable"
                ? labels.productNotYet
                : labels.error;
        setMessage({ text, ok: false });
        return;
      }
      setCreatedUrl(outcome.url);
      setCreatedDestination(resolveCspProductDestination(key));
      const nameNote = named.value ? ` ${copy.nameNotStored}` : "";
      setMessage({ text: `${fill(labels.success, { url: outcome.url })}${nameNote}`, ok: true });
      reloadLinks();
      reloadStats();
      const createdCode = campaignLinkCodeFromUrl(outcome.url);
      if (createdCode && !existing.some((link) => link.active && link.channel === channel && link.code === createdCode)) {
        existing.push({
          code: createdCode,
          channel,
          productKey: key,
          active: true,
          createdAt: null,
          visits: null,
        });
      }
      for (const platform of social.slice(1)) {
        const extra = await ensureCspSalesLink({ productKey: key, channel: platform, existing });
        const extraCode = extra.ok ? campaignLinkCodeFromUrl(extra.url) : null;
        if (extra.ok && extraCode && !existing.some((link) => link.active && link.channel === platform)) {
          existing.push({
            code: extraCode,
            channel: platform,
            productKey: key,
            active: true,
            createdAt: null,
            visits: null,
          });
        }
      }
      if (social.length > 1) {
        reloadLinks();
        reloadStats();
      }
    } catch {
      setMessage({ text: labels.error, ok: false });
    } finally {
      setPending(false);
    }
  }

  async function copyCreated() {
    if (!createdUrl) return;
    setCopied(await writeClipboard(createdUrl));
  }

  async function copyExisting(code: string, channel: string | null, storedProductKey: string | null) {
    const key =
      storedProductKey?.trim() ||
      productKey.trim() ||
      (productFilter !== "all" && productFilter !== "unknown" ? productFilter : "");
    if (!key) {
      setMessage({ text: labels.copyLinkNeedProduct, ok: false });
      return;
    }
    const url = buildCspLinkUrl(window.location.origin, { code, channel }, key);
    if (!url) {
      setMessage({ text: labels.error, ok: false });
      return;
    }
    const ok = await writeClipboard(url);
    setMessage({ text: ok ? labels.copyLinkOk : labels.error, ok });
  }

  async function onDeactivate(code: string) {
    if (!code || deactivatingCode || pending) return;
    setDeactivatingCode(code);
    setMessage(null);
    try {
      const outcome = await deactivateCspSalesLink(code);
      if (!outcome.ok) {
        setMessage({
          text: outcome.reason === "unavailable" ? labels.failClosed : labels.deactivateError,
          ok: false,
        });
        return;
      }
      setMessage({ text: labels.deactivateOk, ok: true });
      reloadLinks();
      reloadStats();
    } catch {
      setMessage({ text: labels.deactivateError, ok: false });
    } finally {
      setDeactivatingCode(null);
    }
  }

  function openExisting(code: string, channel: string | null, storedProductKey: string | null) {
    const key =
      storedProductKey?.trim() ||
      productKey.trim() ||
      (productFilter !== "all" && productFilter !== "unknown" ? productFilter : "");
    const productUrl = key ? buildCspLinkUrl(window.location.origin, { code, channel }, key) : null;
    if (!productUrl) {
      setMessage({ text: labels.copyLinkNeedProduct, ok: false });
      return;
    }
    window.open(productUrl, "_blank", "noopener,noreferrer");
  }

  const stats = statsState.phase === "ready" ? statsState.stats : null;
  const statsByCode = new Map((stats?.links ?? []).flatMap((row) => (row.code ? [[row.code, row] as const] : [])));

  const channelRows = (() => {
    if (!stats) return [];
    const grouped = new Map<string, { clicks: number | null; registrations: number | null; paidSales: number | null }>();
    for (const row of stats.links) {
      const channel = row.channel ?? "other";
      const current = grouped.get(channel) ?? { clicks: 0, registrations: 0, paidSales: 0 };
      grouped.set(channel, {
        clicks: current.clicks == null || row.clicks == null ? null : current.clicks + row.clicks,
        registrations:
          current.registrations == null || row.registrations == null
            ? null
            : current.registrations + row.registrations,
        paidSales: current.paidSales == null || row.paidSales == null ? null : current.paidSales + row.paidSales,
      });
    }
    return [...grouped.entries()];
  })();

  const companyOptions = [
    {
      id: SELLER_COMPANY_NAV_AIPIFY_ID,
      label: aipifyProgramName?.trim() || copy.filterCompanyAipify,
    },
    ...companyNav.otherCompanies.map((company) => ({
      id: company.companyId,
      label: company.displayName,
      icon: company.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- company logo from Core
        <img src={company.logoUrl} alt="" className="h-5 w-5 rounded object-cover" />
      ) : (
        <span
          aria-hidden="true"
          className="inline-flex h-5 w-5 items-center justify-center rounded bg-[#F0EAFE] text-[10px] font-semibold text-[#7C3AED]"
        >
          {sellerCompanyInitials(company.displayName)}
        </span>
      ),
    })),
  ];

  const merchantCreateLinks = merchantLinks.filter(
    (row) => createCompanyId !== SELLER_COMPANY_NAV_AIPIFY_ID && row.companyId === createCompanyId,
  );

  return (
    <div className="w-full space-y-6">
      {guide ? <SalesExperienceHero hero={guide} /> : null}
      <div
        className="flex flex-wrap gap-4 border-b border-[#E3E5EF] pb-3 text-sm font-semibold"
        role="tablist"
        aria-label={labels.title}
      >
        {(
          [
            ...(campaign ? ([["overview", copy.tabOverview]] as const) : []),
            ["mine", copy.tabMine],
            ["create", copy.tabCreate],
            ["help", labels.tabHelp],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={
              tab === id
                ? "text-[#7C3AED] underline decoration-2 underline-offset-8"
                : "text-[#667085]"
            }
          >
            {label}
          </button>
        ))}
      </div>

      {campaign ? (
        <div className="grid gap-3 md:grid-cols-2">
          {hasOtherCompanies ? (
            <CspCampaignProductCombobox
              value={
                filterTab.kind === "all"
                  ? "all"
                  : filterTab.kind === "aipify"
                    ? SELLER_COMPANY_NAV_AIPIFY_ID
                    : filterTab.companyId
              }
              options={[
                { id: "all", label: copy.filterCompanyAll },
                ...companyOptions,
              ]}
              onChange={(id) => {
                setScopeCompanyId(id);
                if (id !== "all") {
                  setCompanyId(id);
                  setProductKey("");
                  resetCreateResult();
                }
              }}
              label={copy.oneCompany}
              placeholder={copy.filterCompanyAll}
              searchLabel={copy.companySearch}
              noMatchLabel={copy.noMatch}
              listLabel={copy.oneCompany}
            />
          ) : (
            <p className="self-end text-sm text-[color:var(--aipify-text-secondary)]">
              {copy.oneCompany}: {aipifyProgramName?.trim() || copy.filterCompanyAipify}
            </p>
          )}
          {tab === "overview" || tab === "mine" ? (
            <CspCampaignProductCombobox
              value={period}
              options={[
                { id: "all", label: copy.periodAll },
                { id: "7", label: copy.period7 },
                { id: "30", label: copy.period30 },
                { id: "90", label: copy.period90 },
                { id: "custom", label: copy.periodCustom },
              ]}
              onChange={(id) => setPeriod(id as typeof period)}
              label={copy.periodLabel}
              placeholder={copy.periodAll}
              searchLabel={copy.filterSearch}
              noMatchLabel={copy.noMatch}
              listLabel={copy.periodLabel}
            />
          ) : null}
          {period === "custom" && (tab === "overview" || tab === "mine") ? (
            <>
              <label className="block text-sm font-medium">
                {copy.dateFrom}
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm font-medium">
                {copy.dateTo}
                <input
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                  className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm"
                />
              </label>
            </>
          ) : null}
        </div>
      ) : null}

      {tab === "overview" && campaign ? (
        <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
          <h2 className="text-lg font-semibold">{copy.resultsTitle}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
            {copy.resultsBody}
          </p>
          {statsState.phase === "loading" ? <AipifyLoader centered /> : null}
          {statsState.phase === "unavailable" ? (
            <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{copy.statsUnavailable}</p>
          ) : null}
          {statsState.phase === "error" ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{copy.statsError}</p>
              <button
                type="button"
                onClick={() => reloadStats()}
                className="rounded-lg border border-[color:var(--aipify-border)] px-3 py-1.5 text-sm font-semibold"
              >
                {copy.retry}
              </button>
            </div>
          ) : null}
          {stats ? (
            <>
              <dl className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  [copy.clicks, formatMeasuredCount(stats.clicks, copy.notMeasured), copy.clicksHint],
                  [copy.registrations, formatMeasuredCount(stats.registrations, copy.notMeasured), ""],
                  [copy.paidSales, formatMeasuredCount(stats.paidSales, copy.notMeasured), ""],
                  [
                    copy.earnedCommission,
                    formatCommission(stats.earnedCommissionByCurrency, locale, copy.statsUnavailable),
                    "",
                  ],
                ].map(([label, value, hint]) => (
                  <div key={label} className="rounded-xl bg-[#F6F4FB] p-4">
                    <dt className="text-xs font-medium text-[#667085]">{label}</dt>
                    <dd className="mt-1 text-xl font-semibold text-[#1E293B]">{value}</dd>
                    {hint ? <p className="mt-1 text-xs text-[#667085]">{hint}</p> : null}
                  </div>
                ))}
              </dl>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {copy.registrationConversion}: {formatConversion(stats.registrationConversion, locale, copy.notCalculable, copy.notMeasured)}
                </p>
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {copy.paidConversion}: {formatConversion(stats.paidConversion, locale, copy.notCalculable, copy.notMeasured)}
                </p>
              </div>
              {channelRows.length > 0 ? (
                <div className="mt-5 overflow-x-auto">
                  <h3 className="text-sm font-semibold">{copy.channelCompareTitle}</h3>
                  <table className="mt-2 min-w-full text-left text-sm">
                    <thead className="text-[color:var(--aipify-text-secondary)]">
                      <tr>
                        <th className="px-3 py-2 font-medium">{labels.channel}</th>
                        <th className="px-3 py-2 font-medium">{copy.clicks}</th>
                        <th className="px-3 py-2 font-medium">{copy.registrations}</th>
                        <th className="px-3 py-2 font-medium">{copy.paidSales}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {channelRows.map(([channel, row]) => (
                        <tr key={channel} className="border-t border-[color:var(--aipify-border)]">
                          <td className="px-3 py-2">
                            {labels.channels[channel] ??
                              (isCspSocialPlatform(channel) ? labels.social.platforms[channel] : channel)}
                          </td>
                          <td className="px-3 py-2">{formatMeasuredCount(row.clicks, copy.notMeasured)}</td>
                          <td className="px-3 py-2">{formatMeasuredCount(row.registrations, copy.notMeasured)}</td>
                          <td className="px-3 py-2">{formatMeasuredCount(row.paidSales, copy.notMeasured)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </>
          ) : null}
          {hasOtherCompanies ? (
            <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{copy.merchantStatsUnavailable}</p>
          ) : null}
        </section>
      ) : null}

      {tab === "help" && attribution ? (
        <section className="rounded-2xl border border-[#E8E4F2] bg-white p-5">
          <h2 className="text-xl font-semibold text-[#1E293B]">{attribution.title}</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#475569]">{attribution.body}</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {attribution.channels.map((channel) => (
              <li key={channel.id} className="rounded-xl bg-[#F6F4FB] p-4">
                <p className="text-sm font-semibold text-[#1E293B]">{channel.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#475569]">{channel.body}</p>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-base font-semibold text-[#1E293B]">{attribution.recordedTitle}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#475569]">{attribution.recordedBody}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#64748B]">{attribution.visitsNote}</p>
          <h3 className="mt-5 text-base font-semibold text-[#1E293B]">{attribution.flowTitle}</h3>
          <p className="mt-1 text-sm leading-relaxed text-[#475569]">{attribution.flowBody}</p>
        </section>
      ) : null}

      {tab === "mine" ? (
        <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
          <h2 className="text-lg font-semibold">{labels.existingTitle}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{copy.deactivateMeaning}</p>
          {campaign ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <CspCampaignProductCombobox
                value={productFilter}
                options={[
                  { id: "all", label: copy.filterAny },
                  ...options.map((o) => ({ id: o.key, label: o.title })),
                  { id: "unknown", label: labels.productUnknown },
                ]}
                onChange={setProductFilter}
                label={labels.product}
                placeholder={labels.productPlaceholder}
                searchLabel={copy.productSearch}
                noMatchLabel={copy.noMatch}
                listLabel={labels.product}
              />
              <CspCampaignProductCombobox
                value={channelFilter}
                options={[
                  { id: "all", label: copy.filterAny },
                  ...OTHER_CHANNELS.map((channel) => ({
                    id: channel,
                    label: labels.channels[channel] ?? channel,
                  })),
                  ...(["instagram", "facebook", "x", "linkedin", "tiktok", "snapchat"] as const).map((channel) => ({
                    id: channel,
                    label: labels.social.platforms[channel],
                  })),
                ]}
                onChange={setChannelFilter}
                label={labels.channel}
                placeholder={copy.filterAny}
                searchLabel={copy.filterSearch}
                noMatchLabel={copy.noMatch}
                listLabel={labels.channel}
              />
              <CspCampaignProductCombobox
                value={statusFilter}
                options={[
                  { id: "all", label: copy.filterAny },
                  { id: "active", label: labels.statusActive },
                  { id: "deactivated", label: labels.statusDeactivated },
                ]}
                onChange={(id) => setStatusFilter(id as typeof statusFilter)}
                label={copy.statusLabel}
                placeholder={copy.filterAny}
                searchLabel={copy.filterSearch}
                noMatchLabel={copy.noMatch}
                listLabel={copy.statusLabel}
              />
            </div>
          ) : null}
          {linksState.phase === "loading" ? <AipifyLoader centered /> : null}
          {linksState.phase === "unavailable" ? (
            <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.failClosed}</p>
          ) : null}
          {linksState.phase === "error" ? (
            <p className="mt-3 text-sm text-[color:var(--aipify-text-secondary)]">{labels.error}</p>
          ) : null}
          {showAipify && linksState.phase === "ready" && filteredAipifyLinks.length === 0 && visibleMerchantLinks.length === 0 ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.existingEmpty}</p>
              <button
                type="button"
                onClick={() => setTab("create")}
                className="inline-flex rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white"
              >
                {copy.emptyCreateCta}
              </button>
            </div>
          ) : null}
          {confirmDeactivateCode ? (
            <div
              className="mt-4 rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted,#F7F6F3)] p-4"
              role="alertdialog"
              aria-labelledby="csp-deactivate-confirm-title"
            >
              <p id="csp-deactivate-confirm-title" className="text-sm text-[color:var(--aipify-text-primary)]">
                {labels.deactivateConfirm}
              </p>
              <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{copy.deactivateMeaning}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(deactivatingCode) || pending}
                  onClick={() => {
                    const code = confirmDeactivateCode;
                    setConfirmDeactivateCode(null);
                    void onDeactivate(code);
                  }}
                  className="inline-flex min-h-10 items-center rounded-xl bg-[#7C3AED] px-3 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {labels.deactivate}
                </button>
                <button
                  type="button"
                  disabled={Boolean(deactivatingCode) || pending}
                  onClick={() => setConfirmDeactivateCode(null)}
                  className="inline-flex min-h-10 items-center rounded-xl border border-[color:var(--aipify-border)] px-3 text-sm font-semibold disabled:opacity-50"
                >
                  {labels.deactivateCancel}
                </button>
              </div>
            </div>
          ) : null}
          {showAipify && linksState.phase === "ready" && filteredAipifyLinks.length > 0 ? (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-[color:var(--aipify-text-secondary)]">
                  <tr>
                    <th className="px-3 py-2 font-medium">{copy.campaignCol}</th>
                    <th className="px-3 py-2 font-medium">{labels.productCol}</th>
                    <th className="px-3 py-2 font-medium">{labels.channel}</th>
                    <th className="px-3 py-2 font-medium">{campaign ? copy.clicks : labels.visitsCol}</th>
                    {campaign ? <th className="px-3 py-2 font-medium">{copy.registrations}</th> : null}
                    {campaign ? <th className="px-3 py-2 font-medium">{copy.paidSales}</th> : null}
                    <th className="px-3 py-2 font-medium">{copy.createdCol}</th>
                    <th className="px-3 py-2 font-medium">{labels.statusActive}</th>
                    <th className="px-3 py-2 font-medium">{labels.actionsCol}</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAipifyLinks.map((link) => {
                    const rowStats = statsByCode.get(link.code);
                    const clickValue = rowStats ? rowStats.clicks : link.visits;
                    return (
                      <tr key={link.code} className="border-t border-[color:var(--aipify-border)]">
                        <td className="px-3 py-2">{copy.unnamedCampaign}</td>
                        <td className="px-3 py-2">
                          {link.productKey
                            ? (cspProductDisplayName(link.productKey, locale) ?? labels.unavailable)
                            : labels.productUnknown}
                        </td>
                        <td className="px-3 py-2">
                          {link.channel
                            ? labels.channels[link.channel] ??
                              (isCspSocialPlatform(link.channel)
                                ? labels.social.platforms[link.channel]
                                : link.channel)
                            : labels.unavailable}
                        </td>
                        <td className="px-3 py-2">
                          {clickValue == null ? labels.visitsUnknown : clickValue}
                        </td>
                        {campaign ? (
                          <td className="px-3 py-2">
                            {formatMeasuredCount(rowStats?.registrations ?? null, copy.notMeasured)}
                          </td>
                        ) : null}
                        {campaign ? (
                          <td className="px-3 py-2">
                            {formatMeasuredCount(rowStats?.paidSales ?? null, copy.notMeasured)}
                          </td>
                        ) : null}
                        <td className="px-3 py-2">{formatCampaignDate(link.createdAt, locale, labels.unavailable)}</td>
                        <td className="px-3 py-2">
                          <AipifyStatusBadge
                            kind={link.active ? "verified" : "needs_attention"}
                            label={link.active ? labels.statusActive : labels.statusDeactivated}
                          />
                        </td>
                        <td className="px-3 py-2">
                          {link.active ? (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => void copyExisting(link.code, link.channel, link.productKey)}
                                className="rounded-lg border border-[color:var(--aipify-border)] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                              >
                                {labels.copyLink}
                              </button>
                              <button
                                type="button"
                                disabled={pending}
                                onClick={() => openExisting(link.code, link.channel, link.productKey)}
                                className="rounded-lg border border-[color:var(--aipify-border)] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                              >
                                {labels.openLink}
                              </button>
                              <button
                                type="button"
                                disabled={deactivatingCode === link.code || pending}
                                onClick={() => setConfirmDeactivateCode(link.code)}
                                className="rounded-lg border border-[color:var(--aipify-border)] px-2.5 py-1 text-xs font-semibold disabled:opacity-50"
                                aria-label={labels.deactivate}
                              >
                                ⋯
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[color:var(--aipify-text-secondary)]">{labels.unavailable}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
          {visibleMerchantLinks.length > 0 ? (
            <ul className="mt-4 space-y-3">
              {visibleMerchantLinks.map((row) => (
                <li key={row.id} className="rounded-xl border border-[color:var(--aipify-border)] p-4">
                  <p className="text-sm font-semibold">{row.companyName}</p>
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {row.general ? copy.generalLink : row.title}
                  </p>
                  {row.path ? (
                    <p className="mt-1 break-all text-sm text-[color:var(--aipify-text-secondary)]">{row.path}</p>
                  ) : (
                    <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{row.unavailable}</p>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {tab === "create" ? (
        <section className="rounded-2xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] p-6 shadow-sm">
          <h2 className="text-lg font-semibold">{labels.title}</h2>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.howItWorks}</p>
          <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.gatesHint}</p>
          {campaign ? (
            <label className="mt-4 block max-w-xl text-sm">
              <span className="font-medium">{copy.campaignName}</span>
              <input
                type="text"
                value={campaignName}
                maxLength={CAMPAIGN_NAME_MAX + 8}
                onChange={(event) => setCampaignName(event.target.value)}
                className="mt-1 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 text-sm"
              />
              <span className="mt-1 block text-xs text-[color:var(--aipify-text-secondary)]">
                {copy.campaignNameHint} {copy.campaignNameUnsupported}
              </span>
            </label>
          ) : null}
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            {hasOtherCompanies ? (
              <CspCampaignProductCombobox
                value={createCompanyId}
                options={companyOptions}
                onChange={onCompanyChange}
                label={copy.chooseCompany}
                placeholder={copy.chooseCompany}
                searchLabel={copy.companySearch}
                noMatchLabel={copy.noMatch}
                listLabel={copy.chooseCompany}
              />
            ) : (
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                {copy.oneCompany}: {aipifyProgramName?.trim() || copy.filterCompanyAipify}
              </p>
            )}
            {createCompanyId === SELLER_COMPANY_NAV_AIPIFY_ID ? (
              options.length === 0 ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
                  {labels.noProducts}
                </p>
              ) : (
                <CspCampaignProductCombobox
                  value={productKey}
                  options={options.map((o) => ({
                    id: o.key,
                    label: o.title,
                    hint: o.certified ? null : labels.certificationNeeded,
                  }))}
                  onChange={(id) => {
                    setProductKey(id);
                    resetCreateResult();
                  }}
                  label={copy.chooseProduct}
                  placeholder={labels.productPlaceholder}
                  searchLabel={copy.productSearch}
                  noMatchLabel={copy.noMatch}
                  listLabel={copy.chooseProduct}
                />
              )
            ) : null}
          </div>
          {selectedProduct && !selectedProduct.certified ? (
            <div className="mt-3 space-y-2">
              <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.certificationNeeded}</p>
              <Link
                href={SELLER_ACADEMY_HUB_ROUTE}
                className="inline-flex text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
              >
                {copy.academyCta}
              </Link>
            </div>
          ) : null}
          {createCompanyId === SELLER_COMPANY_NAV_AIPIFY_ID && selectedDestination ? (
            <div className="mt-4 rounded-xl bg-[#F6F4FB] p-4">
              <p className="text-sm font-semibold">{copy.destinationTitle}</p>
              <p className="mt-1 break-all text-sm text-[color:var(--aipify-text-secondary)]">{selectedDestination}</p>
              <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{copy.destinationBody}</p>
            </div>
          ) : createCompanyId === SELLER_COMPANY_NAV_AIPIFY_ID && productKey ? (
            <p className="mt-4 text-sm text-[color:var(--aipify-text-secondary)]">{copy.destinationUnknown}</p>
          ) : null}

          {createCompanyId === SELLER_COMPANY_NAV_AIPIFY_ID ? (
            options.length === 0 ? null : (
              <form className="mt-5 space-y-5" onSubmit={onSubmit}>
                <div>
                  <p className="mb-2 text-sm font-medium">{labels.socialSection}</p>
                  <CspSocialPlatformPicker labels={labels.social} value={social} onChange={setSocial} />
                </div>

                <fieldset>
                  <legend className="text-sm font-medium">{labels.otherChannels}</legend>
                  <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    {OTHER_CHANNELS.map((channel) => {
                      const selected = social.length === 0 && otherChannel === channel;
                      return (
                        <li key={channel}>
                          <button
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setSocial([]);
                              setOtherChannel(channel);
                            }}
                            className={`w-full rounded-xl border-2 px-3 py-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--aipify-focus-ring)] ${
                              selected
                                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                                : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] text-[color:var(--aipify-text-primary)]"
                            }`}
                          >
                            {labels.channels[channel] ?? channel}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </fieldset>

                <button
                  type="submit"
                  disabled={pending || !productKey || selectedProduct?.certified !== true}
                  className="inline-flex w-fit rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {pending ? labels.creating : labels.submit}
                </button>
              </form>
            )
          ) : (
            <ul className="mt-5 space-y-3">
              {merchantCreateLinks.length === 0 ? (
                <li className="text-sm text-[color:var(--aipify-text-secondary)]">{copy.noCompany}</li>
              ) : (
                merchantCreateLinks.map((row) => (
                  <li key={row.id} className="rounded-xl border border-[color:var(--aipify-border)] p-4">
                    <p className="text-sm font-semibold">{row.general ? copy.generalLink : row.title}</p>
                    {row.path ? (
                      <p className="mt-1 break-all text-sm text-[color:var(--aipify-text-secondary)]">{row.path}</p>
                    ) : (
                      <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{row.unavailable}</p>
                    )}
                  </li>
                ))
              )}
            </ul>
          )}
          {message ? (
            <div
              className={`mt-4 rounded-xl border p-3 text-sm ${
                message.ok ? "border-teal-300 bg-teal-50 text-teal-900" : "border-orange-300 bg-orange-50 text-orange-900"
              }`}
              role="status"
            >
              <p className="break-all">{message.text}</p>
              {createdUrl ? (
                <div className="mt-2 space-y-2">
                  {createdDestination ? (
                    <p className="text-sm">
                      {copy.destinationTitle}: {createdDestination}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void copyCreated()}
                      className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                    >
                      {copied ? labels.copied : labels.copy}
                    </button>
                    <a
                      href={createdUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[color:var(--aipify-companion-purple)]"
                    >
                      {labels.openLink}
                    </a>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
