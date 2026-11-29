"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  parseSupportNeedsAttentionCount,
  SUPPORT_NEEDS_ATTENTION_COUNTS_API_PATH,
  supportNeedsAttentionBadgeText,
} from "@/lib/platform-portal/support-center/needs-attention-badge";

type PlatformSupportNavBadgeLabels = { needsAttention: string };

const LabelsContext = createContext<PlatformSupportNavBadgeLabels | null>(null);

const POLL_INTERVAL_MS = 60_000;

export function PlatformSupportNavBadgeProvider({
  labels,
  children,
}: {
  labels: PlatformSupportNavBadgeLabels;
  children: ReactNode;
}) {
  return <LabelsContext.Provider value={labels}>{children}</LabelsContext.Provider>;
}

/**
 * Sidebar badge for /platform/support. Icon + text (count); renders nothing when the
 * count is unknown (request failed / Core not ready) or zero — never invents a number.
 */
export default function PlatformSupportNavBadge() {
  const labels = useContext(LabelsContext);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!labels) return;
    let cancelled = false;
    const controller = new AbortController();

    async function poll() {
      try {
        const res = await fetch(SUPPORT_NEEDS_ATTENTION_COUNTS_API_PATH, {
          cache: "no-store",
          signal: controller.signal,
        });
        const body = await res.json().catch(() => null);
        if (!cancelled) setCount(parseSupportNeedsAttentionCount(res.ok, body));
      } catch {
        if (!cancelled) setCount(null);
      }
    }

    void poll();
    const timer = window.setInterval(() => void poll(), POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
    };
  }, [labels]);

  const text = supportNeedsAttentionBadgeText(count);
  if (!labels || !text) return null;

  return (
    <span
      className="ml-2 inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-200"
      title={labels.needsAttention}
    >
      <svg
        className="h-3 w-3"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path strokeLinecap="round" d="M12 8v5M12 16.5v.01" />
      </svg>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">
        {labels.needsAttention}: {text}
      </span>
    </span>
  );
}
