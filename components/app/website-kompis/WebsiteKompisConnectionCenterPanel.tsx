"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  BadgeCheck,
  CircleCheck,
  CreditCard,
  Eye,
  Globe,
  Package,
  Plug,
  type LucideIcon,
} from "lucide-react";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import {
  connectionShowsActiveLicenseWithoutPublicView,
  websiteKompisLicenseStatusKey,
} from "@/lib/website-kompis-connection/customer-copy";
import type { WebsiteKompisConnectionLabels } from "@/lib/website-kompis-connection/labels";
import {
  connectionDomainsForSelection,
  type ConnectionSiteWorkspace,
} from "@/lib/website-kompis-connection/site-workspace";
import type { ConnectionStatusSummary } from "@/lib/website-kompis-connection/status-model";

export type ConnectionCenterSection =
  | "overview"
  | "domains"
  | "install"
  | "visibility"
  | "license"
  | "diagnostics";

type WebsiteKompisConnectionCenterPanelProps = {
  labels: WebsiteKompisConnectionLabels;
  summary: ConnectionStatusSummary;
  workspace: ConnectionSiteWorkspace;
  pageTitle: string;
  domainPanel: ReactNode;
};

const CHECKPOINT_ICONS: Record<string, LucideIcon> = {
  product: Package,
  subscription: CreditCard,
  license: BadgeCheck,
  domain: Globe,
  installation: Plug,
  public_runtime: Eye,
};

function checkpointChip(state: string): string {
  if (state === "ok") return "bg-[#E9F8F0] text-[#146C43]";
  if (state === "pending" || state === "action_required") return "bg-[#FFF4E5] text-[#945A15]";
  if (state === "error" || state === "suspended") return "bg-[#F3EDFF] text-[#5538D3]";
  return "bg-[#F4F6FB] text-[#5F6788]";
}

function SectionButton({
  active,
  onClick,
  title,
}: {
  active: boolean;
  onClick: () => void;
  title: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`min-h-11 shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE] ${
        active
          ? "border-[#7055EE] bg-[#7055EE] text-white"
          : "border-[#E3E6F1] bg-white text-[#20243A] hover:border-[#C9C4EE]"
      }`}
      role="tab"
      aria-selected={active}
      aria-current={active ? "true" : undefined}
    >
      {title}
    </button>
  );
}

function snippetBlockMessage(
  workspace: ConnectionSiteWorkspace,
  labels: WebsiteKompisConnectionLabels,
): string | null {
  if (workspace.snippetBlock === "unverified") return labels.snippetUnverified;
  if (workspace.snippetBlock === "duplicate_domain") return labels.snippetDuplicateDomain;
  if (workspace.snippetBlock === "invalid_domain") return labels.snippetInvalidDomain;
  if (workspace.snippetBlock === "choose_site") return labels.snippetChooseSite;
  if (workspace.snippetBlock === "rejected") return labels.siteRejected;
  if (workspace.snippetBlock === "no_sites") return labels.emptySitesBody;
  if (!workspace.snippet) return labels.snippetUnavailable;
  return null;
}

function CapacityMeter({
  labels,
  summary,
}: {
  labels: WebsiteKompisConnectionLabels;
  summary: ConnectionStatusSummary;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#E3E6F1] bg-[#F8F9FD] p-4">
          <p className="text-xs uppercase tracking-wide text-[#657089]">{labels.capacityTotal}</p>
          <p className="mt-1 text-2xl font-semibold text-[#20243A]">
            {summary.capacity.kind === "known" ? summary.capacity.total : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-[#E3E6F1] bg-[#F8F9FD] p-4">
          <p className="text-xs uppercase tracking-wide text-[#657089]">{labels.capacityUsed}</p>
          <p className="mt-1 text-2xl font-semibold text-[#20243A]">{summary.capacity.used}</p>
        </div>
        <div className="rounded-2xl border border-[#E3E6F1] bg-[#F8F9FD] p-4">
          <p className="text-xs uppercase tracking-wide text-[#657089]">{labels.capacityAvailable}</p>
          <p className="mt-1 text-2xl font-semibold text-[#20243A]">
            {summary.capacity.kind === "known" ? summary.capacity.available : "—"}
          </p>
        </div>
      </div>
      {summary.capacity.kind === "known" ? (
        <p className="text-sm text-[#657089]">
          {labels.capacityBreakdown
            .replace("{included}", String(summary.capacity.included ?? 0))
            .replace("{additional}", String(summary.capacity.purchasedAdditional ?? 0))}
        </p>
      ) : (
        <p className="rounded-2xl border border-[#E3E6F1] bg-[#F8F9FD] px-4 py-3 text-sm text-[#657089]" role="status">
          {labels.capacityUnknown}
        </p>
      )}
      {summary.capacity.status === "over_capacity" ? (
        <p className="rounded-2xl border border-[#EEC58C] bg-[#FFF4E5] px-4 py-3 text-sm text-[#945A15]" role="status">
          {labels.capacityOver}
        </p>
      ) : null}
      {summary.capacity.status === "at_capacity" ? (
        <p className="rounded-2xl border border-[#E3E6F1] bg-[#F8F9FD] px-4 py-3 text-sm text-[#657089]" role="status">
          {labels.capacityAtLimit}
        </p>
      ) : null}
    </div>
  );
}

export function WebsiteKompisConnectionCenterPanel({
  labels,
  summary,
  workspace,
  pageTitle,
  domainPanel,
}: WebsiteKompisConnectionCenterPanelProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [scriptCopied, setScriptCopied] = useState(false);
  const raw = searchParams.get("section");
  const section: ConnectionCenterSection =
    raw === "domains" ||
    raw === "install" ||
    raw === "visibility" ||
    raw === "license" ||
    raw === "diagnostics" ||
    raw === "help" || // legacy bookmark → diagnostics
    raw === "overview"
      ? raw === "help"
        ? "diagnostics"
        : (raw as ConnectionCenterSection)
      : "overview";

  function replaceQuery(mutate: (params: URLSearchParams) => void) {
    const params = new URLSearchParams(searchParams.toString());
    mutate(params);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function setSection(next: ConnectionCenterSection) {
    replaceQuery((params) => {
      if (next === "overview") params.delete("section");
      else params.set("section", next);
    });
  }

  function selectSite(installId: string) {
    replaceQuery((params) => {
      params.set("site", installId);
      params.set("section", "install");
    });
  }

  async function copyScript() {
    if (!workspace.snippet) return;
    try {
      await navigator.clipboard.writeText(workspace.snippet);
      setScriptCopied(true);
      window.setTimeout(() => setScriptCopied(false), 2000);
    } catch {
      setScriptCopied(false);
    }
  }

  const visibleDomains = connectionDomainsForSelection(summary.domains, workspace);
  const scriptMessage = snippetBlockMessage(workspace, labels);
  const publicViewUnavailable = connectionShowsActiveLicenseWithoutPublicView(summary);
  const diagnosisText =
    summary.diagnosis === "all_clear" && publicViewUnavailable
      ? labels.activeLicenseRuntimeUnavailable
      : labels.diagnosis[summary.diagnosis];
  const diagnosisAction = labels.diagnosisActions[summary.diagnosis];

  return (
    <div className="space-y-6">
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label={pageTitle}>
        <SectionButton active={section === "overview"} onClick={() => setSection("overview")} title={labels.tabOverview} />
        <SectionButton active={section === "domains"} onClick={() => setSection("domains")} title={labels.tabDomains} />
        <SectionButton active={section === "install"} onClick={() => setSection("install")} title={labels.tabInstall} />
        <SectionButton active={section === "visibility"} onClick={() => setSection("visibility")} title={labels.tabVisibility} />
        <SectionButton active={section === "license"} onClick={() => setSection("license")} title={labels.tabLicense} />
        <SectionButton active={section === "diagnostics"} onClick={() => setSection("diagnostics")} title={labels.tabDiagnostics} />
      </div>

      {section === "overview" ? (
        <section className="space-y-6" aria-labelledby="wk-conn-overview">
          <div>
            <h2 id="wk-conn-overview" className="text-lg font-semibold text-[#20243A]">
              {labels.tabOverview}
            </h2>
            <p className="mt-1 text-sm text-[#657089]">{labels.aggregateExplain[summary.aggregate]}</p>
          </div>
          <CapacityMeter labels={labels} summary={summary} />
          <div>
            <h3 className="text-base font-semibold text-[#20243A]">{labels.sitesTitle}</h3>
            <p className="mt-1 text-sm text-[#657089]">{labels.sitesHint}</p>
            {workspace.state === "no_sites" ? (
              <div className="mt-4 rounded-2xl bg-[#F8F9FD] p-4">
                <p className="font-medium text-[#20243A]">{labels.emptySitesTitle}</p>
                <p className="mt-1 text-sm leading-relaxed text-[#657089]">{labels.emptySitesBody}</p>
                {summary.canManage ? (
                  <button
                    type="button"
                    onClick={() => setSection("domains")}
                    className="mt-3 inline-flex min-h-11 items-center rounded-full bg-[#7055EE] px-4 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE]"
                  >
                    {labels.addWebsite}
                  </button>
                ) : (
                  <p className="mt-3 text-sm text-[#657089]">{labels.managePermissionRequired}</p>
                )}
              </div>
            ) : null}
            {visibleDomains.length > 0 ? (
              <ul className="mt-4 grid gap-4 md:grid-cols-2">
                {visibleDomains.map((domain) => (
                  <li key={domain.domainId} className="rounded-[18px] border border-[#E3E6F1] bg-white p-5 shadow-[0_8px_22px_rgba(38,37,104,0.05)]">
                    <p className="break-all font-semibold text-[#20243A]">{domain.domain}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${domain.bindingVerified ? "bg-[#E9F8F0] text-[#146C43] ring-[#B7E4CF]" : "bg-[#FFF4E5] text-[#945A15] ring-[#EEC58C]"}`}>
                        {domain.bindingVerified ? <CircleCheck className="size-3.5" aria-hidden /> : <AlertCircle className="size-3.5" aria-hidden />}
                        {domain.bindingVerified ? labels.domainVerified : labels.domainPending}
                      </span>
                      <span className={`inline-flex min-h-8 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${domain.hasInstallId ? "bg-[#E9F8F0] text-[#146C43] ring-[#B7E4CF]" : "bg-[#F4F6FB] text-[#5F6788] ring-[#E6E9F5]"}`}>
                        {domain.hasInstallId ? <Plug className="size-3.5" aria-hidden /> : <Globe className="size-3.5" aria-hidden />}
                        {domain.hasInstallId ? labels.domainInstallDetected : labels.domainInstallMissing}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setSection("domains")}
              className="inline-flex min-h-11 items-center rounded-full border border-[#E3E6F1] bg-white px-4 text-sm font-semibold text-[#20243A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE]"
            >
              {labels.manageDomains}
            </button>
            <button
              type="button"
              onClick={() => setSection("install")}
              className="inline-flex min-h-11 items-center rounded-full border border-[#E3E6F1] bg-white px-4 text-sm font-semibold text-[#20243A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE]"
            >
              {labels.tabInstall}
            </button>
          </div>
        </section>
      ) : null}

      {section === "domains" ? (
        <section className="space-y-3" aria-labelledby="wk-conn-domains">
          <div>
            <h2 id="wk-conn-domains" className="text-lg font-semibold text-[#20243A]">
              {labels.domainsTitle}
            </h2>
            <p className="mt-1 text-sm text-[#657089]">{labels.domainsHint}</p>
          </div>
          {summary.canManage ? (
            domainPanel
          ) : (
            <p className="text-sm text-[#657089]">{labels.managePermissionRequired}</p>
          )}
        </section>
      ) : null}

      {section === "install" ? (
        <section className="space-y-4 rounded-[18px] border border-[#E3E6F1] bg-white p-5 shadow-[0_8px_22px_rgba(38,37,104,0.05)] sm:p-6" aria-labelledby="wk-conn-install">
          <div>
            <h2 id="wk-conn-install" className="text-lg font-semibold text-[#20243A]">
              {labels.installTitle}
            </h2>
            <p className="mt-1 text-sm text-[#657089]">{labels.installBody}</p>
            <p className="mt-1 text-sm text-[#657089]">{labels.installNeverSecrets}</p>
          </div>
          {workspace.state === "choose_site" ? (
            <div className="rounded-2xl border border-[#EEC58C] bg-[#FFF4E5] p-4">
              <p className="font-medium text-[#945A15]">{labels.chooseSiteTitle}</p>
              <p className="mt-1 text-sm leading-relaxed text-[#945A15]">{labels.chooseSiteBody}</p>
            </div>
          ) : null}
          {workspace.state === "rejected" ? (
            <p className="rounded-2xl border border-[#D3C7FF] bg-[#F3EDFF] px-4 py-3 text-sm leading-relaxed text-[#5538D3]" role="alert">
              {labels.siteRejected}
            </p>
          ) : null}
          {workspace.sites.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {workspace.sites.map((site) => {
                const selected = workspace.selected?.installId === site.installId;
                return (
                  <button
                    key={site.installId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => selectSite(site.installId)}
                    className={`rounded-2xl border p-4 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE] ${
                      selected ? "border-[#7055EE] bg-[#F5F1FF]" : "border-[#E3E6F1] bg-white"
                    }`}
                  >
                    <p className="break-all font-semibold text-[#20243A]">{site.domain}</p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#657089]">
                      {site.verified ? <CircleCheck className="size-4" aria-hidden /> : <AlertCircle className="size-4" aria-hidden />}
                      {site.verified ? labels.domainVerified : labels.domainPending}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#657089]">{labels.emptySitesBody}</p>
          )}
          {workspace.selected ? (
            <div className="space-y-3">
              <p className="text-sm font-medium text-[#20243A]">
                {labels.selectedSite}: <span className="break-all">{workspace.selected.domain}</span>
              </p>
              {workspace.selected.verified ? null : (
                <p className="text-sm text-[#657089]">{labels.verificationPendingExplain}</p>
              )}
              <p className="break-all text-xs text-[#657089]">
                {labels.publicInstallId}: {workspace.selected.installId}
              </p>
              <Link
                href={`${FOUNDATION_NAV_BINDINGS.kompisWebFaq}?site=${encodeURIComponent(workspace.selected.installId)}`}
                className="inline-flex min-h-11 items-center text-sm font-semibold text-[#7055EE] underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE]"
              >
                {labels.openKnowledge}
              </Link>
              {workspace.snippet ? (
                <div className="space-y-2">
                  <p className="text-sm text-[#657089]">{labels.installSnippetHint}</p>
                  <pre className="max-h-48 overflow-x-auto rounded-2xl bg-[#20243A] p-4 text-xs leading-relaxed text-white">
                    <code>{workspace.snippet}</code>
                  </pre>
                  <button
                    type="button"
                    onClick={() => void copyScript()}
                    className="inline-flex min-h-11 items-center rounded-full bg-[#7055EE] px-4 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE]"
                  >
                    {scriptCopied ? labels.scriptCopied : labels.copyScript}
                  </button>
                </div>
              ) : scriptMessage ? (
                <p className="text-sm leading-relaxed text-[#657089]">{scriptMessage}</p>
              ) : null}
            </div>
          ) : scriptMessage && workspace.state !== "no_sites" ? (
            <p className="text-sm leading-relaxed text-[#657089]">{scriptMessage}</p>
          ) : null}
        </section>
      ) : null}

      {section === "visibility" ? (
        <section className="space-y-3 rounded-[18px] border border-[#E3E6F1] bg-white p-5 shadow-[0_8px_22px_rgba(38,37,104,0.05)] sm:p-6" aria-labelledby="wk-conn-vis">
          <h2 id="wk-conn-vis" className="text-lg font-semibold text-[#20243A]">
            {labels.pageVisibilityTitle}
          </h2>
          <p className="text-sm text-[#657089]">{labels.pageVisibilityBody}</p>
          <p className="inline-flex items-center gap-1.5 text-sm text-[#657089]">
            <Eye className="size-4" aria-hidden />
            {labels.runtimeNotObserved}
          </p>
          <p className="text-sm text-[#657089]">{labels.pageVisibilityProtected}</p>
          <p className="text-sm text-[#20243A]">{labels.pageVisibilityNoRules}</p>
        </section>
      ) : null}

      {section === "license" ? (
        <section className="space-y-4 rounded-[18px] border border-[#E3E6F1] bg-white p-5 shadow-[0_8px_22px_rgba(38,37,104,0.05)] sm:p-6" aria-labelledby="wk-conn-lic">
          <h2 id="wk-conn-lic" className="text-lg font-semibold text-[#20243A]">
            {labels.licenseTitle}
          </h2>
          <CapacityMeter labels={labels} summary={summary} />
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#657089]">{labels.licenseProduct}</dt>
              <dd className="mt-1 text-sm font-medium text-[#20243A]">
                {summary.productEnabled === true
                  ? labels.licenseProductOn
                  : summary.productEnabled === false
                    ? labels.licenseProductOff
                    : labels.licenseProductUnknown}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#657089]">{labels.licensePlan}</dt>
              <dd className="mt-1 text-sm font-medium text-[#20243A]">{summary.planName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-[#657089]">{labels.licenseStatus}</dt>
              <dd className="mt-1 text-sm font-medium text-[#20243A]">
                {labels.licenseStatusValue[websiteKompisLicenseStatusKey(summary.licenseStatus)]}
              </dd>
            </div>
          </dl>
          <p className="text-sm text-[#657089]">{labels.designStudioHidden}</p>
          <Link
            href={FOUNDATION_NAV_BINDINGS.accountSubscription}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[#7055EE] underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7055EE]"
          >
            {labels.openSubscription}
          </Link>
        </section>
      ) : null}

      {section === "diagnostics" ? (
        <section className="space-y-6" aria-labelledby="wk-conn-diag">
          <div>
            <h2 id="wk-conn-diag" className="text-lg font-semibold text-[#20243A]">
              {labels.checkpointsTitle}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {summary.checkpoints.map((checkpoint) => {
                const Icon = CHECKPOINT_ICONS[checkpoint.id] ?? CircleCheck;
                return (
                  <li key={checkpoint.id} className="rounded-[18px] border border-[#E3E6F1] bg-white p-5 shadow-[0_8px_22px_rgba(38,37,104,0.05)]">
                    <span className={`inline-flex size-11 items-center justify-center rounded-2xl ${checkpointChip(checkpoint.state)}`} aria-hidden>
                      <Icon className="size-5" strokeWidth={2} />
                    </span>
                    <p className="mt-4 text-sm font-medium text-[#20243A]">{labels.checkpoints[checkpoint.id]}</p>
                    <p className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm font-semibold ${checkpointChip(checkpoint.state)}`}>
                      {checkpoint.state === "ok" ? <CircleCheck aria-hidden className="size-4 shrink-0" strokeWidth={2} /> : null}
                      {checkpoint.id === "public_runtime" && checkpoint.state === "unavailable" ? (
                        <>
                          <AlertCircle aria-hidden className="size-4 shrink-0" strokeWidth={2} />
                          {labels.runtimeNotObserved}
                        </>
                      ) : (
                        labels.checkpointState[checkpoint.state]
                      )}
                    </p>
                    {checkpoint.id === "public_runtime" && checkpoint.state === "unavailable" ? (
                      <p className="mt-3 text-sm leading-relaxed text-[#657089]">{labels.runtimeUnavailable}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="rounded-[18px] border border-[#E3E6F1] bg-white p-5 shadow-[0_8px_22px_rgba(38,37,104,0.05)] sm:p-6">
            <h3 className="text-lg font-semibold text-[#20243A]">{labels.diagnosisTitle}</h3>
            <div className="mt-4 grid gap-4 lg:grid-cols-3">
              <div className="rounded-2xl bg-[#F8F9FD] p-4">
                <p className="text-sm font-semibold text-[#20243A]">{labels.diagnosisWhat}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#657089]">{diagnosisText}</p>
              </div>
              <div className="rounded-2xl bg-[#F8F9FD] p-4">
                <p className="text-sm font-semibold text-[#20243A]">{labels.diagnosisCustomer}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#657089]">{diagnosisAction}</p>
              </div>
              <div className="rounded-2xl bg-[#F8F9FD] p-4">
                <p className="text-sm font-semibold text-[#20243A]">{labels.diagnosisAipify}</p>
                <p className="mt-2 text-sm leading-relaxed text-[#657089]">
                  {summary.diagnosis === "unknown_conflict" || summary.diagnosis === "product_not_enabled"
                    ? diagnosisAction
                    : labels.runtimeUnavailable}
                </p>
              </div>
            </div>
            <p className="mt-4 text-xs text-[#657089]">
              {labels.supportReference}: {summary.supportReference}
            </p>
          </div>
        </section>
      ) : null}
    </div>
  );
}
