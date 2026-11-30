"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { SALES_PARTNER_COMMERCIAL_SURFACE_BASE } from "@/lib/sales-partner-commercial-product/commercial-surfaces";

type MessageFolder = "inbox" | "sent" | "archive";

type MessageRow = {
  id?: string;
  subject?: string;
  preview?: string;
  body?: string;
  created_at?: string;
  delivery_state?: string;
  delivery_status?: string;
  read_at?: string | null;
};

type SellerOption = {
  membershipId: string;
  sellerUserId: string | null;
};

type Props = {
  labels: SalesPartnerCommercialLabels;
  programId: string | null;
  licenseActive: boolean;
};

/**
 * Tenant-commercial messages — TCM Core API only (never CSP).
 * Compose uses admin_to_seller when Core is applied; never invents delivery.
 */
export function SalesPartnerCommercialMessagesPanel({
  labels,
  programId,
  licenseActive,
}: Props) {
  const [loading, setLoading] = useState(true);
  const [messages, setMessages] = useState<MessageRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [composeOpen, setComposeOpen] = useState(false);
  const [sellers, setSellers] = useState<SellerOption[]>([]);
  const [recipient, setRecipient] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [folder, setFolder] = useState<MessageFolder>("inbox");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!licenseActive || !programId) {
        setLoading(false);
        setMessages([]);
        return;
      }
      setLoading(true);
      try {
        const [msgRes, sellerRes] = await Promise.all([
          fetch(
            `/api/app/sales-partner/messages?program_id=${encodeURIComponent(programId)}&folder=${encodeURIComponent(folder)}`,
            { credentials: "same-origin" },
          ),
          fetch(`/api/app/sales-partner/sellers?tab=active`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);
        const data = (await msgRes.json().catch(() => null)) as {
          ok?: boolean;
          messages?: MessageRow[] | null;
          error?: string;
        } | null;
        const sellerData = (await sellerRes.json().catch(() => null)) as {
          ok?: boolean;
          rows?: SellerOption[];
        } | null;
        if (cancelled) return;
        if (!msgRes.ok || !data?.ok) {
          setError(labels.opsEmptyWaitingCore);
          setMessages([]);
        } else {
          setError(null);
          setMessages(Array.isArray(data.messages) ? data.messages : []);
        }
        setSellers(
          Array.isArray(sellerData?.rows)
            ? sellerData.rows.filter((r) => Boolean(r.sellerUserId))
            : [],
        );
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
  }, [licenseActive, programId, folder, labels.opsEmptyWaitingCore, labels.retry]);

  async function markRead(messageId: string) {
    if (!programId || !messageId) return;
    await fetch(`/api/app/sales-partner/messages`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "mark_read",
        message_id: messageId,
      }),
    }).catch(() => null);
    setMessages((prev) =>
      prev
        ? prev.map((m) =>
            m.id === messageId
              ? { ...m, read_at: m.read_at ?? new Date().toISOString(), delivery_status: "read" }
              : m,
          )
        : prev,
    );
  }

  async function moveFolder(messageId: string, next: "archive" | "inbox") {
    if (!programId || !messageId) return;
    await fetch(`/api/app/sales-partner/messages`, {
      method: "PATCH",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: next === "inbox" ? "restore" : "set_folder",
        message_ids: [messageId],
        folder: next,
      }),
    }).catch(() => null);
    setMessages((prev) => (prev ? prev.filter((m) => m.id !== messageId) : prev));
  }

  async function onSend(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!programId || !recipient) {
      setNotice(labels.messagesSelectRecipient);
      return;
    }
    if (!body.trim()) return;
    setSending(true);
    try {
      const res = await fetch(`/api/app/sales-partner/messages`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          program_id: programId,
          seller_user_id: recipient,
          direction: "admin_to_seller",
          subject: subject.trim() || null,
          message_body: body.trim(),
          idempotency_key: `sp-msg-${programId}-${recipient}-${Date.now()}`,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        recorded?: boolean;
        sent?: boolean;
      } | null;
      if (res.ok && data?.ok && data.recorded) {
        setNotice(labels.messagesRecorded);
        setBody("");
        setSubject("");
        setComposeOpen(false);
      } else if (res.status === 503) {
        setNotice(labels.messagesSendBlocked);
      } else {
        setNotice(labels.messagesSendBlocked);
      }
    } catch {
      setNotice(labels.retry);
    } finally {
      setSending(false);
    }
  }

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
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold">{labels.opsSurfaces.messages}</h1>
            <p className="max-w-2xl text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.opsSurfaceBodies.messages}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setComposeOpen((v) => !v)}
            disabled={!licenseActive || !programId}
            title={!licenseActive || !programId ? labels.licenseUnavailable : undefined}
            className="inline-flex min-h-10 items-center gap-2 rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 5v14M5 12h14" />
            </svg>
            {labels.messagesNewCta}
          </button>
        </div>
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

      {composeOpen ? (
        <form
          onSubmit={(e) => void onSend(e)}
          className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-4 space-y-3 max-w-xl"
        >
          <h2 className="font-semibold">{labels.messagesComposeTitle}</h2>
          {sellers.length === 0 ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.messagesNoRecipients}</p>
          ) : (
            <label className="block space-y-1">
              <span className="text-sm font-medium">{labels.messagesRecipientLabel}</span>
              <select
                value={recipient}
                onChange={(ev) => setRecipient(ev.target.value)}
                className="w-full rounded-xl border px-3 py-2 text-sm"
                required
              >
                <option value="">{labels.messagesSelectRecipient}</option>
                {sellers.map((s) => (
                  <option key={s.membershipId} value={s.sellerUserId ?? ""}>
                    {s.sellerUserId}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="block space-y-1">
            <span className="text-sm font-medium">{labels.messagesSubjectLabel}</span>
            <input
              type="text"
              value={subject}
              onChange={(ev) => setSubject(ev.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-medium">{labels.messagesBodyLabel}</span>
            <textarea
              value={body}
              onChange={(ev) => setBody(ev.target.value)}
              rows={5}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              required
            />
          </label>
          <button
            type="submit"
            disabled={sending || sellers.length === 0 || !programId}
            className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {labels.messagesSendCta}
          </button>
          <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.messagesSendBlocked}</p>
        </form>
      ) : null}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label={labels.opsSurfaces.messages}>
        {(["inbox", "sent", "archive"] as const).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={folder === id}
            onClick={() => setFolder(id)}
            className={`rounded-[10px] border px-3 py-2 text-sm font-medium ${
              folder === id
                ? "border-[color:var(--aipify-companion-purple)] bg-[color:var(--aipify-companion-purple)] text-white"
                : "border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text)]"
            }`}
          >
            {id === "inbox"
              ? labels.messagesInboxLabel
              : id === "sent"
                ? labels.messagesSentLabel
                : labels.messagesArchiveLabel}
          </button>
        ))}
      </div>

      {notice ? (
        <p className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3 text-sm" role="status">
          {notice}
        </p>
      ) : null}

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
          {rows.map((row, index) => {
            const raw = (row.delivery_status || row.delivery_state || "recorded").toLowerCase();
            const deliveryLabel =
              raw === "read" || row.read_at
                ? labels.messagesDeliveryRead
                : raw === "delivered"
                  ? labels.messagesDeliveryDelivered
                  : labels.messagesDeliveryRecorded;
            return (
              <li
                key={row.id ?? `msg-${index}`}
                className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-4 py-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{row.subject || labels.opsSurfaces.messages}</p>
                    {row.preview || row.body ? (
                      <p className="mt-1 text-sm text-[color:var(--aipify-text-secondary)]">
                        {row.preview || row.body}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-[color:var(--aipify-text-muted)]">{deliveryLabel}</p>
                  </div>
                  {row.id ? (
                    <div className="flex flex-wrap gap-2">
                      {!row.read_at ? (
                        <button
                          type="button"
                          className="rounded-[10px] border border-[color:var(--aipify-border)] px-3 py-1.5 text-xs font-medium"
                          onClick={() => void markRead(row.id!)}
                        >
                          {labels.messagesMarkReadLabel}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="rounded-[10px] border border-[color:var(--aipify-border)] px-3 py-1.5 text-xs font-medium"
                        onClick={() =>
                          void moveFolder(row.id!, folder === "archive" ? "inbox" : "archive")
                        }
                      >
                        {folder === "archive"
                          ? labels.messagesRestoreLabel
                          : labels.messagesArchiveLabel}
                      </button>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ProductOfAipifyFooter module="sales_partner" contentKey="messages" />
    </div>
  );
}
