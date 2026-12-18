"use client";

import { useEffect, useState } from "react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";

export type SellerAdminNotifySettingsLabels = {
  title: string;
  subtitle: string;
  configured: string;
  notConfigured: string;
  recipientCount: string;
  sourceLabel: string;
  sourcePlatform: string;
  sourceNone: string;
  note: string;
  ownerConfirm: string;
  retry: string;
  loading: string;
  error: string;
  sellersLink: string;
  sellersLinkHref: string;
};

type StatusPayload = {
  ok?: boolean;
  configured?: boolean;
  recipient_count?: number;
  source?: string;
  masked_recipients?: string[];
  note?: string;
  error?: string;
};

export function SellerAdminNotifySettingsPanel({
  labels,
}: {
  labels: SellerAdminNotifySettingsLabels;
}) {
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [data, setData] = useState<StatusPayload | null>(null);

  async function load() {
    setPhase("loading");
    try {
      const res = await fetch("/api/platform/communications/seller-admin-notify", {
        cache: "no-store",
      });
      const body = (await res.json().catch(() => null)) as StatusPayload | null;
      if (!res.ok || !body?.ok) {
        setData(body);
        setPhase("error");
        return;
      }
      setData(body);
      setPhase("ready");
    } catch {
      setPhase("error");
      setData({ error: labels.error });
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (phase === "loading") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <AipifyLoader centered />
        <span className="sr-only">{labels.loading}</span>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6" role="alert">
        <h2 className="text-lg font-semibold text-slate-900">{labels.title}</h2>
        <p className="mt-2 text-sm text-slate-600">{data?.error || labels.error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="mt-4 inline-flex h-10 items-center rounded-lg bg-[#7C3AED] px-4 text-sm font-medium text-white"
        >
          {labels.retry}
        </button>
      </div>
    );
  }

  const configured = data?.configured === true;
  const count = typeof data?.recipient_count === "number" ? data.recipient_count : 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{labels.title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{labels.subtitle}</p>
        </div>
        <AipifyStatusBadge
          kind={configured ? "completed" : "needs_attention"}
          label={configured ? labels.configured : labels.notConfigured}
        />
      </div>

      <dl className="mt-6 grid gap-4 sm:grid-cols-2">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {labels.recipientCount}
          </dt>
          <dd className="mt-1 text-2xl font-semibold text-slate-900">{count}</dd>
        </div>
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            {labels.sourceLabel}
          </dt>
          <dd className="mt-1 text-sm font-medium text-slate-900">
            {data?.source === "platform_communication_center"
              ? labels.sourcePlatform
              : labels.sourceNone}
          </dd>
        </div>
      </dl>

      {configured && Array.isArray(data?.masked_recipients) && data.masked_recipients.length > 0 ? (
        <ul className="mt-4 space-y-1 text-sm text-slate-700">
          {data.masked_recipients.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      ) : null}

      <p className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
        {labels.ownerConfirm}
      </p>
      <p className="mt-3 text-sm text-slate-600">{labels.note}</p>
      <a
        href={labels.sellersLinkHref}
        className="mt-4 inline-flex h-10 items-center rounded-lg border border-slate-200 px-4 text-sm font-medium text-[#7C3AED]"
      >
        {labels.sellersLink}
      </a>
    </div>
  );
}
