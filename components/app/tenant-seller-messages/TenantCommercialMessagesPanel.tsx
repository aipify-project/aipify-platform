"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import type { TenantSellerMessagesPanelLabels } from "@/lib/tenant-seller-messages/panel-labels";

type Folder = "inbox" | "sent" | "archive" | "trash";

type MessageRow = {
  id: string;
  thread_id: string | null;
  subject: string | null;
  body: string;
  direction: string;
  folder: string;
  read_at: string | null;
  created_at: string;
  seller_user_id: string;
  recorded_at: string | null;
  delivered_at: string | null;
  delivery_status: string;
};

type Props = {
  labels: TenantSellerMessagesPanelLabels;
  programId: string | null;
  contextReason: "ok" | "license_pending" | "no_program" | "unavailable";
  /** admin → app-portal API; seller → sales-partner API */
  viewerRole: "admin" | "seller";
};

function str(v: unknown): string {
  return typeof v === "string" ? v : "";
}

function normalizeMessage(raw: unknown): MessageRow | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const row = raw as Record<string, unknown>;
  const id = str(row.id).trim();
  if (!id) return null;
  const delivery = str(row.delivery_status).trim() || "recorded";
  return {
    id,
    thread_id: str(row.thread_id).trim() || null,
    subject: str(row.subject).trim() || null,
    body: str(row.body ?? row.message_body),
    direction: str(row.direction),
    folder: str(row.folder) || "inbox",
    read_at: str(row.read_at).trim() || null,
    created_at: str(row.created_at),
    seller_user_id: str(row.seller_user_id).trim(),
    recorded_at: str(row.recorded_at).trim() || null,
    delivered_at: str(row.delivered_at).trim() || null,
    delivery_status: delivery,
  };
}

function deliveryLabel(
  row: MessageRow,
  labels: TenantSellerMessagesPanelLabels,
): string {
  // Never claim delivered/read without Core evidence.
  if (row.delivery_status === "read" || row.read_at) return labels.delivery.read;
  if (row.delivery_status === "delivered" || row.delivered_at) return labels.delivery.delivered;
  if (row.delivery_status === "recorded" || row.recorded_at || row.created_at) {
    return labels.delivery.recorded;
  }
  return labels.delivery.unknown;
}

function apiBase(role: "admin" | "seller"): string {
  return role === "admin"
    ? "/api/app-portal/tenant-seller-messages"
    : "/api/app/sales-partner/messages";
}

function isUnreadForViewer(row: MessageRow, viewerRole: "admin" | "seller"): boolean {
  if (row.read_at) return false;
  if (viewerRole === "admin") return row.direction === "seller_to_admin";
  return row.direction === "admin_to_seller";
}

export function TenantCommercialMessagesPanel({
  labels,
  programId,
  contextReason,
  viewerRole,
}: Props) {
  const [folder, setFolder] = useState<Folder>("inbox");
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [unread, setUnread] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const selected = messages.find((m) => m.id === selectedId) ?? null;

  const load = useCallback(() => {
    if (!programId) return;
    startTransition(async () => {
      setLoadFailed(false);
      setError(null);
      try {
        const base = apiBase(viewerRole);
        const listQs = new URLSearchParams({
          program_id: programId,
          folder,
          limit: "50",
        });
        const unreadQs = new URLSearchParams({
          program_id: programId,
          unread: "1",
        });
        const [listRes, unreadRes] = await Promise.all([
          fetch(`${base}?${listQs.toString()}`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch(`${base}?${unreadQs.toString()}`, {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);
        const listJson = (await listRes.json().catch(() => ({}))) as {
          ok?: boolean;
          messages?: unknown;
        };
        const unreadJson = (await unreadRes.json().catch(() => ({}))) as {
          ok?: boolean;
          unread_count?: number;
        };
        if (!listRes.ok || !listJson.ok) {
          setLoadFailed(true);
          setError(labels.loadError);
          setMessages([]);
          setUnread(0);
          return;
        }
        const rows = Array.isArray(listJson.messages)
          ? listJson.messages.map(normalizeMessage).filter((m): m is MessageRow => m !== null)
          : [];
        setMessages(rows);
        setUnread(
          unreadRes.ok && unreadJson.ok && typeof unreadJson.unread_count === "number"
            ? unreadJson.unread_count
            : 0,
        );
      } catch {
        setLoadFailed(true);
        setError(labels.loadError);
        setMessages([]);
        setUnread(0);
      }
    });
  }, [folder, labels.loadError, programId, viewerRole]);

  useEffect(() => {
    load();
  }, [load]);

  async function markRead(messageId: string) {
    if (!programId) return;
    try {
      await fetch(apiBase(viewerRole), {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "mark_read",
          message_id: messageId,
        }),
      });
      load();
    } catch {
      /* keep list; retry available */
    }
  }

  async function mutateFolder(messageId: string, next: "archive" | "trash" | "restore") {
    if (!programId) return;
    try {
      const payload =
        next === "restore"
          ? {
              action: "restore" as const,
              message_ids: [messageId],
              folder: "inbox",
            }
          : {
              action: "set_folder" as const,
              message_ids: [messageId],
              folder: next,
            };
      await fetch(apiBase(viewerRole), {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setSelectedId(null);
      load();
    } catch {
      setError(labels.loadError);
    }
  }

  async function sendReply() {
    if (!programId || !selected) return;
    const text = body.trim();
    if (!text) {
      setError(labels.errors.emptyBody);
      return;
    }
    if (viewerRole === "admin" && !selected.seller_user_id) {
      setError(labels.errors.forbidden);
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const payload =
          viewerRole === "admin"
            ? {
                program_id: programId,
                seller_user_id: selected.seller_user_id,
                body: text,
                subject: selected.subject,
                idempotency_key: `reply:${selected.id}:${Date.now()}`,
              }
            : {
                program_id: programId,
                body: text,
                subject: selected.subject,
                idempotency_key: `reply:${selected.id}:${Date.now()}`,
              };
        const res = await fetch(apiBase(viewerRole), {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          recorded?: boolean;
        };
        if (!res.ok || !json.ok) {
          setError(labels.errors.unavailable);
          return;
        }
        setBody("");
        load();
      } catch {
        setError(labels.errors.unavailable);
      }
    });
  }

  if (contextReason === "license_pending") {
    return (
      <section className={AppLayoutClasses.card} aria-live="polite">
        <h2 className="text-lg font-semibold text-aipify-ink">{labels.title}</h2>
        <p className="mt-2 text-sm text-aipify-muted">{labels.licensePending}</p>
      </section>
    );
  }

  if (contextReason === "no_program" || !programId) {
    return (
      <section className={AppLayoutClasses.card} aria-live="polite">
        <h2 className="text-lg font-semibold text-aipify-ink">{labels.title}</h2>
        <p className="mt-2 text-sm text-aipify-muted">{labels.noProgram}</p>
      </section>
    );
  }

  const folders: Folder[] = ["inbox", "sent", "archive", "trash"];

  return (
    <section className={`${AppLayoutClasses.card} space-y-4`} aria-label={labels.title}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-aipify-ink">{labels.title}</h2>
          <p className="mt-1 text-sm text-aipify-muted">{labels.subtitle}</p>
        </div>
        {unread > 0 ? (
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700"
            aria-label={`${unread} ${labels.unreadBadge}`}
          >
            <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden />
            {unread} {labels.unreadBadge}
          </span>
        ) : null}
      </header>

      <nav className="flex flex-wrap gap-2" aria-label={labels.folders.inbox}>
        {folders.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              setFolder(f);
              setSelectedId(null);
            }}
            className={`rounded-lg px-3 py-1.5 text-sm ${
              folder === f
                ? "bg-violet-700 text-white"
                : "bg-aipify-surface-muted text-aipify-ink hover:bg-aipify-border/40"
            }`}
            aria-pressed={folder === f}
          >
            {labels.folders[f]}
          </button>
        ))}
      </nav>

      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      {loadFailed ? (
        <div className="rounded-xl border border-aipify-border bg-aipify-surface-muted/60 p-4">
          <p className="text-sm text-aipify-ink">{labels.loadError}</p>
          <button
            type="button"
            className="mt-3 rounded-lg bg-violet-700 px-3 py-1.5 text-sm text-white"
            onClick={load}
          >
            {labels.retry}
          </button>
        </div>
      ) : null}

      {!loadFailed && messages.length === 0 && !pending ? (
        <div className="rounded-xl border border-dashed border-aipify-border p-6 text-center">
          <p className="font-medium text-aipify-ink">{labels.emptyTitle}</p>
          <p className="mt-1 text-sm text-aipify-muted">{labels.emptyBody}</p>
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <ul className="space-y-2 lg:col-span-5" aria-busy={pending}>
          {messages.map((m) => {
            const unreadRow = isUnreadForViewer(m, viewerRole);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(m.id);
                    if (unreadRow) void markRead(m.id);
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left ${
                    selectedId === m.id
                      ? "border-violet-600 bg-violet-50"
                      : "border-aipify-border bg-aipify-surface"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-aipify-ink">
                      {m.subject?.trim() || labels.title}
                    </span>
                    {unreadRow ? (
                      <span className="h-2 w-2 shrink-0 rounded-full bg-red-600" aria-hidden />
                    ) : null}
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-aipify-muted">{m.body}</p>
                  <p className="mt-1 text-xs text-aipify-muted">{deliveryLabel(m, labels)}</p>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="min-w-0 space-y-3 lg:col-span-7">
          {selected ? (
            <>
              <article className="rounded-xl border border-aipify-border bg-aipify-surface p-4">
                <h3 className="text-base font-semibold text-aipify-ink">
                  {selected.subject?.trim() || labels.title}
                </h3>
                <p className="mt-1 text-xs text-aipify-muted">{deliveryLabel(selected, labels)}</p>
                <p className="mt-3 whitespace-pre-wrap text-sm text-aipify-ink">{selected.body}</p>
                <p className="mt-3 text-xs text-aipify-muted">{labels.recordedHint}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {folder === "trash" || folder === "archive" ? (
                    <button
                      type="button"
                      className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
                      onClick={() => void mutateFolder(selected.id, "restore")}
                    >
                      {labels.actions.restore}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
                        onClick={() => void mutateFolder(selected.id, "archive")}
                      >
                        {labels.actions.archive}
                      </button>
                      <button
                        type="button"
                        className="rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
                        onClick={() => void mutateFolder(selected.id, "trash")}
                      >
                        {labels.actions.remove}
                      </button>
                    </>
                  )}
                </div>
              </article>

              {(folder === "inbox" || folder === "sent") && (
                <div className="space-y-2">
                  <label className="sr-only" htmlFor="tcm-reply-body">
                    {labels.composePlaceholder}
                  </label>
                  <textarea
                    id="tcm-reply-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={4}
                    className="w-full rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2 text-sm"
                    placeholder={labels.composePlaceholder}
                  />
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => void sendReply()}
                    className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                  >
                    {pending ? labels.sending : labels.send}
                  </button>
                </div>
              )}
            </>
          ) : (
            <p className="text-sm text-aipify-muted">{labels.emptyBody}</p>
          )}
        </div>
      </div>
    </section>
  );
}
