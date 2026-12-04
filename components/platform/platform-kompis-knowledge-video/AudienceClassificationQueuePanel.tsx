"use client";

import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { PlatformKompisAudiencePicker } from "@/components/platform/platform-kompis/PlatformKompisAudiencePicker";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { KompisKnowledgeVideoAdminLabels } from "@/lib/platform-kompis-knowledge-video";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "@/lib/platform-kompis/persistence";

type QueueItem = {
  id: string;
  title: string;
  summary?: string;
  workflow_status?: string;
};

type AudienceClassificationQueuePanelProps = {
  labels: KompisKnowledgeVideoAdminLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
};

export function AudienceClassificationQueuePanel({
  labels,
  audienceLabels,
  audiencesGroupLabel,
}: AudienceClassificationQueuePanelProps) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [draftAudiences, setDraftAudiences] = useState<Record<string, PlatformKompisAudience[]>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/platform-knowledge-evolution/classification-queue", {
        cache: "no-store",
      });
      if (!res.ok) {
        setItems([]);
        setError(labels.classificationEmpty);
        return;
      }
      const json = (await res.json()) as { items?: unknown[] };
      const parsed = Array.isArray(json.items)
        ? json.items
            .map((row) => {
              if (!row || typeof row !== "object") return null;
              const r = row as Record<string, unknown>;
              if (typeof r.id !== "string" || typeof r.title !== "string") return null;
              return {
                id: r.id,
                title: r.title,
                summary: typeof r.summary === "string" ? r.summary : undefined,
                workflow_status:
                  typeof r.workflow_status === "string" ? r.workflow_status : undefined,
              } satisfies QueueItem;
            })
            .filter((row): row is QueueItem => row !== null)
        : [];
      setItems(parsed);
    } catch {
      setItems([]);
      setError(labels.classificationEmpty);
    } finally {
      setLoading(false);
    }
  }, [labels.classificationEmpty]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveClassification = useCallback(
    async (articleId: string) => {
      const audiences = draftAudiences[articleId] ?? [];
      if (audiences.length === 0) return;
      setBusyId(articleId);
      try {
        await fetch("/api/platform-knowledge-evolution/actions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "update_article_audiences",
            article_id: articleId,
            audiences,
            visibility_purposes: ["kompis_retrieval"],
          }),
        });
        await load();
      } finally {
        setBusyId(null);
      }
    },
    [draftAudiences, load],
  );

  if (loading) {
    return (
      <div className="flex min-h-[30vh] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.classificationTitle}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h2 className="text-xl font-semibold text-slate-900">{labels.classificationTitle}</h2>
        <p className="max-w-3xl text-sm text-slate-600">{labels.classificationSubtitle}</p>
        <p className="text-xs text-slate-500">{labels.noAutoPublishNote}</p>
      </header>

      {!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {labels.sqlPendingBody}
        </p>
      ) : null}

      {error ? <p className="text-sm text-red-700">{error}</p> : null}

      {items.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center shadow-sm">
          <p className="text-sm text-slate-600">{labels.classificationEmpty}</p>
          <button
            type="button"
            className="mt-4 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
            onClick={() => void load()}
          >
            {labels.retry}
          </button>
        </section>
      ) : (
        <ul className="space-y-4">
          {items.map((item) => (
            <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
                  {item.summary ? (
                    <p className="mt-1 text-xs text-slate-600">{item.summary}</p>
                  ) : null}
                  {item.workflow_status ? (
                    <p className="mt-1 text-xs text-slate-500">{item.workflow_status}</p>
                  ) : null}
                </div>
              </div>
              <div className="mt-3">
                <PlatformKompisAudiencePicker
                  labels={audienceLabels}
                  selected={draftAudiences[item.id] ?? []}
                  onChange={(next) =>
                    setDraftAudiences((prev) => ({ ...prev, [item.id]: next }))
                  }
                  groupLabel={audiencesGroupLabel}
                  disabled={!PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED}
                />
              </div>
              <button
                type="button"
                disabled={
                  busyId === item.id ||
                  !PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED ||
                  (draftAudiences[item.id] ?? []).length === 0
                }
                className="mt-3 rounded-lg bg-violet-700 px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
                onClick={() => void saveClassification(item.id)}
              >
                {busyId === item.id ? labels.retry : labels.classifySave}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
