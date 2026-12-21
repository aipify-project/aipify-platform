"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import {
  Archive,
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  FilePen,
  Inbox,
  Mail,
  Megaphone,
  MessageSquare,
  Send,
  SquarePen,
  Trash2,
  Users,
} from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { dispatchOpenKompis } from "@/lib/platform-kompis/open-event";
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

const FETCH_TIMEOUT_MS = 20_000;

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

function folderIcon(folder: Folder) {
  if (folder === "sent") return <Send className="h-4 w-4" aria-hidden="true" />;
  if (folder === "archive") return <Archive className="h-4 w-4" aria-hidden="true" />;
  if (folder === "trash") return <Trash2 className="h-4 w-4" aria-hidden="true" />;
  return <Inbox className="h-4 w-4" aria-hidden="true" />;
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
  const [subject, setSubject] = useState("");
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeSellerId, setComposeSellerId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const [directorySellers, setDirectorySellers] = useState<
    { id: string; label: string }[]
  >([]);
  const [sellerCount, setSellerCount] = useState<number | null>(null);
  const [sellerDirectoryState, setSellerDirectoryState] = useState<
    "loading" | "ready" | "unavailable"
  >("loading");
  const [announcementCount, setAnnouncementCount] = useState<number | null>(null);
  const [announcementState, setAnnouncementState] = useState<
    "loading" | "ready" | "unavailable"
  >("loading");

  const selected = messages.find((m) => m.id === selectedId) ?? null;

  const knownSellers = useMemo(() => {
    const ids = new Map<string, string>();
    for (const s of directorySellers) ids.set(s.id, s.label);
    for (const m of messages) {
      if (m.seller_user_id && !ids.has(m.seller_user_id)) {
        ids.set(m.seller_user_id, `${m.seller_user_id.slice(0, 8)}…`);
      }
    }
    return Array.from(ids.entries()).map(([id, label]) => ({ id, label }));
  }, [directorySellers, messages]);

  const awaitingReply = useMemo(() => {
    return messages.filter((m) => isUnreadForViewer(m, viewerRole)).length;
  }, [messages, viewerRole]);

  const conversationCount = useMemo(() => {
    const keys = new Set<string>();
    for (const m of messages) {
      keys.add(m.thread_id || m.seller_user_id || m.id);
    }
    return keys.size;
  }, [messages]);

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
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          }),
          fetch(`${base}?${unreadQs.toString()}`, {
            credentials: "same-origin",
            cache: "no-store",
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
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
            : rows.filter((m) => isUnreadForViewer(m, viewerRole)).length,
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

  useEffect(() => {
    if (viewerRole !== "admin") {
      setSellerDirectoryState("unavailable");
      setAnnouncementState("unavailable");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const [sellersRes, commRes] = await Promise.all([
          fetch("/api/app/sales-partner/sellers?tab=active", {
            credentials: "same-origin",
            cache: "no-store",
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          }),
          fetch("/api/app/communications", {
            credentials: "same-origin",
            cache: "no-store",
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          }),
        ]);
        if (cancelled) return;
        const sellersJson = (await sellersRes.json().catch(() => ({}))) as {
          ok?: boolean;
          rows?: Array<{ sellerUserId?: string | null; status?: string }>;
          counts?: { active?: number };
          snapshot_active_seller_count?: number;
        };
        if (sellersRes.ok && sellersJson.ok) {
          const rows = Array.isArray(sellersJson.rows) ? sellersJson.rows : [];
          const active = rows
            .map((r) => str(r.sellerUserId).trim())
            .filter(Boolean)
            .map((id) => ({ id, label: `${id.slice(0, 8)}…` }));
          setDirectorySellers(active);
          const count =
            typeof sellersJson.snapshot_active_seller_count === "number"
              ? sellersJson.snapshot_active_seller_count
              : typeof sellersJson.counts?.active === "number"
                ? sellersJson.counts.active
                : active.length;
          setSellerCount(count);
          setSellerDirectoryState("ready");
        } else {
          setSellerDirectoryState("unavailable");
          setSellerCount(null);
        }

        const commJson = (await commRes.json().catch(() => ({}))) as {
          found?: boolean;
          overview?: { announcements?: number };
        };
        if (commRes.ok && commJson.found === true) {
          const n = Number(commJson.overview?.announcements ?? 0);
          setAnnouncementCount(Number.isFinite(n) ? n : 0);
          setAnnouncementState("ready");
        } else {
          setAnnouncementState("unavailable");
          setAnnouncementCount(null);
        }
      } catch {
        if (!cancelled) {
          setSellerDirectoryState("unavailable");
          setAnnouncementState("unavailable");
          setSellerCount(null);
          setAnnouncementCount(null);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [viewerRole]);

  async function markRead(messageId: string) {
    if (!programId) return;
    try {
      const res = await fetch(apiBase(viewerRole), {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        body: JSON.stringify({
          action: "mark_read",
          message_id: messageId,
        }),
      });
      if (!res.ok) {
        setError(labels.loadError);
        return;
      }
      setMessages((current) =>
        current.map((m) =>
          m.id === messageId
            ? { ...m, read_at: m.read_at ?? new Date().toISOString(), delivery_status: "read" }
            : m,
        ),
      );
      setUnread((c) => Math.max(0, c - 1));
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
      const res = await fetch(apiBase(viewerRole), {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        setError(labels.loadError);
        return;
      }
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
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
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

  async function sendNewMessage() {
    if (!programId || viewerRole !== "admin") return;
    const text = body.trim();
    const seller = composeSellerId.trim();
    if (!text) {
      setError(labels.errors.emptyBody);
      return;
    }
    if (!seller) {
      setError(labels.errors.forbidden);
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const res = await fetch(apiBase("admin"), {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
          body: JSON.stringify({
            program_id: programId,
            seller_user_id: seller,
            body: text,
            subject: subject.trim() || null,
            idempotency_key: `new:${seller}:${Date.now()}`,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as { ok?: boolean };
        if (!res.ok || !json.ok) {
          setError(labels.errors.unavailable);
          return;
        }
        setBody("");
        setSubject("");
        setComposeOpen(false);
        setComposeSellerId("");
        setFolder("sent");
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
    <section
      className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.card} space-y-4`}
      aria-label={labels.title}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7950df]">
            <MessageSquare className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-aipify-ink">{labels.title}</h2>
            <p className="mt-1 text-sm text-aipify-muted">{labels.subtitle}</p>
          </div>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-3">
          <div className="flex items-center gap-2 text-sm text-aipify-muted">
            <Users className="h-4 w-4 text-[#7950df]" aria-hidden="true" />
            {labels.kpiSellers}
          </div>
          {sellerDirectoryState === "ready" && sellerCount !== null ? (
            <p className="mt-1 text-2xl font-semibold text-aipify-ink">{sellerCount}</p>
          ) : (
            <>
              <p
                className="mt-1 text-base font-semibold text-aipify-ink"
                aria-label={labels.sellersUnavailable}
              >
                {labels.kpiUnavailable}
              </p>
              <p className="mt-1 text-xs text-aipify-muted">{labels.sellersUnavailable}</p>
            </>
          )}
        </div>
        <div className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-3">
          <div className="flex items-center gap-2 text-sm text-aipify-muted">
            <Mail className="h-4 w-4 text-[#7950df]" aria-hidden="true" />
            {labels.kpiUnread}
          </div>
          <p className="mt-1 text-2xl font-semibold text-aipify-ink">{unread}</p>
        </div>
        <div className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-3">
          <div className="flex items-center gap-2 text-sm text-aipify-muted">
            <Inbox className="h-4 w-4 text-[#7950df]" aria-hidden="true" />
            {labels.kpiAwaiting}
          </div>
          <p className="mt-1 text-2xl font-semibold text-aipify-ink">{awaitingReply}</p>
        </div>
        <div className="rounded-xl border border-aipify-border bg-aipify-surface px-3 py-3">
          <div className="flex items-center gap-2 text-sm text-aipify-muted">
            <Megaphone className="h-4 w-4 text-[#7950df]" aria-hidden="true" />
            {labels.kpiAnnouncements}
          </div>
          {announcementState === "ready" && announcementCount !== null ? (
            <p className="mt-1 text-2xl font-semibold text-aipify-ink">{announcementCount}</p>
          ) : (
            <>
              <p
                className="mt-1 text-base font-semibold text-aipify-ink"
                aria-label={labels.announcementsCountUnavailable}
              >
                {labels.kpiUnavailable}
              </p>
              <p className="mt-1 text-xs text-aipify-muted">{labels.announcementsCountUnavailable}</p>
            </>
          )}
        </div>
      </div>

      {viewerRole === "admin" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setComposeOpen(true);
              setSelectedId(null);
              setError(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7950df] px-3 py-2 text-sm font-medium text-white"
          >
            <SquarePen className="h-4 w-4" aria-hidden="true" />
            {labels.newMessage}
          </button>
          <Link
            href="/app/communications"
            className="inline-flex items-center gap-2 rounded-lg border border-aipify-border bg-aipify-surface px-3 py-2 text-sm font-medium text-aipify-ink"
          >
            <Megaphone className="h-4 w-4 text-[#7950df]" aria-hidden="true" />
            {labels.newAnnouncement}
          </Link>
          <button
            type="button"
            disabled
            title={labels.corePendingHint}
            className="inline-flex items-center gap-2 rounded-lg border border-aipify-border bg-aipify-surface px-3 py-2 text-sm font-medium text-aipify-ink opacity-60"
          >
            <Users className="h-4 w-4 text-[#7950df]" aria-hidden="true" />
            {labels.sellerGroups}
          </button>
        </div>
      ) : null}

      <nav className="flex flex-wrap gap-2" aria-label={labels.folders.inbox}>
        {folders.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              setFolder(f);
              setSelectedId(null);
              setComposeOpen(false);
            }}
            className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm ${
              folder === f
                ? "border-green-600 bg-green-50 text-aipify-ink"
                : "border-aipify-border bg-aipify-surface text-aipify-ink hover:bg-aipify-surface-muted"
            }`}
            aria-pressed={folder === f}
          >
            {folderIcon(f)}
            {labels.folders[f]}
          </button>
        ))}
        <button
          type="button"
          disabled
          title={labels.announcementsUnavailable}
          className="inline-flex items-center gap-2 rounded-lg border border-aipify-border bg-aipify-surface px-3 py-1.5 text-sm text-aipify-muted opacity-70"
        >
          <Megaphone className="h-4 w-4" aria-hidden="true" />
          {labels.folderAnnouncements}
        </button>
        <button
          type="button"
          disabled
          title={labels.corePendingHint}
          className="inline-flex items-center gap-2 rounded-lg border border-aipify-border bg-aipify-surface px-3 py-1.5 text-sm text-aipify-muted opacity-70"
        >
          <FilePen className="h-4 w-4" aria-hidden="true" />
          {labels.folderDrafts}
        </button>
        <button
          type="button"
          disabled
          title={labels.corePendingHint}
          className="inline-flex items-center gap-2 rounded-lg border border-aipify-border bg-aipify-surface px-3 py-1.5 text-sm text-aipify-muted opacity-70"
        >
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          {labels.folderScheduled}
        </button>
      </nav>

      <p className="text-xs text-aipify-muted">{labels.corePendingHint}</p>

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
            className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#7950df] px-3 py-1.5 text-sm text-white"
            onClick={load}
          >
            {labels.retry}
          </button>
        </div>
      ) : null}

      {composeOpen && viewerRole === "admin" ? (
        <div className="space-y-3 rounded-xl border border-aipify-border bg-aipify-surface p-4">
          <h3 className="text-base font-semibold text-aipify-ink">{labels.newMessage}</h3>
          <p className="text-sm text-aipify-muted">{labels.newMessageHint}</p>
          {knownSellers.length === 0 ? (
            <p className="text-sm text-aipify-muted">
              {sellerDirectoryState === "unavailable"
                ? labels.sellersUnavailable
                : labels.emptyBody}
            </p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {knownSellers.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setComposeSellerId(s.id)}
                  className={`rounded-lg border px-3 py-1.5 text-sm ${
                    composeSellerId === s.id
                      ? "border-green-600 bg-green-50"
                      : "border-aipify-border"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={labels.subjectPlaceholder}
            className="w-full rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2 text-sm"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            className="w-full rounded-xl border border-aipify-border bg-aipify-surface px-3 py-2 text-sm"
            placeholder={labels.composePlaceholder}
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || knownSellers.length === 0}
              onClick={() => void sendNewMessage()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7950df] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {pending ? labels.sending : labels.send}
            </button>
            <button
              type="button"
              className="rounded-lg border border-aipify-border px-3 py-2 text-sm"
              onClick={() => {
                setComposeOpen(false);
                setBody("");
                setSubject("");
                setComposeSellerId("");
              }}
            >
              {labels.cancelCompose}
            </button>
          </div>
        </div>
      ) : null}

      {!loadFailed && messages.length === 0 && !pending && !composeOpen ? (
        <div className="rounded-xl border border-dashed border-aipify-border p-6 text-center">
          <p className="font-medium text-aipify-ink">{labels.emptyTitle}</p>
          <p className="mt-1 text-sm text-aipify-muted">
            {viewerRole === "seller" ? labels.sellerEmptyBody : labels.emptyBody}
          </p>
          {viewerRole === "admin" ? (
            <button
              type="button"
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#7950df] px-3 py-2 text-sm text-white"
              onClick={() => setComposeOpen(true)}
            >
              <SquarePen className="h-4 w-4" aria-hidden="true" />
              {labels.newMessage}
            </button>
          ) : (
            <button
              type="button"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl border border-aipify-border bg-white px-4 py-2 text-sm font-semibold text-aipify-text hover:border-aipify-companion/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-aipify-focus"
              onClick={() => dispatchOpenKompis(`${labels.askKompis}: ${labels.title}`)}
            >
              {labels.askKompis}
            </button>
          )}
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-12">
        <ul
          className={`space-y-2 lg:col-span-4 ${
            selected && !composeOpen ? "hidden lg:block" : ""
          }`}
          aria-busy={pending}
        >
          {messages.map((m) => {
            const unreadRow = isUnreadForViewer(m, viewerRole);
            return (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => {
                    setComposeOpen(false);
                    setSelectedId(m.id);
                    if (unreadRow) void markRead(m.id);
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left ${
                    selectedId === m.id
                      ? "border-green-600 bg-green-50"
                      : "border-aipify-border bg-aipify-surface"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-aipify-ink">
                      {m.subject?.trim() || labels.title}
                    </span>
                    <AipifyStatusBadge
                      kind={unreadRow ? "needs_attention" : "verified"}
                      label={unreadRow ? labels.statusUnread : labels.statusRead}
                    />
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-aipify-muted">{m.body}</p>
                  <p className="mt-1 text-xs text-aipify-muted">{deliveryLabel(m, labels)}</p>
                </button>
              </li>
            );
          })}
        </ul>

        <div
          className={`min-w-0 space-y-3 lg:col-span-8 ${
            !selected || composeOpen ? "hidden lg:block" : ""
          }`}
        >
          {selected && !composeOpen ? (
            <>
              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-lg border border-aipify-border px-3 py-1.5 text-sm lg:hidden"
                onClick={() => setSelectedId(null)}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                {labels.folders.inbox}
              </button>
              <article className="rounded-xl border border-aipify-border bg-aipify-surface p-4">
                <h3 className="text-base font-semibold text-aipify-ink">
                  {selected.subject?.trim() || labels.title}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <AipifyStatusBadge
                    kind={
                      isUnreadForViewer(selected, viewerRole) ? "needs_attention" : "verified"
                    }
                    label={
                      isUnreadForViewer(selected, viewerRole)
                        ? labels.statusUnread
                        : labels.statusRead
                    }
                  />
                  <span className="inline-flex items-center gap-1 text-xs text-aipify-muted">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {deliveryLabel(selected, labels)}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-aipify-ink">{selected.body}</p>
                <p className="mt-3 text-xs text-aipify-muted">{labels.recordedHint}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {folder === "trash" || folder === "archive" ? (
                    <button
                      type="button"
                      className="inline-flex items-center gap-2 rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
                      onClick={() => void mutateFolder(selected.id, "restore")}
                    >
                      {labels.actions.restore}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
                        onClick={() => void mutateFolder(selected.id, "archive")}
                      >
                        <Archive className="h-4 w-4" aria-hidden="true" />
                        {labels.actions.archive}
                      </button>
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 rounded-lg border border-aipify-border px-3 py-1.5 text-sm"
                        onClick={() => void mutateFolder(selected.id, "trash")}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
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
                    className="inline-flex items-center gap-2 rounded-lg bg-[#7950df] px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {pending ? labels.sending : labels.send}
                  </button>
                </div>
              )}
            </>
          ) : !composeOpen ? (
            <p className="text-sm text-aipify-muted">
              {viewerRole === "seller" ? labels.sellerEmptyBody : labels.emptyBody}
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
