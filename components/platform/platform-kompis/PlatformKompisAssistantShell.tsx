"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { CompanionChatScrollViewport } from "@/components/app/companion-experience/CompanionChatScrollViewport";
import { useExamKompisLocked } from "@/components/app/companion-experience/CompanionExamKompisLockSync";
import { useCompanionChatScroll } from "@/lib/app/companion/use-companion-chat-scroll";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { AipifyOverlayClasses } from "@/lib/design/overlay-layer";
import {
  resolvePlatformKompisPageTitle,
  type PlatformKompisAssistantLabels,
} from "@/lib/platform-kompis/labels";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { resolvePlatformKompisPageContext } from "@/lib/platform-kompis/page-context";
import { resolvePublicKompisWelcomeBody } from "@/lib/platform-kompis/public-welcome";
import {
  AIPIFY_OPEN_KOMPIS_EVENT,
  type AipifyOpenKompisDetail,
} from "@/lib/platform-kompis/open-event";
import {
  clearPlatformKompisChatSession,
  readPlatformKompisChatSession,
  writePlatformKompisChatSession,
  type PlatformKompisChatMessage,
  type PlatformKompisChatVideoRecommendation,
} from "@/lib/platform-kompis/chat-session";
import {
  KOMPIS_ASSISTANT_ASSETS,
  KOMPIS_FLOATING_DOCK_CLASS,
  KOMPIS_FLOATING_DOCK_INNER_CLASS,
  KOMPIS_LAUNCHER_BUTTON_CLASS,
  KOMPIS_LAUNCHER_RING_CLASS,
  kompisPanelClassForSize,
  nextKompisPanelSize,
  type KompisPanelSize,
} from "@/lib/platform-kompis/presentation";
import {
  applyKompisDockClearance,
  KOMPIS_RIGHT_LAUNCHER_DOCK_CLASS,
  readKompisDockPlacement,
  writeKompisDockPlacement,
  type KompisDockPlacement,
} from "@/lib/platform-kompis/dock-placement";
import { PanelRightClose, PanelRightOpen } from "lucide-react";
import {
  PlatformKompisAnswerActions,
  PlatformKompisAssistantAvatar,
  PlatformKompisWelcomeMascot,
} from "./PlatformKompisAnswerActions";
import { KompisActionCard } from "./KompisActionCard";
import { KompisProductCard } from "./KompisProductCard";
import { KompisStructuredComponents } from "./KompisStructuredComponents";
import { parseKompisStructuredComponents } from "@/lib/platform-kompis/structured-components";
import type { PlatformKompisChatProductCard } from "@/lib/platform-kompis/chat-session";
import { buildPlatformKompisSuggestedQuestions } from "@/lib/platform-kompis/suggested-questions";
import type { KompisResolvedNavigationAction } from "@/lib/kompis-navigation";
import { trackKompisSessionStart } from "@/lib/product-analytics/track";
import Link from "next/link";

const APP_SUPPORT_HREF = "/app/support/requests?new=1&from=assistant";
const PLATFORM_SUPPORT_HREF = "/platform/support";

function resolveKompisPageLabel(
  pageId: string,
  labels: PlatformKompisAssistantLabels,
  titleKey?: string | null,
): string {
  return resolvePlatformKompisPageTitle(pageId, labels, titleKey);
}

function supportHrefForWorkspace(workspace: PlatformKompisWorkspace): string {
  return workspace === "app" ? APP_SUPPORT_HREF : PLATFORM_SUPPORT_HREF;
}

function buildSupportPrefillHref(input: {
  workspace: PlatformKompisWorkspace;
  question: string;
  pathname: string;
  locale: string;
  failureKind: "technical" | "forbidden" | "insufficient" | null;
}): string {
  if (input.workspace !== "app") return PLATFORM_SUPPORT_HREF;
  const params = new URLSearchParams({
    new: "1",
    from: "assistant",
    locale: input.locale,
  });
  if (input.question.trim()) {
    params.set("subject", input.question.trim().slice(0, 180));
  }
  return `/app/support/requests?${params.toString()}`;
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
  const richChat =
    premium ||
    workspace === "app" ||
    workspace === "public" ||
    workspace === "growth_partner" ||
    workspace === "merchant_sales_partner";
  const pathname = usePathname() || "/";
  const examLocked = useExamKompisLocked();
  const [open, setOpen] = useState(false);
  const [panelSize, setPanelSize] = useState<KompisPanelSize>("compact");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errorKind, setErrorKind] = useState<"technical" | "forbidden" | "insufficient" | null>(
    null,
  );
  const [retryText, setRetryText] = useState<string | null>(null);
  const [failedUserMessageId, setFailedUserMessageId] = useState<string | null>(null);
  const [questionCopied, setQuestionCopied] = useState(false);
  const [messages, setMessages] = useState<PlatformKompisChatMessage[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [dockPlacement, setDockPlacement] = useState<KompisDockPlacement>("center");
  const abortRef = useRef<AbortController | null>(null);
  const titleId = useId();
  // Retrieval + Core model reasoning routinely exceeds 45s on cold paths.
  const ASK_TIMEOUT_MS = 90_000;
  const pageContext = resolvePlatformKompisPageContext(pathname);
  const MessageCircle = AIPIFY_ICONS["comm.messages"].component;
  const XIcon = AIPIFY_ICONS["action.close"].component;
  const SendIcon = AIPIFY_ICONS["comm.send"].component;
  const Maximize = AIPIFY_ICONS["action.expand"].component;
  const Minimize = AIPIFY_ICONS["action.collapse"].component;
  const supportHref = supportHrefForWorkspace(workspace);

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
    setDockPlacement(readKompisDockPlacement(workspace));
    setHydrated(true);
  }, [workspace, organizationKey, programScopeId]);

  useEffect(() => {
    if (!hydrated) return;
    // Bottom clearance only for centered floating composer (not right launcher / open panel).
    const useFloatingDock =
      (experience === "platform_premium" ||
        workspace === "app" ||
        workspace === "public" ||
        workspace === "growth_partner" ||
        workspace === "merchant_sales_partner") &&
      !compact;
    applyKompisDockClearance(useFloatingDock && dockPlacement === "center" && !open);
    return () => applyKompisDockClearance(false);
  }, [hydrated, dockPlacement, open, workspace, compact, experience]);

  const toggleDockPlacement = useCallback(() => {
    setDockPlacement((prev) => {
      const next: KompisDockPlacement = prev === "center" ? "right" : "center";
      writeKompisDockPlacement(workspace, next);
      return next;
    });
  }, [workspace]);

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

  useEffect(() => {
    if (!examLocked) return;
    setOpen(false);
    setError(labels.examLockActive);
    setErrorKind("forbidden");
  }, [examLocked, labels.examLockActive]);

  useEffect(() => {
    const onOpen = (event: Event) => {
      if (examLocked) {
        setError(labels.examLockActive);
        setErrorKind("forbidden");
        return;
      }
      setOpen(true);
      const detail = (event as CustomEvent<AipifyOpenKompisDetail>).detail;
      const query = typeof detail?.query === "string" ? detail.query.trim() : "";
      if (query) setInput(query);
    };
    window.addEventListener(AIPIFY_OPEN_KOMPIS_EVENT, onOpen);
    return () => window.removeEventListener(AIPIFY_OPEN_KOMPIS_EVENT, onOpen);
  }, [examLocked, labels.examLockActive]);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;

  const contentSignature = useMemo(
    () =>
      `${messages.length}:${sending}:${errorKind ?? ""}:${messages.map((message) => message.id).join(",")}`,
    [messages, sending, errorKind],
  );

  const {
    scrollContainerRef,
    chatEndRef,
    showJumpToLatest,
    handleScroll,
    jumpToLatestMessage,
    notifyUserSentMessage,
    resetForNewConversation,
    viewportContentClassName,
  } = useCompanionChatScroll({
    messageCount: messages.length,
    contentSignature,
    conversationId: `platform-kompis:${workspace}:${organizationKey ?? "default"}:${programScopeId ?? "none"}`,
    loading: sending,
    visible: open,
  });

  const sendMessage = useCallback(
    async (rawText: string, options?: { retry?: boolean }) => {
      const text = rawText.trim();
      if (!text || sending) return;
      if (examLocked) {
        setOpen(false);
        setError(labels.examLockActive);
        setErrorKind("forbidden");
        return;
      }
      setError(null);
      setErrorKind(null);
      setQuestionCopied(false);

      // Prior turns only — current message is sent separately as `message`.
      const priorForAsk = messagesRef.current
        .filter((entry) => entry.role === "user" || entry.role === "assistant")
        .slice(-6)
        .map((entry) => ({
          role: entry.role,
          content: entry.content.slice(0, 500),
        }));

      let activeUserMessageId: string | null = failedUserMessageId;
      if (!options?.retry) {
        const userMessage: PlatformKompisChatMessage = {
          id: `u-${Date.now()}`,
          role: "user",
          content: text,
        };
        activeUserMessageId = userMessage.id;
        setFailedUserMessageId(null);
        notifyUserSentMessage();
        setMessages((prev) => [...prev, userMessage]);
      } else if (!activeUserMessageId) {
        // Retry must stay bound to the failed user turn — find last matching user message.
        const prior = messagesRef.current;
        for (let i = prior.length - 1; i >= 0; i -= 1) {
          const entry = prior[i];
          if (entry?.role === "user" && entry.content === text) {
            activeUserMessageId = entry.id;
            break;
          }
        }
      }
      setInput("");
      setSending(true);
      setRetryText(text);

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
            conversationHistory: priorForAsk,
          }),
          signal: controller.signal,
        });
        const json = (await response.json().catch(() => ({}))) as {
          ok?: boolean;
          answer?: string;
          sources?: Array<{ id: string; label: string; href?: string }>;
          actions?: KompisResolvedNavigationAction[];
          productCards?: PlatformKompisChatProductCard[];
          videoRecommendations?: PlatformKompisChatVideoRecommendation[];
          components?: unknown;
          error?: string;
        };
        if (response.status === 423) {
          setOpen(false);
          setError(labels.examLockActive);
          setErrorKind("forbidden");
          setFailedUserMessageId(activeUserMessageId);
          return;
        }
        if (response.status === 401 || response.status === 403) {
          setError(labels.technicalFailure);
          setErrorKind("forbidden");
          setFailedUserMessageId(activeUserMessageId);
          return;
        }
        if (!response.ok || !json.ok) {
          setError(labels.technicalFailure);
          setErrorKind("technical");
          setFailedUserMessageId(activeUserMessageId);
          return;
        }
        const answerText = (json.answer ?? "").trim() || labels.unknown;
        const insufficient =
          !answerText ||
          answerText === labels.unknown ||
          json.error === "insufficient_evidence";
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: "assistant",
            content: insufficient ? labels.insufficientEvidence : answerText,
            sources: insufficient ? undefined : json.sources,
            actions: Array.isArray(json.actions) && !insufficient ? json.actions : undefined,
            productCards:
              Array.isArray(json.productCards) && !insufficient ? json.productCards : undefined,
            videoRecommendations:
              Array.isArray(json.videoRecommendations) && !insufficient
                ? json.videoRecommendations
                : undefined,
            components: (() => {
              if (insufficient) return undefined;
              const parsed = parseKompisStructuredComponents(json.components);
              return parsed.length > 0 ? parsed : undefined;
            })(),
          },
        ]);
        if (insufficient) {
          setErrorKind("insufficient");
          setError(null);
          setFailedUserMessageId(activeUserMessageId);
        } else {
          setRetryText(null);
          setFailedUserMessageId(null);
          setErrorKind(null);
        }
      } catch (err) {
        // Superseded asks (new send / unmount) also abort — only surface cancel for the active controller.
        const isCurrent = abortRef.current === controller;
        if (err instanceof DOMException && err.name === "AbortError") {
          if (isCurrent) {
            setError(labels.cancelled);
            setErrorKind("technical");
            setFailedUserMessageId(activeUserMessageId);
          }
        } else if (isCurrent) {
          setError(labels.technicalFailure);
          setErrorKind("technical");
          setFailedUserMessageId(activeUserMessageId);
        }
      } finally {
        window.clearTimeout(timeoutId);
        if (abortRef.current === controller) {
          setSending(false);
        }
      }
    },
    [
      sending,
      pathname,
      workspace,
      locale,
      labels,
      failedUserMessageId,
      notifyUserSentMessage,
      examLocked,
    ],
  );

  const send = useCallback(async () => {
    await sendMessage(input);
  }, [input, sendMessage]);

  const suggestions =
    richChat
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
            suggestionPublicSellerBecome: labels.suggestionPublicSellerBecome,
            suggestionPublicSellerFree: labels.suggestionPublicSellerFree,
            suggestionPublicSellerProducts: labels.suggestionPublicSellerProducts,
            suggestionPublicSellerCommission: labels.suggestionPublicSellerCommission,
            suggestionPublicSellerTools: labels.suggestionPublicSellerTools,
            suggestionPublicInstall: labels.suggestionPublicInstall,
            suggestionPublicContact: labels.suggestionPublicContact,
            quickActionGetStarted: labels.quickActionGetStarted,
            quickActionFindInfo: labels.quickActionFindInfo,
            quickActionContactSupport: labels.quickActionContactSupport,
            quickActionPublicHowItWorks: labels.quickActionPublicHowItWorks,
            quickActionPublicFindPackage: labels.quickActionPublicFindPackage,
            quickActionPublicContactUs: labels.quickActionPublicContactUs,
            quickActionPublicSellerHow: labels.quickActionPublicSellerHow,
            quickActionPublicSellerProducts: labels.quickActionPublicSellerProducts,
            quickActionPublicSellerApply: labels.quickActionPublicSellerApply,
            suggestionAppWhatCanIDo: labels.suggestionAppWhatCanIDo,
            suggestionAppProducts: labels.suggestionAppProducts,
            suggestionAppGetStarted: labels.suggestionAppGetStarted,
            suggestionAppInvoices: labels.suggestionAppInvoices,
            suggestionAppSupport: labels.suggestionAppSupport,
            suggestionAppBilling: labels.suggestionAppBilling,
            suggestionAppTeam: labels.suggestionAppTeam,
            suggestionAppSalesPartner: labels.suggestionAppSalesPartner,
            suggestionAppSalesPartnerStart: labels.suggestionAppSalesPartnerStart,
            suggestionAppSalesPartnerRecruit: labels.suggestionAppSalesPartnerRecruit,
            suggestionAppSalesPartnerCommissions: labels.suggestionAppSalesPartnerCommissions,
            suggestionAppSalesPartnerResults: labels.suggestionAppSalesPartnerResults,
            suggestionAppSalesPartnerCampaignTop: labels.suggestionAppSalesPartnerCampaignTop,
            suggestionAppSalesPartnerCampaignProducts: labels.suggestionAppSalesPartnerCampaignProducts,
            suggestionAppSalesPartnerCampaignLinkedIn: labels.suggestionAppSalesPartnerCampaignLinkedIn,
            suggestionAppSalesPartnerCampaignImprove: labels.suggestionAppSalesPartnerCampaignImprove,
            suggestionPlatformSellers: labels.suggestionPlatformSellers,
            suggestionPlatformOperations: labels.suggestionPlatformOperations,
            suggestionPlatformOrgManage: labels.suggestionPlatformOrgManage,
            suggestionPlatformOrgSubscriptions: labels.suggestionPlatformOrgSubscriptions,
            suggestionPlatformOrgLicenses: labels.suggestionPlatformOrgLicenses,
            suggestionPlatformOrgActivity: labels.suggestionPlatformOrgActivity,
          },
          workspace,
        )
      : [];

  const pageLabel = resolveKompisPageLabel(pageContext.pageId, labels, pageContext.titleKey);

  const openSupportHandoff = () => {
    if (workspace !== "app" || typeof window === "undefined") return;
    const question = retryText?.trim() || "";
    const failure =
      errorKind === "technical"
        ? "technical_retrieval_failure"
        : errorKind === "insufficient"
          ? "insufficient_evidence"
          : errorKind === "forbidden"
            ? "access_forbidden"
            : "assistant_help";
    const description = [
      question ? `Question: ${question}` : null,
      `Page: ${pathname}`,
      `Language: ${locale}`,
      `Issue: ${failure}`,
      "Source: authenticated APP Kompis",
    ]
      .filter(Boolean)
      .join("\n");
    try {
      sessionStorage.setItem(
        "aipifySupportAssistantContext",
        JSON.stringify({
          context: {
            question_asked: question || "APP Kompis help",
            article_title: description,
            related_module: "assistant",
            locale,
            pathname,
            diagnostic_ref: failure,
          },
        }),
      );
    } catch {
      // sessionStorage may be unavailable — form still opens for manual entry.
    }
  };
  const welcomeTitle =
    workspace === "app"
      ? labels.welcomeTitleApp
      : workspace === "public"
        ? labels.welcomeTitlePublic
        : labels.welcomeTitlePlatform;
  const welcomeBody =
    workspace === "app"
      ? labels.welcomeBodyApp
      : workspace === "public"
        ? resolvePublicKompisWelcomeBody(pathname, labels)
        : labels.welcomeBodyPlatform;
  const ChevronIcon = AIPIFY_ICONS["action.next"].component;
  const resetConversation = () => {
    abortRef.current?.abort();
    setMessages([]);
    setError(null);
    setErrorKind(null);
    setRetryText(null);
    setQuestionCopied(false);
    clearPlatformKompisChatSession(workspace);
    resetForNewConversation();
  };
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
              className={
                richChat
                  ? kompisPanelClassForSize(panelSize)
                  : `${AipifyOverlayClasses.companionPanel} w-full max-w-md`
              }
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
            >
              <div className="flex shrink-0 items-center gap-3 border-b border-[#e5e1ef] px-4 py-3.5">
                {richChat ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- approved Aipify wordmark */}
                    <img
                      src={KOMPIS_ASSISTANT_ASSETS.logoDark}
                      alt=""
                      width={115}
                      height={30}
                      className="hidden h-7 w-auto shrink-0 sm:block"
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <h2
                        id={titleId}
                        className="whitespace-normal break-words text-sm font-semibold leading-snug text-[#62647d]"
                      >
                        {labels.title}
                      </h2>
                      {workspace !== "public" ? (
                        <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[#62647d]/80">
                          {labels.pageContext}: {pageLabel}
                        </p>
                      ) : null}
                    </div>
                  </>
                ) : (
                  <div className="min-w-0 flex-1">
                    <h2
                      id={titleId}
                      className="whitespace-normal break-words text-base font-semibold leading-snug text-slate-900"
                    >
                      {labels.title}
                    </h2>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-500">
                      {labels.pageContext}: {pageLabel}
                    </p>
                  </div>
                )}
                <div className="flex shrink-0 items-center gap-0.5">
                  {richChat ? (
                    <button
                      type="button"
                      className="rounded-lg px-2.5 py-2 text-xs font-semibold text-[#7430ef] hover:bg-[#f5f0ff]"
                      onClick={resetConversation}
                    >
                      {labels.startNewChat}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="grid size-11 place-items-center rounded-[10px] text-[#62647d] hover:bg-[#f5f0ff] hover:text-[#7430ef]"
                    onClick={() => setPanelSize((value) => nextKompisPanelSize(value))}
                    aria-label={
                      panelSize === "fullscreen"
                        ? labels.collapse
                        : panelSize === "expanded"
                          ? labels.expand
                          : labels.expand
                    }
                    title={
                      panelSize === "compact"
                        ? labels.expand
                        : panelSize === "expanded"
                          ? labels.expand
                          : labels.collapse
                    }
                  >
                    {panelSize === "fullscreen" ? (
                      <Minimize className="size-[22px]" />
                    ) : (
                      <Maximize className="size-[22px]" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="grid size-11 place-items-center rounded-[10px] text-[#62647d] hover:bg-[#f5f0ff] hover:text-[#7430ef]"
                    onClick={() => setOpen(false)}
                    aria-label={labels.close}
                  >
                    <XIcon className="size-[22px]" />
                  </button>
                </div>
              </div>

              <CompanionChatScrollViewport
                scrollContainerRef={scrollContainerRef}
                chatEndRef={chatEndRef}
                onScroll={handleScroll}
                containerClassName="min-h-0 flex-1 overflow-y-auto px-4 py-4"
                viewportClassName={`space-y-3 ${viewportContentClassName}`}
                showJumpToLatest={showJumpToLatest}
                onJumpToLatest={jumpToLatestMessage}
                scrollToLatestLabel={labels.scrollToLatest}
                scrollToLatestAriaLabel={labels.scrollToLatestAria}
              >
                {messages.length === 0 ? (
                  <div className="flex min-h-full flex-col items-center justify-center space-y-3 py-2 text-center">
                    {richChat ? (
                      <>
                        <PlatformKompisWelcomeMascot alt={labels.mascotAlt} />
                        <div className="space-y-2">
                          <p className="text-[1.5rem] font-semibold leading-tight tracking-tight text-[#171927]">
                            {welcomeTitle}
                          </p>
                          <p className="text-[0.9375rem] leading-relaxed text-[#62647d]">
                            {welcomeBody}
                          </p>
                        </div>
                        <div className="mt-1 grid w-full gap-2.5">
                          {suggestions.map((item) => {
                            const Icon =
                              item.iconId && AIPIFY_ICONS[item.iconId]
                                ? AIPIFY_ICONS[item.iconId].component
                                : AIPIFY_ICONS["nav.help"].component;
                            return (
                              <button
                                key={item.id}
                                type="button"
                                disabled={sending}
                                className="flex min-h-12 w-full items-center gap-3.5 rounded-[14px] border border-[#e5e1ef] bg-white px-3.5 py-3 text-left text-[#171927] transition hover:border-[#cdbdf4] hover:bg-[#fbf9ff] disabled:opacity-50"
                                onClick={() => void sendMessage(item.prompt)}
                              >
                                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#F0EAFE] text-[#7430ef]">
                                  <Icon className="size-[18px]" aria-hidden />
                                </span>
                                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">
                                  {item.title ?? item.prompt}
                                </span>
                                <ChevronIcon className="size-4 shrink-0 text-[#62647d]" aria-hidden />
                              </button>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <p className="text-sm text-slate-600">{labels.emptyHint}</p>
                    )}
                  </div>
                ) : null}
                {messages.map((message, messageIndex) =>
                  richChat ? (
                    <div
                      key={message.id}
                      className={`flex gap-2 ${message.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {message.role === "assistant" ? (
                        <PlatformKompisAssistantAvatar label={labels.assistantSender} />
                      ) : null}
                      <div
                        className={`${
                          message.role === "assistant" &&
                          (panelSize !== "compact" || (message.components?.length ?? 0) > 0)
                            ? "max-w-full w-full"
                            : "max-w-[85%]"
                        } rounded-2xl px-3 py-2 text-[0.9375rem] ${
                          message.role === "user"
                            ? failedUserMessageId === message.id
                              ? "bg-violet-700 text-white ring-2 ring-amber-400 ring-offset-2"
                              : "bg-violet-700 text-white"
                            : "border border-slate-200 bg-white text-slate-800 shadow-sm"
                        }`}
                      >
                        <p className="mb-1 text-[0.8125rem] font-medium text-inherit opacity-90">
                          {message.role === "user" ? labels.youSender : labels.assistantSender}
                        </p>
                        <p
                          className={`whitespace-pre-wrap ${
                            message.role === "assistant" ? "leading-[1.6] text-slate-800" : ""
                          }`}
                        >
                          {message.content}
                        </p>
                        {message.productCards && message.productCards.length > 0 ? (
                          <div className="mt-3 space-y-2">
                            {message.productCards.map((card) => (
                              <KompisProductCard
                                key={card.id}
                                card={card}
                                openLabel={labels.openAction}
                                stateLabel={
                                  card.lifetime && card.state === "active"
                                    ? labels.productStateLifetime
                                    : card.state === "active"
                                      ? labels.productStateActive
                                      : card.state === "coming_later"
                                        ? labels.productStateComingSoon
                                        : card.state === "not_licensed"
                                          ? labels.productStateAvailable
                                          : labels.productStateUnknown
                                }
                              />
                            ))}
                          </div>
                        ) : null}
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
                        {message.sources &&
                        message.sources.some((source) => {
                          const label = (source.label ?? "").trim();
                          return Boolean(label) && !/^(sources?|kilder?)$/i.test(label);
                        }) ? (
                          <div className="mt-2 space-y-1.5">
                            <p className="text-xs opacity-80">
                              {labels.sources}:{" "}
                              {message.sources
                                .map((source) => source.label?.trim())
                                .filter(
                                  (label): label is string =>
                                    Boolean(label) && !/^(sources?|kilder?)$/i.test(label),
                                )
                                .join(", ")}
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {message.sources
                                .filter(
                                  (source) =>
                                    typeof source.href === "string" &&
                                    source.href.startsWith("/") &&
                                    !source.href.startsWith("//"),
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
                        {message.components && message.components.length > 0 ? (
                          <KompisStructuredComponents
                            components={message.components}
                            labels={labels}
                            locale={locale}
                            wide={panelSize !== "compact"}
                          />
                        ) : null}
                        {message.role === "assistant" ? (
                          <PlatformKompisAnswerActions
                            labels={labels}
                            messageId={message.id}
                            answerText={message.content}
                            workspace={workspace}
                            locale={locale}
                            pathname={pathname}
                            questionText={
                              [...messages.slice(0, messageIndex)]
                                .reverse()
                                .find((entry) => entry.role === "user")?.content ?? ""
                            }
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
                      {message.components && message.components.length > 0 ? (
                        <KompisStructuredComponents
                          components={message.components}
                          labels={labels}
                          locale={locale}
                          wide={panelSize !== "compact"}
                        />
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
                        richChat
                          ? "motion-safe:animate-pulse motion-reduce:animate-none"
                          : "animate-pulse"
                      }`}
                      aria-hidden
                    />
                    <span className="sr-only">{labels.loading}</span>
                  </div>
                ) : null}
                {error || errorKind === "insufficient" ? (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                    {error ? <p className="text-sm text-slate-700">{error}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      {errorKind === "technical" && retryText ? (
                        <button
                          type="button"
                          className="inline-flex h-8 items-center rounded-lg bg-violet-700 px-3 text-xs font-medium text-white"
                          disabled={sending}
                          onClick={() => void sendMessage(retryText, { retry: true })}
                        >
                          {labels.retry}
                        </button>
                      ) : null}
                      {(errorKind === "technical" ||
                        errorKind === "insufficient" ||
                        errorKind === "forbidden") &&
                      (workspace === "app" || workspace === "platform" || workspace === "support") ? (
                        <Link
                          href={buildSupportPrefillHref({
                            workspace,
                            question: retryText ?? "",
                            pathname,
                            locale,
                            failureKind: errorKind,
                          })}
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-[0.875rem] font-medium text-slate-700"
                          onClick={openSupportHandoff}
                        >
                          {labels.openSupport}
                        </Link>
                      ) : null}
                      {retryText ? (
                        <button
                          type="button"
                          className="inline-flex h-8 items-center rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(retryText);
                              setQuestionCopied(true);
                            } catch {
                              setQuestionCopied(false);
                            }
                          }}
                        >
                          {questionCopied ? labels.questionCopied : labels.copyQuestion}
                        </button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </CompanionChatScrollViewport>

              <form
                className="shrink-0 border-t border-[#e5e1ef] bg-white px-3.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void send();
                }}
              >
                <label className="sr-only" htmlFor={`${titleId}-input`}>
                  {labels.placeholder}
                </label>
                <div className="flex items-end gap-2.5">
                  {richChat ? (
                    <textarea
                      id={`${titleId}-input`}
                      value={input}
                      rows={1}
                      onChange={(event) => setInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.shiftKey) {
                          event.preventDefault();
                          void send();
                        }
                      }}
                      placeholder={labels.placeholder}
                      className="max-h-28 min-h-[46px] flex-1 resize-none rounded-3xl border border-[#dcd6e9] bg-white px-4 py-3 text-base text-[#171927] outline-offset-2 placeholder:text-[#77788f] disabled:opacity-50"
                      disabled={sending}
                    />
                  ) : (
                    <input
                      id={`${titleId}-input`}
                      value={input}
                      onChange={(event) => setInput(event.target.value)}
                      placeholder={labels.placeholder}
                      className="min-h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
                      disabled={sending}
                    />
                  )}
                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    aria-label={labels.send}
                    className={
                      richChat
                        ? "grid size-[46px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8b48fa] to-[#6928e8] text-white shadow-[0_3px_10px_rgb(104_42_220_/_15%)] disabled:opacity-50"
                        : "inline-flex min-h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-medium text-white disabled:opacity-50"
                    }
                  >
                    {richChat ? (
                      <SendIcon className="size-5" aria-hidden />
                    ) : (
                      <>
                        <MessageCircle className="size-4" />
                        {labels.send}
                      </>
                    )}
                  </button>
                </div>
                {richChat ? (
                  <p className="mt-2 text-center text-[10px] leading-snug text-[#62647d]">
                    {labels.poweredByAipify}
                  </p>
                ) : (
                  <button
                    type="button"
                    className="mt-2 text-xs font-medium text-violet-700"
                    onClick={resetConversation}
                  >
                    {labels.newConversation}
                  </button>
                )}
              </form>
            </div>
          </>,
          document.body,
        )
      : null;

  /** Dec 12: floating composer for rich APP / Platform / public / seller shells. */
  const useFloatingDock = richChat && !compact;
  const dockMoveLabel =
    dockPlacement === "center" ? labels.dockMoveRight : labels.dockMoveCenter;

  const launcherButton = (
    <button
      type="button"
      className={
        compact
          ? "relative inline-flex h-11 min-h-11 min-w-11 items-center justify-center rounded-full border border-[#e6ddf7] bg-white shadow-sm transition hover:shadow-md sm:h-12 sm:min-w-12"
          : KOMPIS_LAUNCHER_BUTTON_CLASS
      }
      aria-expanded={open}
      aria-controls={titleId}
      aria-label={open ? labels.close : labels.open}
      title={open ? labels.close : labels.open}
      onClick={() => {
        if (examLocked) {
          setError(labels.examLockActive);
          setErrorKind("forbidden");
          return;
        }
        setOpen((value) => !value);
      }}
    >
      <span className={KOMPIS_LAUNCHER_RING_CLASS} aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- approved Kompis mascot launcher */}
      <img
        src={KOMPIS_ASSISTANT_ASSETS.mascot}
        alt=""
        className={`relative z-[1] object-contain ${compact ? "size-7" : "size-9"}`}
        aria-hidden
      />
    </button>
  );

  const floatingDock =
    useFloatingDock && hydrated && !open && typeof document !== "undefined"
      ? createPortal(
          dockPlacement === "right" ? (
            <div
              className={KOMPIS_RIGHT_LAUNCHER_DOCK_CLASS}
              data-aipify-kompis-floating-dock="true"
              data-aipify-kompis-dock-placement="right"
              data-aipify-public-kompis-launcher={workspace === "public" ? "true" : undefined}
            >
              <div className="pointer-events-auto flex items-end gap-2">
                <button
                  type="button"
                  className="grid size-10 place-items-center rounded-full border border-[#e5e1ef] bg-white/95 text-[#7430ef] shadow-sm"
                  aria-label={dockMoveLabel}
                  title={dockMoveLabel}
                  onClick={toggleDockPlacement}
                >
                  <PanelRightClose className="size-5" aria-hidden />
                </button>
                {launcherButton}
              </div>
            </div>
          ) : (
            <div
              className={KOMPIS_FLOATING_DOCK_CLASS}
              data-aipify-kompis-floating-dock="true"
              data-aipify-kompis-dock-placement="center"
              data-aipify-public-kompis-launcher={workspace === "public" ? "true" : undefined}
            >
              <form
                className={KOMPIS_FLOATING_DOCK_INNER_CLASS}
                onSubmit={(event) => {
                  event.preventDefault();
                  if (examLocked) {
                    setError(labels.examLockActive);
                    setErrorKind("forbidden");
                    return;
                  }
                  const text = input.trim();
                  if (!text) {
                    setOpen(true);
                    return;
                  }
                  setOpen(true);
                  void sendMessage(text);
                  setInput("");
                }}
              >
                <button
                  type="button"
                  className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-[#e6ddf7] bg-white"
                  aria-label={labels.open}
                  onClick={() => {
                    if (examLocked) {
                      setError(labels.examLockActive);
                      setErrorKind("forbidden");
                      return;
                    }
                    setOpen(true);
                  }}
                >
                  <span className="absolute inset-0 rounded-full bg-[#F0EAFE] opacity-90" aria-hidden />
                  {/* eslint-disable-next-line @next/next/no-img-element -- approved Kompis mascot */}
                  <img
                    src={KOMPIS_ASSISTANT_ASSETS.mascot}
                    alt=""
                    className="relative z-[1] size-7 object-contain"
                    aria-hidden
                  />
                </button>
                <label className="sr-only" htmlFor={`${titleId}-dock-input`}>
                  {labels.placeholder}
                </label>
                <input
                  id={`${titleId}-dock-input`}
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onFocus={() => {
                    /* keep dock; panel opens on send / open control */
                  }}
                  placeholder={labels.placeholder}
                  className="min-h-11 flex-1 border-0 bg-transparent px-1 text-base text-[#171927] outline-none placeholder:text-[#77788f]"
                  disabled={sending}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="grid size-10 shrink-0 place-items-center rounded-full border border-[#e5e1ef] bg-white text-[#7430ef]"
                  aria-label={dockMoveLabel}
                  title={dockMoveLabel}
                  onClick={toggleDockPlacement}
                >
                  <PanelRightOpen className="size-5" aria-hidden />
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  aria-label={input.trim() ? labels.send : labels.open}
                  className="grid size-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#8b48fa] to-[#6928e8] text-white shadow-[0_3px_10px_rgb(104_42_220_/_15%)] disabled:opacity-50"
                >
                  <SendIcon className="size-5" aria-hidden />
                </button>
              </form>
            </div>
          ),
          document.body,
        )
      : null;

  return (
    <>
      {useFloatingDock ? floatingDock : launcherButton}
      {panel}
    </>
  );
}
