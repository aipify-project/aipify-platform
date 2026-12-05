"use client";

/**
 * Reusable authorized video list for APP / Growth Partner / internal shells.
 * Agent 2 owns APP mount; Agent 4 owns seller panels. Agent 5 owns the contract.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import type { KompisKnowledgeVideoRecommendation } from "@/lib/platform-kompis-knowledge-video";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";

/** Stable defaults — inline `= []` recreates identity every render and retriggers load. */
const EMPTY_REFS: readonly string[] = [];
const VIDEO_LIST_TIMEOUT_MS = 15_000;

type KompisKnowledgeVideoReadListProps = {
  workspace: Exclude<PlatformKompisWorkspace, "merchant_sales_partner" | "public">;
  locale: string;
  productRefs?: readonly string[];
  panelRefs?: readonly string[];
  labels: {
    title: string;
    empty: string;
    open: string;
    duration: string;
    durationUnavailable: string;
    unavailable: string;
    retry: string;
  };
};

function formatDuration(seconds: number | null, unavailable: string): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return unavailable;
  const mins = Math.floor(seconds / 60);
  const rem = Math.floor(seconds % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function KompisKnowledgeVideoReadList({
  workspace,
  locale,
  productRefs = EMPTY_REFS,
  panelRefs = EMPTY_REFS,
  labels,
}: KompisKnowledgeVideoReadListProps) {
  const [items, setItems] = useState<KompisKnowledgeVideoRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const MediaIcon = AIPIFY_ICONS["comm.media"].component;
  const productKey = productRefs.join(",");
  const panelKey = panelRefs.join(",");

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const timeoutId = window.setTimeout(() => controller.abort(), VIDEO_LIST_TIMEOUT_MS);

    setLoading(true);
    try {
      const params = new URLSearchParams({
        workspace,
        locale,
      });
      if (productKey) params.set("product_refs", productKey);
      if (panelKey) params.set("panel_refs", panelKey);
      const res = await fetch(`/api/platform-kompis-knowledge-video/authorized?${params}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        reason?: string;
        recommendations?: KompisKnowledgeVideoRecommendation[];
      };
      if (json.reason === "knowledge_video_sql_pending") {
        setUnavailable(true);
        setItems([]);
        return;
      }
      setUnavailable(false);
      setItems(Array.isArray(json.recommendations) ? json.recommendations : []);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setUnavailable(true);
        setItems([]);
        return;
      }
      setUnavailable(true);
      setItems([]);
    } finally {
      window.clearTimeout(timeoutId);
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  }, [locale, panelKey, productKey, workspace]);

  useEffect(() => {
    void load();
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  const openItem = useCallback(
    async (item: KompisKnowledgeVideoRecommendation) => {
      if (item.canonicalOpen.kind === "youtube" && item.canonicalOpen.youtubeVideoId) {
        window.open(
          `https://www.youtube.com/watch?v=${item.canonicalOpen.youtubeVideoId}`,
          "_blank",
          "noopener,noreferrer",
        );
        return;
      }
      setBusyId(item.videoId);
      try {
        const res = await fetch("/api/platform-kompis-knowledge-video/signed-playback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            video_id: item.videoId,
            workspace,
            locale,
          }),
        });
        const json = (await res.json()) as { signedUrl?: string | null };
        if (res.ok && json.signedUrl) {
          window.open(json.signedUrl, "_blank", "noopener,noreferrer");
        }
      } finally {
        setBusyId(null);
      }
    },
    [locale, workspace],
  );

  if (loading) {
    return (
      <div className="flex min-h-[12vh] items-center justify-center">
        <AipifyLoader centered />
        <span className="sr-only">{labels.title}</span>
      </div>
    );
  }

  if (unavailable) {
    return (
      <div className={PlatformLayoutClasses.card}>
        <p className="text-sm text-slate-600">{labels.unavailable}</p>
        <button
          type="button"
          className="mt-3 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium"
          onClick={() => void load()}
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className={PlatformLayoutClasses.card}>
        <p className="text-sm text-slate-600">{labels.empty}</p>
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-label={labels.title}>
      <h3 className="text-sm font-semibold text-slate-900">{labels.title}</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li key={item.videoId} className={`${PlatformLayoutClasses.card} !p-3`}>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-20 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
                {item.thumbnailUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.thumbnailUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="inline-flex size-8 items-center justify-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                    <MediaIcon className="size-4" aria-hidden />
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500">
                  {labels.duration}:{" "}
                  {formatDuration(item.durationSeconds, labels.durationUnavailable)}
                </p>
              </div>
              <button
                type="button"
                disabled={busyId === item.videoId}
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                onClick={() => void openItem(item)}
              >
                {labels.open}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
