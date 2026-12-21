"use client";

import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { parseKnowledgeCenter, type KnowledgeGap } from "@/lib/aipify/knowledge";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";

type KnowledgeGapsPanelProps = {
  labels: {
    title: string;
    subtitle: string;
    loading: string;
    back: string;
    empty: string;
    createFromGap: string;
    dismiss: string;
    frequency: string;
    loadError: string;
    retry: string;
    askKompis: string;
  };
};

export function KnowledgeGapsPanel({ labels }: KnowledgeGapsPanelProps) {
  const [gaps, setGaps] = useState<KnowledgeGap[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const res = await fetch("/api/aipify/knowledge");
    if (res.ok) {
      const center = parseKnowledgeCenter(await res.json());
      setGaps(center.open_gaps);
    } else {
      setLoadError(labels.loadError);
      setGaps([]);
    }
    setLoading(false);
  }, [labels.loadError]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function runAction(id: string, request: () => Promise<Response>) {
    setActingId(id);
    setActionError(null);
    const res = await request();
    if (!res.ok) {
      setActionError(labels.loadError);
      setActingId(null);
      return;
    }
    await refresh();
    setActingId(null);
  }

  if (loading) return <AipifyLoadingState message={labels.loading} centered />;

  if (loadError) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-6">
        <Link href="/app/knowledge-center" className="text-sm text-indigo-600 hover:underline">{labels.back}</Link>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-2xl font-semibold">{labels.title}</h1>
          <HomeKompisHelpButton
            label={labels.askKompis}
            query={`${labels.askKompis}: ${labels.title}`}
          />
        </div>
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{loadError}</p>
        <button
          type="button"
          onClick={() => void refresh()}
          className="rounded-lg bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white hover:bg-[#6D28D9]"
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <Link href="/app/knowledge-center" className="text-sm text-indigo-600 hover:underline">{labels.back}</Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{labels.title}</h1>
          <p className="text-sm text-gray-600">{labels.subtitle}</p>
        </div>
        <HomeKompisHelpButton
          label={labels.askKompis}
          query={`${labels.askKompis}: ${labels.title}`}
        />
      </div>
      {actionError ? (
        <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{actionError}</p>
      ) : null}
      {gaps.length === 0 ? (
        <p className="text-sm text-gray-500">{labels.empty}</p>
      ) : (
        <div className="space-y-3">
          {gaps.map((gap) => (
            <div key={gap.id} className="rounded-xl border bg-white p-4 shadow-sm">
              <p className="font-medium">{gap.question}</p>
              <p className="mt-1 text-xs text-gray-500">{labels.frequency}: {gap.frequency_count}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={actingId === gap.id}
                  onClick={() => void runAction(gap.id, () => fetch(`/api/aipify/knowledge/gaps/${gap.id}/create-article`, { method: "POST" }))}
                  className="rounded-lg bg-[#7C3AED] px-3 py-1 text-sm text-white disabled:opacity-50"
                >
                  {labels.createFromGap}
                </button>
                <button
                  type="button"
                  disabled={actingId === gap.id}
                  onClick={() => void runAction(gap.id, () => fetch(`/api/aipify/knowledge/gaps/${gap.id}/dismiss`, { method: "POST" }))}
                  className="rounded-lg border px-3 py-1 text-sm disabled:opacity-50"
                >
                  {labels.dismiss}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
