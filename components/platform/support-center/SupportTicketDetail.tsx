"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  Building2,
  Headset,
  Lock,
  MessageSquare,
  StickyNote,
  UserRound,
} from "lucide-react";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { formatPlatformDateTimeFull } from "@/lib/platform-presentation-quality";
import { supportTemplateOptionValue } from "@/lib/platform-portal/support-center/template-locale-selection";
import {
  buildSupportConversationView,
  nextStatusOptions,
  ticketReference,
  type SupportTimelineEntry,
} from "@/lib/platform-portal/support-center/ticket-view";
import { SUPPORT_STATUS_TRANSITIONS } from "@/lib/platform-portal/support-center/types";
import type { PlatformSupportTicketsListItem } from "@/lib/platform-portal/support-tickets-read-adapter";
import type { SupportCenterLabels } from "./support-center-labels";
import {
  assigneeLabelFor,
  FlashMessage,
  inputClass,
  labelFor,
  primaryButtonClass,
  priorityTone,
  secondaryButtonClass,
  StatusChip,
  statusTone,
  type SupportFlash,
} from "./support-center-ui";

export type SupportBusyScope = "reply" | "send" | "note" | "status" | "assign";
export type SupportFeedbackScope = SupportBusyScope | "template";

export type SupportDetailState = {
  status: "loading" | "ready" | "error";
  description: string;
  status_code: string | null;
  timeline: SupportTimelineEntry[];
  timelineHasMore?: boolean;
  loadingOlder?: boolean;
};

type Props = {
  labels: SupportCenterLabels;
  locale: string;
  ticket: PlatformSupportTicketsListItem;
  detail: SupportDetailState;
  viewerUserId: string | null;
  templates: Array<{ id: string; name: string; locale: string }>;
  selectedTemplateId: string;
  replyDraft: string;
  noteDraft: string;
  statusChoice: string;
  busy: SupportBusyScope | null;
  feedback: { scope: SupportFeedbackScope; flash: SupportFlash } | null;
  /** True right after a successful draft save and before further edits. */
  replySaved: boolean;
  signatureReady: boolean;
  /**
   * True only when Core `platform_support_send_public_reply` is applied for the
   * bound environment. Send stays disabled otherwise — never a false-ready CTA.
   */
  sendPublicReplyReady: boolean;
  onReplyChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onStatusChoice: (value: string) => void;
  onTemplatePick: (id: string) => void;
  onSaveDraft: () => void;
  onSendReply: () => void;
  onSaveNote: () => void;
  onUpdateStatus: () => void;
  onAssignToMe: () => void;
  onAttachSignature: () => void;
  onClose: () => void;
  /** Returns false when the user cancelled leaving a dirty draft. */
  onLeaveForCustomer: () => boolean;
  onLoadOlder?: () => void;
};

type DetailPane = "conversation" | "activity";
type ComposerPane = "reply" | "note";

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-[color:var(--aipify-text-secondary)]">{label}</dt>
      <dd className="mt-0.5 text-sm text-[color:var(--aipify-text)]">{children}</dd>
    </div>
  );
}

function ConversationBubble({
  entry,
  labels,
  formatDate,
  align,
}: {
  entry: SupportTimelineEntry;
  labels: SupportCenterLabels;
  formatDate: (value: string | null) => string;
  align: "start" | "end";
}) {
  const isNote = entry.kind === "internal_note";
  const isCustomer = entry.kind === "customer_message";
  const Icon = isNote ? Lock : isCustomer ? UserRound : Headset;
  const shell = isNote
    ? "border-amber-200 bg-amber-50/70"
    : isCustomer
      ? "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]"
      : "border-violet-200 bg-violet-50/70";
  const delivery =
    entry.deliveryStatus && labels.detail.deliveryLabels[entry.deliveryStatus]
      ? labels.detail.deliveryLabels[entry.deliveryStatus]
      : null;

  return (
    <li className={`flex ${align === "end" ? "justify-end" : "justify-start"}`}>
      <div className={`w-full max-w-[42rem] rounded-xl border px-3.5 py-3 ${shell}`}>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[color:var(--aipify-text-secondary)]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[color:var(--aipify-text)]">
            <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
            {labels.detail.entryKinds[entry.kind]}
          </span>
          {entry.at ? <span>{formatDate(entry.at)}</span> : null}
          {delivery ? <span>· {delivery}</span> : null}
          {isNote ? <span>· {labels.detail.internalOnlyBadge}</span> : null}
        </p>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[color:var(--aipify-text)]">
          {entry.text}
        </p>
      </div>
    </li>
  );
}

export default function SupportTicketDetail(props: Props) {
  const {
    labels,
    locale,
    ticket,
    detail,
    viewerUserId,
    busy,
    feedback,
  } = props;

  const [pane, setPane] = useState<DetailPane>("conversation");
  const [composer, setComposer] = useState<ComposerPane>("reply");

  const currentStatus = detail.status_code ?? ticket.status;
  const isClosed =
    currentStatus.toLowerCase() === "closed" ||
    currentStatus.toLowerCase() === "archived";
  const statusOptions = nextStatusOptions(currentStatus, SUPPORT_STATUS_TRANSITIONS);
  const assignedToMe = Boolean(
    viewerUserId && ticket.assigned_support_owner_id === viewerUserId,
  );
  const formatDate = (value: string | null) =>
    value
      ? formatPlatformDateTimeFull(value, {
          locale,
          emptyFallback: "—",
          invalidFallback: "—",
        })
      : "—";
  const scopedFlash = (scope: SupportFeedbackScope) =>
    feedback && feedback.scope === scope ? feedback.flash : null;

  const view = useMemo(
    () => buildSupportConversationView(detail.timeline, detail.description),
    [detail.timeline, detail.description],
  );

  const tabClass = (active: boolean) =>
    `inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--aipify-focus-ring)] ${
      active
        ? "border border-emerald-600 bg-white text-[color:var(--aipify-text)] shadow-sm"
        : "border border-transparent text-[color:var(--aipify-text-secondary)] hover:bg-[color:var(--aipify-surface-muted)] hover:text-[color:var(--aipify-text)]"
    }`;

  return (
    <article className="flex h-full min-h-[70vh] max-h-full flex-col overflow-hidden rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)]">
      <header className="sticky top-0 z-10 space-y-3 border-b border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] px-4 py-3 sm:px-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="break-words text-lg font-semibold tracking-tight text-[color:var(--aipify-text)] sm:text-xl">
              {ticket.title}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[color:var(--aipify-text-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
                {ticket.company_name || "—"}
              </span>
              <span>·</span>
              <span className="font-mono text-xs">{ticketReference(ticket.id)}</span>
              {ticket.product_label ? (
                <>
                  <span>·</span>
                  <span>{ticket.product_label}</span>
                </>
              ) : null}
            </p>
            {ticket.company_id ? (
              <Link
                href={`/platform/customers/${ticket.company_id}`}
                onClick={(event) => {
                  if (!props.onLeaveForCustomer()) event.preventDefault();
                }}
                className="mt-1 inline-flex text-sm font-medium text-[color:var(--aipify-companion-purple)] hover:underline"
              >
                {labels.viewCustomer}
              </Link>
            ) : null}
          </div>
          <button type="button" onClick={props.onClose} className={secondaryButtonClass}>
            {labels.detail.back}
          </button>
        </div>

        <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Meta label={labels.status}>
            <StatusChip
              code={currentStatus}
              map={labels.statusLabels}
              tone={statusTone(currentStatus)}
            />
          </Meta>
          <Meta label={labels.priority}>
            <StatusChip
              code={ticket.priority}
              map={labels.priorityLabels}
              tone={priorityTone(ticket.priority)}
              kind="priority"
            />
          </Meta>
          <Meta label={labels.channel}>
            {labelFor(labels.channelLabels, ticket.channel)}
          </Meta>
          <Meta label={labels.assignee}>
            {assigneeLabelFor(ticket, viewerUserId, labels)}
          </Meta>
        </dl>

        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-[11rem] flex-1 text-sm">
            <span className="mb-1 block text-xs font-medium text-[color:var(--aipify-text-secondary)]">
              {labels.detail.statusLabel}
            </span>
            <select
              className={inputClass}
              value={props.statusChoice}
              onChange={(e) => props.onStatusChoice(e.target.value)}
            >
              {statusOptions.map((code) => (
                <option key={code} value={code}>
                  {labelFor(labels.statusLabels, code)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={busy !== null || props.statusChoice === currentStatus}
            onClick={props.onUpdateStatus}
          >
            {labels.detail.updateStatus}
          </button>
          <button
            type="button"
            className={secondaryButtonClass}
            disabled={busy !== null || assignedToMe || !viewerUserId}
            onClick={props.onAssignToMe}
          >
            {labels.assignToMe}
          </button>
        </div>
        <FlashMessage flash={scopedFlash("status")} />
        <FlashMessage flash={scopedFlash("assign")} />
        {isClosed ? (
          <FlashMessage flash={{ tone: "info", text: labels.reply.closedCaseRule }} />
        ) : null}

        <div
          role="tablist"
          aria-label={labels.detail.workspaceTabsAria}
          className="flex flex-wrap gap-1 rounded-xl bg-[color:var(--aipify-surface-muted)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={pane === "conversation"}
            className={tabClass(pane === "conversation")}
            onClick={() => setPane("conversation")}
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden />
            {labels.detail.conversation}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={pane === "activity"}
            className={tabClass(pane === "activity")}
            onClick={() => setPane("activity")}
          >
            <StickyNote className="h-3.5 w-3.5" aria-hidden />
            {labels.detail.activity}
          </button>
        </div>
      </header>

      {detail.status === "loading" ? (
        <div className="flex flex-1 items-center justify-center p-8">
          <AipifyLoader label={labels.detail.loadingDetail} size="sm" />
        </div>
      ) : (
        <>
          {detail.status === "error" ? (
            <div className="px-4 pt-3 sm:px-5">
              <FlashMessage flash={{ tone: "info", text: labels.detail.detailError }} />
            </div>
          ) : null}

          {pane === "conversation" ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-5">
                {view.originalRequest ? (
                  <section
                    aria-label={labels.detail.originalRequest}
                    className="rounded-xl border border-[color:var(--aipify-border)] bg-white px-3.5 py-3"
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-[color:var(--aipify-text-secondary)]">
                      {labels.detail.originalRequest}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-[color:var(--aipify-text)]">
                      {view.originalRequest.text}
                    </p>
                  </section>
                ) : null}

                {detail.timelineHasMore && props.onLoadOlder ? (
                  <div>
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={busy !== null || detail.loadingOlder === true}
                      onClick={props.onLoadOlder}
                    >
                      {detail.loadingOlder === true
                        ? labels.detail.loadingOlder
                        : labels.detail.loadOlder}
                    </button>
                  </div>
                ) : null}

                {view.conversation.length === 0 && !view.originalRequest ? (
                  <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                    {labels.detail.conversationEmpty}
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {view.conversation.map((entry) => (
                      <ConversationBubble
                        key={entry.id}
                        entry={entry}
                        labels={labels}
                        formatDate={formatDate}
                        align={entry.kind === "customer_message" ? "start" : "end"}
                      />
                    ))}
                  </ol>
                )}
              </div>

              <div className="sticky bottom-0 border-t border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface)] px-4 py-3 sm:px-5">
                <div
                  role="tablist"
                  aria-label={labels.detail.composerTabsAria}
                  className="mb-3 flex flex-wrap gap-1 rounded-xl bg-[color:var(--aipify-surface-muted)] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={composer === "reply"}
                    className={tabClass(composer === "reply")}
                    onClick={() => setComposer("reply")}
                  >
                    <Headset className="h-3.5 w-3.5" aria-hidden />
                    {labels.detail.composerReplyTab}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={composer === "note"}
                    className={tabClass(composer === "note")}
                    onClick={() => setComposer("note")}
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden />
                    {labels.detail.composerNoteTab}
                  </button>
                </div>

                {composer === "reply" ? (
                  isClosed ? (
                    <FlashMessage
                      flash={{ tone: "info", text: labels.reply.closedCaseNoReply }}
                    />
                  ) : (
                    <div className="space-y-3">
                      <label className="block text-sm">
                        <span className="mb-1 block text-xs font-medium text-[color:var(--aipify-text-secondary)]">
                          {labels.reply.chooseTemplate}
                        </span>
                        <select
                          className={inputClass}
                          value={props.selectedTemplateId}
                          onChange={(e) => props.onTemplatePick(e.target.value)}
                        >
                          <option value="">—</option>
                          {props.templates.map((tpl) => (
                            <option
                              key={supportTemplateOptionValue(tpl.id, tpl.locale)}
                              value={supportTemplateOptionValue(tpl.id, tpl.locale)}
                            >
                              {`${tpl.name} · ${props.labels.templates.localeLabels[tpl.locale] ?? tpl.locale}`}
                            </option>
                          ))}
                        </select>
                      </label>
                      <textarea
                        aria-label={labels.reply.draft}
                        className={`${inputClass} min-h-[8rem] resize-y`}
                        placeholder={labels.reply.replyPlaceholder}
                        value={props.replyDraft}
                        onChange={(e) => props.onReplyChange(e.target.value)}
                      />
                      {!props.sendPublicReplyReady ? (
                        <FlashMessage
                          flash={{ tone: "info", text: labels.reply.sendReplyCorePending }}
                        />
                      ) : null}
                      <FlashMessage
                        flash={
                          scopedFlash("reply") ??
                          scopedFlash("send") ??
                          scopedFlash("template")
                        }
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          disabled={
                            busy !== null ||
                            !props.signatureReady ||
                            !props.replyDraft.trim()
                          }
                          onClick={props.onAttachSignature}
                        >
                          {labels.reply.attachSignature}
                        </button>
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          disabled={
                            busy !== null || !props.replyDraft.trim() || props.replySaved
                          }
                          onClick={props.onSaveDraft}
                        >
                          {props.replySaved ? labels.saved : labels.reply.saveDraft}
                        </button>
                        <button
                          type="button"
                          className={primaryButtonClass}
                          disabled={
                            busy !== null ||
                            !props.sendPublicReplyReady ||
                            !props.replyDraft.trim()
                          }
                          onClick={props.onSendReply}
                        >
                          {labels.reply.sendReply}
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="space-y-3">
                    <textarea
                      aria-label={labels.reply.internalNote}
                      className={`${inputClass} min-h-[8rem] resize-y`}
                      placeholder={labels.reply.notePlaceholder}
                      value={props.noteDraft}
                      onChange={(e) => props.onNoteChange(e.target.value)}
                    />
                    <FlashMessage flash={scopedFlash("note")} />
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        className={secondaryButtonClass}
                        disabled={busy !== null || !props.noteDraft.trim()}
                        onClick={props.onSaveNote}
                      >
                        {labels.reply.saveNote}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              {view.activity.length === 0 ? (
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">
                  {labels.detail.noHistory}
                </p>
              ) : (
                <ol className="space-y-2">
                  {view.activity.map((entry) => {
                    const eventLabel =
                      entry.eventType && labels.detail.eventTypeLabels?.[entry.eventType]
                        ? labels.detail.eventTypeLabels[entry.eventType]
                        : labels.detail.entryKinds[entry.kind];
                    return (
                      <li
                        key={entry.id}
                        className="rounded-lg border border-[color:var(--aipify-border)] bg-white px-3 py-2.5"
                      >
                        <p className="flex flex-wrap items-center gap-x-2 text-xs text-[color:var(--aipify-text-secondary)]">
                          <span className="font-semibold text-[color:var(--aipify-text)]">
                            {eventLabel}
                          </span>
                          <span>{formatDate(entry.at)}</span>
                        </p>
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-[color:var(--aipify-text)]">
                          {entry.text}
                        </p>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          )}
        </>
      )}
    </article>
  );
}
