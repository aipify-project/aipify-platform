"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  History,
  Layers,
  Link2,
  Plug,
  ShieldCheck,
} from "lucide-react";
import {
  filterActiveHubConnections,
  filterCustomerIntegrationsCatalogProviders,
  parseAppPortalIntegrationsHub,
  refreshAppPortalIntegrationSurfaces,
  type AppPortalIntegrationsHub,
  type AppPortalIntegrationsLabels,
} from "@/lib/app-portal/integrations";
import { IntegrationConnectionRow } from "@/components/app/app-portal/IntegrationConnectionRow";
import { AppErrorState, AppLoadingState } from "@/components/app/design";
import { integrationCategoryLabel } from "@/lib/app-portal/integrations/category-label";
import {
  connectionToCanonicalInput,
  resolveIntegrationCanonicalStatus,
} from "@/lib/app-portal/integrations/canonical-status";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AppPremiumShell } from "@/lib/design/app-premium-shell";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

const HUB_TABS = ["overview", "mine", "all", "activity", "security"] as const;
type HubTab = (typeof HUB_TABS)[number];

function parseHubTab(raw: string | null): HubTab {
  if (raw && (HUB_TABS as readonly string[]).includes(raw)) return raw as HubTab;
  return "overview";
}

type AppPortalIntegrationsHubPanelProps = {
  labels: AppPortalIntegrationsLabels;
  /** Retained for call-site compatibility; FAQ block removed from hub (V8). */
  faqLabels?: Record<string, string>;
  answerLabels?: Record<string, string>;
};

function needsAttention(connection: AppPortalIntegrationsHub["connections"][number]): boolean {
  const canonical = resolveIntegrationCanonicalStatus(connectionToCanonicalInput(connection));
  return (
    canonical === "verification_failed" ||
    canonical === "rotation_required" ||
    canonical === "verification_pending" ||
    Boolean(connection.last_test_failed_at && !connection.last_test_success_at)
  );
}

function KpiCard({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Link2;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-3 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--app-text-muted)]">
            {label}
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-[var(--app-text)]">{value}</p>
        </div>
      </div>
    </div>
  );
}

export function AppPortalIntegrationsHubPanel({
  labels,
}: AppPortalIntegrationsHubPanelProps) {
  const router = useRouter();
  const [hub, setHub] = useState<AppPortalIntegrationsHub | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<HubTab>(() => {
    if (typeof window === "undefined") return "overview";
    return parseHubTab(new URLSearchParams(window.location.search).get("tab"));
  });
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<string>("all");

  const selectTab = useCallback((next: HubTab) => {
    setTab(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (next === "overview") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(null, "", `${url.pathname}${url.search}${url.hash}`);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/app-portal/integrations", { cache: "no-store" });
    if (res.ok) {
      const parsed = parseAppPortalIntegrationsHub(await res.json());
      if (parsed) {
        parsed.connections = filterActiveHubConnections(parsed.connections);
        setHub(parsed);
      }
    }
    setLoading(false);
    refreshAppPortalIntegrationSurfaces(router);
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onPop = () => {
      selectTab(parseHubTab(new URLSearchParams(window.location.search).get("tab")));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [selectTab]);

  const providers = useMemo(
    () => (hub ? filterCustomerIntegrationsCatalogProviders(hub.providers) : []),
    [hub],
  );

  const attentionCount = useMemo(
    () => (hub ? hub.connections.filter(needsAttention).length : 0),
    [hub],
  );

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return providers.filter((provider) => {
      if (category !== "all" && provider.category !== category) return false;
      if (!q) return true;
      return (
        provider.display_name.toLowerCase().includes(q) ||
        provider.provider_key.toLowerCase().includes(q)
      );
    });
  }, [providers, search, category]);

  const categories = useMemo(() => {
    const keys = new Set(providers.map((p) => p.category).filter(Boolean));
    return ["all", ...Array.from(keys).sort()];
  }, [providers]);

  if (loading && !hub) {
    return <AppLoadingState message={labels.hub.loading} />;
  }

  if (!hub) {
    return (
      <AppErrorState
        title={labels.hub.centerTitle || labels.hub.title}
        description={labels.hub.loadError}
        retryLabel={labels.hub.actions.retry}
        onRetry={() => {
          void load();
        }}
      />
    );
  }

  const tabs: Array<{ id: HubTab; label: string; icon: typeof Plug }> = [
    { id: "overview", label: labels.hub.tabOverview, icon: Plug },
    { id: "mine", label: labels.hub.tabMine, icon: Link2 },
    { id: "all", label: labels.hub.tabAll, icon: Layers },
    { id: "activity", label: labels.hub.tabActivity, icon: History },
    { id: "security", label: labels.hub.tabSecurity, icon: ShieldCheck },
  ];

  return (
    <div className={`w-full ${AppLayoutClasses.sectionGap}`} data-integration-center="v1">
      <header className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
            <Plug className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-[var(--app-text)] sm:text-xl">
              {labels.hub.centerTitle || labels.hub.title}
            </h2>
            <p className="mt-1 text-sm text-[var(--app-text-muted)]">
              {labels.hub.centerSubtitle || labels.hub.subtitle}
            </p>
          </div>
        </div>
        <div
          className="mt-4 flex flex-wrap gap-2"
          role="tablist"
          aria-label={labels.hub.centerTitle || labels.hub.title}
        >
          {tabs.map((item) => {
            const selected = tab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => selectTab(item.id)}
                className={`inline-flex min-h-9 items-center gap-2 rounded-xl px-3 text-sm font-medium ${AppPremiumShell.focusRing} ${
                  selected
                    ? "border-2 border-[#16A34A] bg-white text-[var(--app-text)]"
                    : "border border-[var(--app-border)] bg-white text-[var(--app-text)]"
                }`}
              >
                <Icon className="h-4 w-4 text-[#7950DF]" aria-hidden />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <KpiCard icon={Link2} label={labels.hub.kpiConnected} value={hub.connections.length} />
        <KpiCard icon={AlertTriangle} label={labels.hub.kpiNeedsAttention} value={attentionCount} />
        <KpiCard icon={Layers} label={labels.hub.kpiAvailable} value={providers.length} />
      </div>

      {hub.duplicate_warnings.length > 0 ? (
        <section
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-5 shadow-sm"
          role="status"
        >
          <h3 className="font-semibold text-amber-950">{labels.hub.duplicateWarningTitle}</h3>
          <p className="mt-2 text-sm text-amber-900">{labels.hub.duplicateWarningBody}</p>
          <ul className="mt-4 space-y-3">
            {hub.duplicate_warnings.map((warning) => (
              <li
                key={`${warning.normalized_base_url}:${warning.external_organization_id ?? "none"}`}
                className="rounded-xl border border-amber-100 bg-white/80 p-4 text-sm"
              >
                <p className="font-medium text-[var(--app-text)]">
                  {warning.normalized_base_url || warning.external_organization_id}
                </p>
                <p className="mt-1 text-[var(--app-text-muted)]">{warning.provider_keys.join(" · ")}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {tab === "overview" ? (
        <section className="space-y-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-sm">
          <p className="text-sm text-[var(--app-text)]">{labels.hub.overviewNextAction}</p>
          <p className="text-sm text-[var(--app-text-muted)]">{labels.hub.merchantCommerceNote}</p>
          <p className="rounded-xl border border-[#E0E3EB] bg-[#F7F6F3] px-4 py-3 text-sm text-[var(--app-text)]">
            {hub.read_only_principle || labels.hub.readOnlyPrinciple}
          </p>
          {!hub.can_manage ? (
            <p className="text-sm text-amber-800">{labels.hub.viewOnlyNote}</p>
          ) : (
            <p className="text-sm text-[var(--app-text-muted)]">{labels.hub.canManageNote}</p>
          )}
          {attentionCount > 0 ? (
            <button
              type="button"
              className={`inline-flex min-h-10 items-center rounded-xl bg-[#7950DF] px-4 text-sm font-semibold text-white ${AppPremiumShell.focusRing}`}
              onClick={() => selectTab("mine")}
            >
              {labels.hub.tabMine}
            </button>
          ) : null}
          <Link
            href={`${SALES_PARTNER_COMMERCIAL_SURFACE_BASE}/settings?tab=tracking`}
            className={`inline-flex min-h-10 items-center rounded-xl border border-[var(--app-border)] px-4 text-sm font-medium text-[var(--app-text)] ${AppPremiumShell.focusRing}`}
          >
            {labels.hub.openCommerceTracking}
          </Link>
        </section>
      ) : null}

      {tab === "mine" ? (
        <section className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h3 className="font-semibold text-[var(--app-text)]">{labels.hub.connectedTitle}</h3>
            {hub.can_manage ? (
              <Link
                href="/app/platform/integrations/connect"
                className={`text-sm font-medium text-[#7950DF] ${AppPremiumShell.focusRing}`}
              >
                {labels.hub.connectCta}
              </Link>
            ) : null}
          </div>
          {hub.connections.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--app-text-muted)]">{labels.hub.noConnections}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {hub.connections.map((conn) => (
                <IntegrationConnectionRow
                  key={conn.id}
                  connection={conn}
                  providers={hub.providers}
                  labels={labels}
                  canManage={hub.can_manage}
                  onRefresh={load}
                />
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {tab === "all" ? (
        <section className="space-y-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-sm">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={labels.hub.searchPlaceholder}
              className={`min-h-10 min-w-[12rem] flex-1 rounded-xl border border-[var(--app-border)] px-3 text-sm ${AppPremiumShell.focusRing}`}
              aria-label={labels.hub.searchPlaceholder}
            />
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label={labels.hub.categoryAll}>
            {categories.map((key) => {
              const selected = category === key;
              const label =
                key === "all"
                  ? labels.hub.categoryAll
                  : integrationCategoryLabel(key, labels.hub);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategory(key)}
                  className={`inline-flex min-h-9 items-center rounded-xl px-3 text-sm font-medium ${
                    selected
                      ? "border-2 border-[#16A34A] bg-white text-[var(--app-text)]"
                      : "border border-[var(--app-border)] bg-white text-[var(--app-text)]"
                  }`}
                  aria-pressed={selected}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {filteredProviders.map((provider) => {
              const connected = hub.connections.some(
                (c) => c.provider_key === provider.provider_key,
              );
              return (
                <li
                  key={provider.provider_key}
                  className="flex min-h-[11rem] flex-col rounded-xl border border-[var(--app-border)] bg-white p-4"
                >
                  <div className="flex flex-1 flex-col items-center justify-center text-center">
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
                      <Plug className="h-6 w-6" aria-hidden />
                    </span>
                    <p className="mt-3 text-base font-semibold text-[var(--app-text)]">
                      {provider.display_name}
                    </p>
                    <p className="mt-1 text-sm text-[var(--app-text-muted)]">
                      {integrationCategoryLabel(provider.category, labels.hub)}
                    </p>
                    {connected ? (
                      <div className="mt-2">
                        <AipifyStatusBadge kind="verified" label={labels.hub.kpiConnected} />
                      </div>
                    ) : null}
                  </div>
                  {hub.can_manage ? (
                    <Link
                      href={`/app/platform/integrations/connect/${provider.provider_key}`}
                      className={`mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-[var(--app-border)] text-sm font-medium text-[var(--app-text)] ${AppPremiumShell.focusRing}`}
                    >
                      {connected ? labels.hub.manageCta : labels.hub.viewIntegration}
                    </Link>
                  ) : (
                    <p className="mt-4 text-center text-xs text-[var(--app-text-muted)]">
                      {labels.hub.viewOnlyNote}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
          {filteredProviders.length === 0 ? (
            <p className="text-sm text-[var(--app-text-muted)]">{labels.hub.notAvailableYet}</p>
          ) : null}
        </section>
      ) : null}

      {tab === "activity" ? (
        <section className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--app-border)] text-xs text-[var(--app-text-muted)]">
                  <th className="px-2 py-2 font-medium">{labels.hub.activityColTime}</th>
                  <th className="px-2 py-2 font-medium">{labels.hub.activityColIntegration}</th>
                  <th className="px-2 py-2 font-medium">{labels.hub.activityColEvent}</th>
                  <th className="px-2 py-2 font-medium">{labels.hub.activityColStatus}</th>
                  <th className="px-2 py-2 font-medium">{labels.hub.activityColDetails}</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={5} className="px-2 py-4 text-[var(--app-text-muted)]">
                    {labels.hub.activityUnavailable}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {tab === "security" ? (
        <section className="space-y-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950DF]">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h3 className="font-semibold text-[var(--app-text)]">{labels.hub.tabSecurity}</h3>
              <p className="mt-2 text-sm text-[var(--app-text-muted)]">{labels.hub.securityBody}</p>
              <p className="mt-2 text-xs text-[var(--app-text-muted)]">
                {hub.privacy_note || labels.hub.privacyNote}
              </p>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
