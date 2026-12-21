"use client";

/**
 * Commerce Integration Center — Phase A surface on Settings → Tracking.
 * Extends existing /app/sales-partner/settings?tab=tracking (no parallel route).
 */

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CodeXml,
  CreditCard,
  Globe,
  HelpCircle,
  LayoutGrid,
  Plug,
  Search,
  ShoppingBag,
  ShieldCheck,
} from "lucide-react";
import { MerchantIntegrationCard } from "./MerchantIntegrationCard";
import { CommerceConnectionWizard } from "./CommerceConnectionWizard";
import { CommerceConnectedDashboard } from "./CommerceConnectedDashboard";
import { CommerceProductImportPanel } from "./CommerceProductImportPanel";
import {
  filterCicProviders,
  isCicPhaseBWizardProvider,
  type CicCategoryId,
  type CicProviderId,
  cicPhaseADisplayStatus,
  cicStatusToAipifyKind,
} from "@/lib/commerce-integration-center";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  locale?: string;
};

const CATEGORY_ORDER: CicCategoryId[] = [
  "all",
  "stores",
  "payments",
  "websites",
  "developer",
];

function categoryIcon(id: CicCategoryId) {
  switch (id) {
    case "stores":
      return ShoppingBag;
    case "payments":
      return CreditCard;
    case "websites":
      return Globe;
    case "developer":
      return CodeXml;
    default:
      return LayoutGrid;
  }
}

function providerBody(
  id: CicProviderId,
  labels: SalesPartnerCommercialLabels,
): string {
  switch (id) {
    case "shopify":
      return labels.cicProviderShopifyBody;
    case "woocommerce":
      return labels.cicProviderWooBody;
    case "bigcommerce":
      return labels.cicProviderBigcommerceBody;
    case "magento":
      return labels.cicProviderMagentoBody;
    case "wix":
      return labels.cicProviderWixBody;
    case "squarespace":
      return labels.cicProviderSquarespaceBody;
    case "stripe":
      return labels.cicProviderStripeBody;
    case "paypal":
      return labels.cicProviderPaypalBody;
    case "vipps_mobilepay":
      return labels.cicProviderVippsBody;
    case "klarna":
      return labels.cicProviderKlarnaBody;
    case "square":
      return labels.cicProviderSquareBody;
    case "mollie":
      return labels.cicProviderMollieBody;
    case "wordpress":
      return labels.cicProviderWordpressBody;
    case "api_webhooks":
      return labels.cicProviderApiBody;
    case "universal_tracking":
      return labels.cicProviderUniversalBody;
    default:
      return labels.cicIntro;
  }
}

function providerTitle(
  id: CicProviderId,
  labels: SalesPartnerCommercialLabels,
  fallback: string,
): string {
  switch (id) {
    case "shopify":
      return labels.cicProviderShopifyTitle;
    case "woocommerce":
      return labels.cicProviderWooTitle;
    case "bigcommerce":
      return labels.cicProviderBigcommerceTitle;
    case "magento":
      return labels.cicProviderMagentoTitle;
    case "wix":
      return labels.cicProviderWixTitle;
    case "squarespace":
      return labels.cicProviderSquarespaceTitle;
    case "stripe":
      return labels.cicProviderStripeTitle;
    case "paypal":
      return labels.cicProviderPaypalTitle;
    case "vipps_mobilepay":
      return labels.cicProviderVippsTitle;
    case "klarna":
      return labels.cicProviderKlarnaTitle;
    case "square":
      return labels.cicProviderSquareTitle;
    case "mollie":
      return labels.cicProviderMollieTitle;
    case "wordpress":
      return labels.cicProviderWordpressTitle;
    case "api_webhooks":
      return labels.cicProviderApiTitle;
    case "universal_tracking":
      return labels.cicProviderUniversalTitle;
    default:
      return fallback;
  }
}

function statusLabelFor(
  status: ReturnType<typeof cicPhaseADisplayStatus>,
  labels: SalesPartnerCommercialLabels,
): string {
  switch (status) {
    case "connected":
      return labels.cicStatusConnected;
    case "syncing":
      return labels.cicStatusSyncing;
    case "testing":
      return labels.cicStatusTesting;
    case "pending_approval":
      return labels.cicStatusPendingApproval;
    case "needs_attention":
      return labels.cicStatusNeedsAttention;
    case "disconnected":
      return labels.cicStatusDisconnected;
    case "unavailable":
      return labels.cicStatusUnavailable;
    case "available":
      return labels.cicStatusAvailable;
    case "not_connected":
    default:
      return labels.cicStatusNotConnected;
  }
}

function categoryLabel(
  id: CicCategoryId,
  labels: SalesPartnerCommercialLabels,
): string {
  switch (id) {
    case "stores":
      return labels.cicCategoryStores;
    case "payments":
      return labels.cicCategoryPayments;
    case "websites":
      return labels.cicCategoryWebsites;
    case "developer":
      return labels.cicCategoryDeveloper;
    default:
      return labels.cicCategoryAll;
  }
}

export function CommerceIntegrationCenterPanel({ labels, locale = "" }: Props) {
  const searchParams = useSearchParams();
  const [category, setCategory] = useState<CicCategoryId>("all");
  const [query, setQuery] = useState("");
  const [wizardProvider, setWizardProvider] = useState<CicProviderId | null>(
    null,
  );
  const [importProvider, setImportProvider] = useState<CicProviderId | null>(
    "shopify",
  );
  const [oauthConnectionId, setOauthConnectionId] = useState<string | null>(null);
  const [oauthAuthorized, setOauthAuthorized] = useState(false);

  useEffect(() => {
    const cic = searchParams.get("cic");
    const oauth = searchParams.get("oauth");
    const connectionId = searchParams.get("connection_id");
    if (cic === "shopify" && isCicPhaseBWizardProvider("shopify")) {
      setWizardProvider("shopify");
      setImportProvider("shopify");
    }
    if (oauth === "authorized" && connectionId) {
      setOauthAuthorized(true);
      setOauthConnectionId(connectionId);
    }
  }, [searchParams]);

  useEffect(() => {
    const oauth = searchParams.get("oauth");
    const shop = searchParams.get("shop");
    if (oauth !== "pending_bind" || !shop) return;

    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(
          "/api/app/sales-partner/commerce-integrations/oauth/shopify/complete-pending",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ shop, merchant_consent: true }),
          },
        );
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          connection_id?: string | null;
          stored?: boolean;
        } | null;
        if (cancelled || !res.ok || !json?.ok) return;
        if (json.connection_id) {
          setOauthAuthorized(true);
          setOauthConnectionId(json.connection_id);
          setWizardProvider("shopify");
          setImportProvider("shopify");
        }
      } catch {
        // Leave pending state; merchant can retry from wizard after org is ready.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  const providers = useMemo(
    () => filterCicProviders({ category, query }),
    [category, query],
  );

  return (
    <section className="space-y-4">
      <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-5 shadow-[0_1px_2px_rgba(32,35,54,0.04),0_8px_24px_rgba(32,35,54,0.05)] sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex gap-3">
            <span
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]"
              aria-hidden
            >
              <Plug className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-semibold text-[color:var(--aipify-text-primary)]">
                {labels.cicTitle}
              </h2>
              <p className="mt-1 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.cicIntro}
              </p>
              {category === "payments" ? (
                <p className="mt-2 max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.cicPaymentsAdvancedHint}
                </p>
              ) : null}
              <p className="mt-2 text-xs text-[color:var(--aipify-text-muted)]">
                {labels.settingsTrackingCommissionNote}
              </p>
            </div>
          </div>
          <a
            href="/app/assistant"
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/50 px-3 py-2 text-sm text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-companion-purple)]/40 hover:text-[color:var(--aipify-companion-purple)]"
            title={labels.cicHelpHint}
          >
            <HelpCircle className="h-4 w-4 shrink-0" aria-hidden />
            {labels.cicHelpLabel}
          </a>
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-[color:var(--aipify-border)] pt-4 lg:flex-row lg:items-center lg:justify-between">
          <nav
            className="flex flex-wrap gap-2"
            aria-label={labels.cicCategoryNavLabel}
          >
            {CATEGORY_ORDER.map((id) => {
              const selected = id === category;
              const Icon = categoryIcon(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setCategory(id)}
                  className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${
                    selected
                      ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text-primary)] shadow-sm"
                      : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)] hover:border-[color:var(--aipify-companion-purple)]/40"
                  }`}
                  aria-pressed={selected}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {categoryLabel(id, labels)}
                </button>
              );
            })}
          </nav>

          <label className="relative block w-full max-w-sm">
            <span className="sr-only">{labels.cicSearchLabel}</span>
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[color:var(--aipify-text-muted)]"
              aria-hidden
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={labels.cicSearchPlaceholder}
              className="min-h-9 w-full rounded-xl border border-[color:var(--aipify-border)] bg-white py-2 pl-9 pr-3 text-sm text-[color:var(--aipify-text-primary)] placeholder:text-[color:var(--aipify-text-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            />
          </label>
        </div>
      </div>

      {providers.length === 0 ? (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-8 text-center">
          <p className="text-sm font-medium text-[color:var(--aipify-text-primary)]">
            {labels.cicEmptyTitle}
          </p>
          <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
            {labels.cicEmptyBody}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {providers.map((row) => {
            const displayStatus = cicPhaseADisplayStatus(row.phaseAStatus);
            const isSetup =
              row.id === "wordpress" ||
              row.id === "api_webhooks" ||
              row.id === "universal_tracking";
            const wizardReady = isCicPhaseBWizardProvider(row.id);
            const dormant = row.launchVisibility === "advanced_dormant";
            const canOpenWizard = wizardReady && !dormant;
            return (
              <MerchantIntegrationCard
                key={row.id}
                providerId={row.id}
                logoSrc={row.brand.src}
                categoryIcon={row.brand.categoryIcon}
                title={providerTitle(row.id, labels, row.displayName)}
                body={providerBody(row.id, labels)}
                statusLabel={statusLabelFor(displayStatus, labels)}
                statusKind={cicStatusToAipifyKind(displayStatus)}
                ctaLabel={
                  isSetup ? labels.cicCtaSetup : labels.cicCtaConnect
                }
                ctaKind={isSetup ? "setup" : "connect"}
                ctaDisabled={!canOpenWizard}
                onCtaClick={
                  canOpenWizard
                    ? () => {
                        setWizardProvider(row.id);
                        setImportProvider(row.id);
                      }
                    : undefined
                }
                disabledReason={
                  dormant
                    ? labels.cicPaymentsAdvancedHint
                    : canOpenWizard
                      ? labels.cicWizardOpenHint
                      : labels.cicConnectUnavailable
                }
              />
            );
          })}
        </div>
      )}

      <CommerceConnectedDashboard labels={labels} connection={null} />

      {importProvider && isCicPhaseBWizardProvider(importProvider) ? (
        <CommerceProductImportPanel
          labels={labels}
          providerId={importProvider}
          connectionId={oauthConnectionId}
          locale={locale}
        />
      ) : null}

      <div className="flex gap-3 rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4">
        <span
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[color:var(--aipify-companion-purple)]/10 text-[color:var(--aipify-companion-purple)]"
          aria-hidden
        >
          <ShieldCheck className="h-4 w-4" />
        </span>
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.cicCommissionNote}
        </p>
      </div>

      {wizardProvider ? (
        <CommerceConnectionWizard
          labels={labels}
          providerId={wizardProvider}
          initialAuthorized={oauthAuthorized}
          initialConnectionId={oauthConnectionId}
          onClose={() => setWizardProvider(null)}
        />
      ) : null}
    </section>
  );
}
