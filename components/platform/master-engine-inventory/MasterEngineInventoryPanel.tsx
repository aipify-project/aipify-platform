"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import {
  MASTER_ENGINE_OPS_LINKS,
  healthClassToStatusIcon,
  type MasterEngineInventoryLabels,
  type MasterEngineInventoryViewModel,
} from "@/lib/platform/master-engine-inventory";

type Props = {
  labels: MasterEngineInventoryLabels;
  locale: string;
  backHref?: string;
};

function isInventoryPayload(value: unknown): value is MasterEngineInventoryViewModel {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.contractVersion === "string" &&
    typeof v.generatedAt === "string" &&
    Array.isArray(v.engines) &&
    v.secretsExposed === false &&
    v.crossTenantDataExposed === false
  );
}

export function MasterEngineInventoryPanel({
  labels,
  locale,
  backHref = "/platform",
}: Props) {
  const [inventory, setInventory] = useState<MasterEngineInventoryViewModel | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const res = await fetch("/api/platform/master-registry/inventory", {
        method: "GET",
        cache: "no-store",
      });
      if (!res.ok) {
        setInventory(null);
        setFailed(true);
        return;
      }
      const json: unknown = await res.json();
      if (!isInventoryPayload(json)) {
        setInventory(null);
        setFailed(true);
        return;
      }
      setInventory(json);
    } catch {
      setInventory(null);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading && !inventory) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  if (failed || !inventory) {
    return (
      <div className="mx-auto max-w-[1560px] space-y-4 p-6">
        <Link
          href={backHref}
          className="text-sm font-medium text-[color:var(--aipify-companion-purple)] hover:underline"
        >
          ← {labels.back}
        </Link>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-amber-950">
          <p className="font-medium">{labels.loadErrorTitle}</p>
          <p className="mt-2 text-sm">{labels.loadErrorMessage}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="mt-4 inline-flex h-10 items-center rounded-lg bg-[color:var(--aipify-companion-purple)] px-4 text-sm font-medium text-white"
          >
            {labels.retry}
          </button>
        </div>
      </div>
    );
  }

  const generatedLabel = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(inventory.generatedAt));

  return (
    <div className="mx-auto max-w-[1560px] space-y-8 p-6">
      <div>
        <Link
          href={backHref}
          className="text-sm font-medium text-[color:var(--aipify-companion-purple)] hover:underline"
        >
          ← {labels.back}
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-[color:var(--aipify-text-primary)]">
          {labels.title}
        </h1>
        <p className="mt-2 max-w-3xl text-[color:var(--aipify-text-secondary)]">{labels.subtitle}</p>
        <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.principle}</p>
        <p className="mt-3 text-xs text-[color:var(--aipify-text-secondary)]">
          {labels.contractVersion}: {inventory.contractVersion} · {labels.generatedAt}:{" "}
          {generatedLabel}
        </p>
        <p className="mt-1 text-xs text-[color:var(--aipify-text-secondary)]">{labels.readOnlyNote}</p>
        <p className="mt-1 text-xs text-[color:var(--aipify-text-secondary)]">
          {labels.robotsInactiveNote}
        </p>
      </div>

      <section aria-labelledby="mei-ops">
        <h2
          id="mei-ops"
          className="text-sm font-semibold uppercase tracking-wide text-[color:var(--aipify-text-secondary)]"
        >
          {labels.sections.opsLinks}
        </h2>
        <ul className="mt-3 flex flex-wrap gap-3">
          {MASTER_ENGINE_OPS_LINKS.map((link) => (
            <li key={link.id}>
              <Link
                href={link.href}
                className="inline-flex h-10 items-center rounded-lg border border-[color:var(--aipify-border)] bg-white px-4 text-sm font-medium text-[color:var(--aipify-text-primary)] hover:border-[color:var(--aipify-companion-purple)]"
              >
                {labels.opsLinks[link.id]}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="mei-summary">
        <h2
          id="mei-summary"
          className="text-sm font-semibold uppercase tracking-wide text-[color:var(--aipify-text-secondary)]"
        >
          {labels.sections.summary}
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {(
            [
              ["total", inventory.summary.total],
              ["healthy", inventory.summary.healthy],
              ["unknown", inventory.summary.unknown],
              ["inactive", inventory.summary.inactive],
              ["degraded", inventory.summary.degraded],
              ["error", inventory.summary.error],
            ] as const
          ).map(([key, value]) => (
            <div
              key={key}
              className="rounded-xl border border-[color:var(--aipify-border)] bg-white p-4"
            >
              <p className="text-xs text-[color:var(--aipify-text-secondary)]">
                {labels.summary[key]}
              </p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[color:var(--aipify-text-primary)]">
                {value}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="mei-inventory">
        <h2
          id="mei-inventory"
          className="text-sm font-semibold uppercase tracking-wide text-[color:var(--aipify-text-secondary)]"
        >
          {labels.sections.inventory}
        </h2>
        {inventory.engines.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white p-6">
            <p className="font-medium text-[color:var(--aipify-text-primary)]">{labels.emptyTitle}</p>
            <p className="mt-2 text-sm text-[color:var(--aipify-text-secondary)]">{labels.emptyBody}</p>
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-[color:var(--aipify-border)] bg-white">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)] text-xs uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
                <tr>
                  <th className="px-4 py-3 font-medium">{labels.columns.engine}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.kind}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.layer}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.readiness}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.evidence}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.health}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.cost}</th>
                  <th className="px-4 py-3 font-medium">{labels.columns.dependencies}</th>
                </tr>
              </thead>
              <tbody>
                {inventory.engines.map((engine) => (
                  <tr
                    key={engine.id}
                    className="border-b border-[color:var(--aipify-border)] last:border-0"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-[color:var(--aipify-text-primary)]">
                        {engine.title}
                      </p>
                      <p className="mt-0.5 text-xs text-[color:var(--aipify-text-secondary)]">
                        {engine.id}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-[color:var(--aipify-text-secondary)]">
                      {labels.kind[engine.kind]}
                    </td>
                    <td className="px-4 py-3 text-[color:var(--aipify-text-secondary)]">
                      {engine.ownerLayer}
                    </td>
                    <td className="px-4 py-3 text-[color:var(--aipify-text-secondary)]">
                      {labels.readiness[engine.catalogReadiness]}
                    </td>
                    <td className="px-4 py-3 text-[color:var(--aipify-text-secondary)]">
                      {labels.evidence[engine.runtimeEvidence]}
                    </td>
                    <td className="px-4 py-3">
                      <AipifyStatusBadge
                        status={healthClassToStatusIcon(engine.healthClass)}
                        label={labels.health[engine.healthClass]}
                      />
                    </td>
                    <td className="px-4 py-3 text-[color:var(--aipify-text-secondary)]">
                      {labels.cost[engine.costClass]}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-[color:var(--aipify-text-secondary)]">
                      {engine.dependencyCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
