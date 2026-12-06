"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { AipifyCompanionLauncherIcon } from "@/components/branding/AipifyCompanionLauncherIcon";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { AipifyOverlayClasses } from "@/lib/design/overlay-layer";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { resolvePlatformKompisPageContext } from "@/lib/platform-kompis/page-context";
import {
  clearPlatformKompisChatSession,
  readPlatformKompisChatSession,
  writePlatformKompisChatSession,
  type PlatformKompisChatMessage,
  type PlatformKompisChatVideoRecommendation,
} from "@/lib/platform-kompis/chat-session";
import {
  PlatformKompisAnswerActions,
  PlatformKompisAssistantAvatar,
} from "./PlatformKompisAnswerActions";
import { KompisActionCard } from "./KompisActionCard";
import { buildPlatformKompisSuggestedQuestions } from "@/lib/platform-kompis/suggested-questions";
import type { KompisResolvedNavigationAction } from "@/lib/kompis-navigation";
import { trackKompisSessionStart } from "@/lib/product-analytics/track";
import Link from "next/link";

function resolveKompisPageLabel(
  pageId: string,
  labels: PlatformKompisAssistantLabels,
): string {
  if (pageId === "knowledgeCenter") return labels.pageTitleKnowledgeCenter;
  return pageId
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatVideoDuration(
  seconds: number | null,
  unavailableLabel: string,
): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return unavailableLabel;
  const mins = Math.floor(seconds / 60);
  const rem = Math.floor(seconds % 60);
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

function KompisRecommendedVideoRow({
  video,
  workspace,
  locale,
  openLabel,
  durationUnavailable,
}: {
  video: PlatformKompisChatVideoRecommendation;
  workspace: PlatformKompisWorkspace;
  locale: string;
  openLabel: string;
  durationUnavailable: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const MediaIcon = AIPIFY_ICONS["comm.media"].component;

  const open = useCallback(async () => {
    setError(false);
    if (video.canonicalOpen.kind === "youtube" && video.canonicalOpen.youtubeVideoId) {
      window.open(
        `https://www.youtube.com/watch?v=${video.canonicalOpen.youtubeVideoId}`,
        "_blank",
        "noopener,noreferrer",
      );
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/platform-kompis-knowledge-video/signed-playback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          video_id: video.videoId,
          workspace,
          locale,
        }),
      });
      const json = (await res.json()) as { signedUrl?: string | null; ok?: boolean };
      if (!res.ok || !json.signedUrl) {
        setError(true);
        return;
      }
      window.open(json.signedUrl, "_blank", "noopener,noreferrer");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, [locale, video, workspace]);

  return (
    <div className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-white/90 px-2 py-1.5 text-slate-800">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100">
        <MediaIcon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium">{video.title}</p>
        <p className="text-[11px] text-slate-500">
          {formatVideoDuration(video.durationSeconds, durationUnavailable)}
        </p>
      </div>
      <button
        type="button"
        disabled={busy}
        className="shrink-0 rounded-lg bg-violet-700 px-2.5 py-1 text-[11px] font-medium text-white disabled:opacity-50"
        onClick={() => void open()}
      >
        {openLabel}
      </button>
      {error ? <span className="sr-only">{durationUnavailable}</span> : null}
    </div>
  );
}

type PlatformKompisAssistantShellProps = {
  labels: PlatformKompisAssistantLabels;
  workspace: PlatformKompisWorkspace;
  locale: string;
  compact?: boolean;
  organizationKey?: string | null;
  programScopeId?: string | null;
  experience?: "default" | "platform_premium";
};

export function PlatformKompisAssistantShell({
  labels,
  workspace,
  locale,
  compact = false,
  organizationKey = null,
  programScopeId = null,
  experience = "default",
}: PlatformKompisAssistantShellProps) {
  const premium = experience === "platform_premium";
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<PlatformKompisChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const titleId = useId();
  const ASK_TIMEOUT_MS = 25_000;
  const pageContext = resolvePlatformKompisPageContext(pathname);
  const MessageCircle = AIPIFY_ICONS["comm.messages"].component;
  const XIcon = AIPIFY_ICONS["action.close"].component;
  const Maximize = AIPIFY_ICONS["action.expand"].component;
  const Minimize = AIPIFY_ICONS["action.collapse"].component;

  useEffect(() => {
    const existing = readPlatformKompisChatSession({
      workspace,
      organizationKey,
      programScopeId,
    });
    if (existing) {
      setMessages(existing.messages);
    } else {
      setMessages([]);
    }
    setHydrated(true);
  }, [workspace, organizationKey, programScopeId]);

  useEffect(() => {
    if (!hydrated) return;
    writePlatformKompisChatSession({
      version: 1,
      workspace,
      organizationKey,
      programScopeId,
      messages,
      updatedAt: Date.now(),
    });
  }, [hydrated, messages, workspace, organizationKey, programScopeId]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    trackKompisSessionStart(`platform_${workspace}`);
  }, [open, workspace]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending) return;
      setError(null);
      const userMessage: PlatformKompisChatMessage = {
        id: `u-${Date.now()}`,
        role: "user",
        content: text,
      };
      setMessages((prev) => [...prev, userMessage]);
      setInput("");
      setSending(true);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const timeoutId = window.setTimeout(() => controller.abort(), ASK_TIMEOUT_MS);

      try {
        const response = await fetch("/api/platform-kompis/ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            pathname,
            workspace,
            locale,
          }),
          signal: controller.signal,
        });
        const json = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          answer?: string;
          sources?: Array<{ id: string; label: string; href?: string }>;
          actions?: KompisResolvedNavigationAction[];
          videoRecommendations?: PlatformKompisChatVideoRecommendation[];
          error?: string;
        };
        if (!response.ok || !json.ok) {
          setInput(text);
          setError(labels.errorTitle);
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: json.answer ?? labels.unknown,
            sources: json.sources,
            actions: Array.isArray(json.actions) ? json.actions : undefined,
            videoRecommendations: Array.isArray(json.videoRecommendations)
              ? json.videoRecommendations
              : undefined,
          },
        ]);
      } catch (err) {
        setInput(text);
        if (err instanceof DOMException && err.name === "AbortError") {
          setError(labels.cancelled);
        } else {
          setError(labels.errorTitle);
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (abortRef.current === controller) {
          setSending(false);
        }
      }
    },
    [sending, pathname, workspace, locale, labels],
  );

  const send = useCallback(async () => {
    await sendMessage(input);
  }, [input, sendMessage]);

  const suggestions =
    premium || workspace === "public"
      ? buildPlatformKompisSuggestedQuestions(
          pageContext,
          {
            suggestionThisPage: labels.suggestionThisPage,
            suggestionInstallations: labels.suggestionInstallations,
            suggestionRoleAccess: labels.suggestionRoleAccess,
            suggestionKnowledgeDrafts: labels.suggestionKnowledgeDrafts,
            suggestionCustomers: labels.suggestionCustomers,
            suggestionPublicPricing: labels.suggestionPublicPricing,
            suggestionPublicStart: labels.suggestionPublicStart,
            suggestionPublicSalesPartner: labels.suggestionPublicSalesPartner,
            suggestionPublicInstall: labels.suggestionPublicInstall,
            suggestionPublicContact: labels.suggestionPublicContact,
          },
          workspace,
        )
      : [];

  const pageLabel = resolveKompisPageLabel(pageContext.pageId, labels);
  const panel =
    open && typeof document !== "undefined"
      ? createPortal(
          <>
            <button
              type="button"
              className={AipifyOverlayClasses.backdrop}
              aria-label={labels.close}
              onClick={() => setOpen(false)}
            />
            <div
              className={`${AipifyOverlayClasses.companionPanel} ${
                expanded ? "w-full max-w-3xl" : "w-full max-w-md"
              }`}
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  {premium ? <PlatformKompisAssistantAvatar label={labels.assistantSender} /> : null}
                  <div className="min-w-0">
                    <h2 id={titleId} className="truncate text-base font-semibold text-slate-900">
                      {labels.title}
                    </h2>
                    <p className="truncate text-xs text-slate-500">
                      {premium ? labels.subtitle : `${labels.pageContext}: ${pageLabel}`}
                    </p>
                    {premium ? (
                      <p className="truncate text-[11px] text-slate-400">
                        {labels.pageContext}: {pageLabel}
                      </p>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                    onClick={() => setExpanded((value) => !value)}
                    aria-label={expanded ? labels.collapse : labels.expand}
                  >
                    {expanded ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
                  </button>
                  <button
                    type="button"
                    className="rounded-lg p-2 text-slate-600 hover:bg-slate-100"
                    onClick={() => setOpen(false)}
                    aria-label={labels.close}
                  >
                    <XIcon className="size-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {messages.length === 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600">{labels.emptyHint}</p>
                    {premium ? (
                      <>
                        <p className="text-xs text-slate-500">{labels.welcomeSuggestionsHint}</p>
                        <div className="flex flex-wrap gap-2">
                          {suggestions.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              disabled={sending}
                              className="inline-flex h-9 max-w-full items-center rounded-lg border border-slate-200 bg-white px-3 text-left text-[11px] font-medium text-slate-700 outline-offset-2 hover:border-violet-300 hover:bg-violet-50 disabled:opacity-50"
                              onClick={() => void sendMessage(item.prompt)}
                            >
                              <span className="truncate">{item.prompt}</span>
                            </button>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                ) : null}
                {messages.map((message) =>
                  premium ? (
                    <div
                      key={message.id}
                      className={`flex gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {message.role === "assistant" ? (
                        <PlatformKompisAssistantAvatar label={labels.assistantSender} />
                      ) : null}
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                          message.role === "user"
                            ? "bg-violet-700 text-white"
                            : "border border-slate-200 bg-white text-slate-800 shadow-sm"
                        }`}
                      >
                        <p className="mb-1 text-[11px] font-medium opacity-80">
                          {message.role === "user" ? labels.youSender : labels.assistantSender}
                        </p>
                        <p className="whitespace-pre-wrap">{message.content}</p>
                        {message.actions && message.actions.length > 0 ? (
                          <div className="mt-3 space-y-2">
                            <p className="text-xs font-medium opacity-90">
                              {labels.suggestedActions}
                            </p>
                            {message.actions.map((action) => (
                              <KompisActionCard
                                key={action.actionKey}
                                action={action as KompisResolvedNavigationAction}
                                openLabel={labels.openAction}
                              />
                            ))}
                          </div>
                        ) : null}
                        {message.sources && message.sources.length > 0 ? (
                          <div className="mt-2 space-y-1.5">
                            <p className="text-xs opacity-80">
                              {labels.sources}:{" "}
                              {message.sources.map((source) => source.label).join(", ")}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {message.sources
                                .filter(
                                  (source) =>
                                    typeof source.href === "string" &&
                                    source.href.startsWith("/platform"),
                                )
                                .map((source) => (
                                  <Link
                                    key={`${source.id}-${source.href}`}
                                    href={source.href!}
                                    className="inline-flex h-8 items-center rounded-lg border border-violet-200 bg-violet-50 px-2 text-[11px] font-medium text-violet-800"
                                  >
                                    {labels.openDeepLink}: {source.label}
                                  </Link>
                                ))}
                            </div>
                          </div>
                        ) : null}
                        {message.videoRecommendations && message.videoRecommendations.length > 0 ? (
                          <div className="mt-3 space-y-2">
                            <p className="text-xs font-medium opacity-90">{labels.relatedVideos}</p>
                            {message.videoRecommendations.map((video) => (
                              <KompisRecommendedVideoRow
                                key={video.videoId}
                                video={video}
                                workspace={workspace}
                                locale={locale}
                                openLabel={labels.openVideo}
                                durationUnavailable={labels.durationUnavailable}
                              />
                            ))}
                          </div>
                        ) : null}
                        {message.role === "assistant" ? (
                          <PlatformKompisAnswerActions
                            labels={labels}
                            messageId={message.id}
                            answerText={message.content}
                            workspace={workspace}
                            locale={locale}
                          />
                        ) : null}
                      </div>
                    </div>
                  ) : (
                    <div
                      key={message.id}
                      className={`rounded-2xl px-3 py-2 text-sm ${
                        message.role === "user"
                          ? "ml-8 bg-violet-700 text-white"
                          : "mr-8 border border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{message.content}</p>
                      {message.sources && message.sources.length > 0 ? (
                        <p className="mt-2 text-xs opacity-80">
                          {labels.sources}: {message.sources.map((source) => source.label).join(", ")}
                        </p>
                      ) : null}
                      {message.videoRecommendations && message.videoRecommendations.length > 0 ? (
                        <div className="mt-3 space-y-2">
                          <p className="text-xs font-medium opacity-90">{labels.relatedVideos}</p>
                          {message.videoRecommendations.map((video) => (
                            <KompisRecommendedVideoRow
                              key={video.videoId}
                              video={video}
                              workspace={workspace}
                              locale={locale}
                              openLabel={labels.openVideo}
                              durationUnavailable={labels.durationUnavailable}
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  ),
                )}
                {sending ? (
                  <div
                    className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-sm text-slate-500"
                    aria-live="polite"
                  >
                    <span
                      className={`inline-flex size-4 rounded-full bg-violet-500 ${
                        premium ? "motion-safe:animate-pulse motion-reduce:animate-none" : "animate-pulse"
                      }`}
                      aria-hidden
                    />
                    <span className="sr-only">{labels.loading}</span>
                  </div>
                ) : null}
                {error ? (
                  <div className="space-y-2">
                    <p className="text-sm text-red-600">{error}</p>
                    <button
                      type="button"
                      className="text-xs font-medium text-violet-700"
                      onClick={() => setError(null)}
                    >
                      {labels.retry}
                    </button>
                  </div>
                ) : null}
              </div>

              <form
                className="sticky bottom-0 shrink-0 border-t border-slate-200 bg-white p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void send();
                }}
              >
                <label className="sr-only" htmlFor={`${titleId}-input`}>
                  {labels.placeholder}
                </label>
                <div className="flex gap-2">
                  <input
                    id={`${titleId}-input`}
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder={labels.placeholder}
                    className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                    disabled={sending}
                  />
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-medium text-white disabled:opacity-50"
                  >
                    <MessageCircle className="size-4" />
                    {labels.send}
                  </button>
                </div>
                <button
                  type="button"
                  className="mt-2 text-xs font-medium text-violet-700"
                  onClick={() => {
                    abortRef.current?.abort();
                    setMessages([]);
                    setError(null);
                    clearPlatformKompisChatSession(workspace);
                  }}
                >
                  {labels.newConversation}
                </button>
              </form>
            </div>
          </>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        className={
          compact
            ? "inline-flex h-11 min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#E8E4F2] bg-white text-[#64748B] transition hover:border-[#7C3AED]/35 hover:text-[#7C3AED] sm:h-12 sm:min-w-12"
            : "inline-flex min-h-11 items-center gap-2 rounded-xl border border-aipify-border bg-white px-3 py-2 text-sm font-medium text-slate-800 transition hover:border-violet-300 hover:bg-violet-50"
        }
        aria-expanded={open}
        aria-controls={titleId}
        aria-label={open ? labels.close : labels.open}
        title={open ? labels.close : labels.open}
        onClick={() => setOpen((value) => !value)}
      >
        <AipifyCompanionLauncherIcon size={compact ? 22 : 22} withRing={false} title="" ariaLabel="" />
        {compact ? null : <span>{open ? labels.close : labels.open}</span>}
      </button>
      {panel}
    </>
  );
}
