"use client";

/**
 * Reusable authorized video list for APP / Growth Partner / internal shells.
 * Agent 2 owns APP mount; Agent 4 owns seller panels. Agent 5 owns the contract.
 */

import { useCallback, useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { KompisKnowledgeVideoRecommendation } from "@/lib/platform-kompis-knowledge-video";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";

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
    unavailable: string;
    retry: string;
  };
};

export function KompisKnowledgeVideoReadList({
  workspace,
  locale,
  productRefs = [],
  panelRefs = [],
  labels,
}: KompisKnowledgeVideoReadListProps) {
  const [items, setItems] = useState<KompisKnowledgeVideoRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const MediaIcon = AIPIFY_ICONS["comm.media"].component;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        workspace,
        locale,
      });
      if (productRefs.length) params.set("product_refs", productRefs.join(","));
      if (panelRefs.length) params.set("panel_refs", panelRefs.join(","));
      const res = await fetch(`/api/platform-kompis-knowledge-video/authorized?${params}`, {
        cache: "no-store",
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
    } catch {
      setUnavailable(true);
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [locale, panelRefs, productRefs, workspace]);

  useEffect(() => {
    void load();
  }, [load]);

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
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-5 text-sm text-slate-600">
        <p>{labels.unavailable}</p>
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
      <div className="rounded-2xl border border-slate-200 bg-white px-4 py-5 text-sm text-slate-600">
        {labels.empty}
      </div>
    );
  }

  return (
    <section className="space-y-3" aria-label={labels.title}>
      <h3 className="text-sm font-semibold text-slate-900">{labels.title}</h3>
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.videoId}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3"
          >
            <div className="flex h-12 w-20 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
              {item.thumbnailUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.thumbnailUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <MediaIcon className="size-5 text-slate-400" aria-hidden />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-900">{item.title}</p>
              <p className="text-xs text-slate-500">
                {item.durationSeconds != null
                  ? `${labels.duration}: ${Math.floor(item.durationSeconds / 60)}:${String(
                      Math.floor(item.durationSeconds % 60),
                    ).padStart(2, "0")}`
                  : "—"}
              </p>
            </div>
            {item.canonicalOpen.kind === "youtube" && item.canonicalOpen.youtubeVideoId ? (
              <a
                className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white"
                href={`https://www.youtube.com/watch?v=${item.canonicalOpen.youtubeVideoId}`}
                target="_blank"
                rel="noreferrer"
              >
                {labels.open}
              </a>
            ) : (
              <span className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500">
                {labels.open}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
