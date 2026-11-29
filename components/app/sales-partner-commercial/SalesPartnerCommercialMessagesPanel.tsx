"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type MessageRow = {
  id?: string;
  subject?: string;
  preview?: string;
  created_at?: string;
  delivery_state?: string;
};

type Props = {
  labels: SalesPartnerCommercialLabels;
  programId: string | null;
  licenseActive: boolean;
};

/**
 * Tenant-commercial messages — TCM Core API only (never CSP).
 * No send without separate YES; list/read use existing Core RPCs when programId present.
 */
export function SalesPartnerCommercialMessagesPanel({
  labels,
  programId,
  licenseActive,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<MessageRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!licenseActive || !programId) {
        setLoading(false);
        setMessages([]);
        return;
      }
      try {
        const res = await fetch(
          `/api/app/sales-partner/messages?program_id=${encodeURIComponent(programId)}&folder=inbox`,
          { credentials: "same-origin" },
        );
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          messages?: MessageRow[] | null;
          error?: string;
        } | null;
        if (cancelled) return;
        if (!res.ok || !data?.ok) {
          setError(labels.opsEmptyWaitingCore);
          setMessages([]);
          return;
        }
        setMessages(Array.isArray(data.messages) ? data.messages : []);
      } catch {
        if (!cancelled) {
          setError(labels.retry);
          setMessages([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [licenseActive, programId, labels.opsEmptyWaitingCore, labels.retry]);

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  const rows = messages ?? [];

  return (
    <div className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <p className="text-sm text-[color:var(--aipify-text-muted)]">
          <Link href={SALES_PARTNER_COMMERCIAL_SURFACE_BASE} className="underline">
            {labels.opsDashboardTitle}
          </Link>
        </p>
        <h1 className="text-2xl font-semibold">{labels.opsSurfaces.messages}</h1>
        <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.opsSurfaceBodies.messages}
        </p>
        <AipifyStatusBadge
          kind={!licenseActive || !programId ? "needs_attention" : rows.length ? "completed" : "waiting"}
          label={
            !licenseActive || !programId
              ? labels.licenseUnavailable
              : rows.length
                ? labels.statusAvailable
                : labels.opsEmptyWaitingCore
          }
        />
      </header>

      {error ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm">
          {error}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-5 space-y-2">
          <p className="text-sm font-semibold">{labels.opsEmptyTitle}</p>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.opsEmptyBody}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {rows.map((row, index) => (
            <li
              key={row.id ?? `msg-${index}`}
              className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3"
            >
              <p className="text-sm font-semibold">{row.subject || labels.opsSurfaces.messages}</p>
              {row.preview ? (
                <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">{row.preview}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey="messages" />
    </div>
  );
}
