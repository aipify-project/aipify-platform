"use client";

import { useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";

const NEGATIVE_REASONS = [
  "incorrect",
  "incomplete",
  "outdated",
  "hard_to_understand",
  "wrong_language",
  "other",
] as const;

type NegativeReason = (typeof NEGATIVE_REASONS)[number];

export function PlatformKompisAnswerActions({
  labels,
  messageId,
  answerText,
  workspace,
  locale,
  questionText = "",
  pathname = "",
}: {
  labels: PlatformKompisAssistantLabels;
  messageId: string;
  answerText: string;
  workspace: string;
  locale: string;
  /** Prior user question — required for APP companion Core feedback reuse. */
  questionText?: string;
  pathname?: string;
}) {
  const feedbackUnavailableLabel =
    workspace === "app" ? labels.feedbackUnavailableApp : labels.feedbackUnavailable;
  const [copied, setCopied] = useState(false);
  const [vote, setVote] = useState<"up" | "down" | null>(null);
  const [showReasons, setShowReasons] = useState(false);
  const [reason, setReason] = useState<NegativeReason | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const CopyIcon = AIPIFY_ICONS["action.copy"].component;
  const UpIcon = AIPIFY_ICONS["status.success"].component;
  const DownIcon = AIPIFY_ICONS["status.error"].component;

  const reasonLabel = (value: NegativeReason): string => {
    switch (value) {
      case "incorrect":
        return labels.feedbackReasonIncorrect;
      case "incomplete":
        return labels.feedbackReasonIncomplete;
      case "outdated":
        return labels.feedbackReasonOutdated;
      case "hard_to_understand":
        return labels.feedbackReasonHardToUnderstand;
      case "wrong_language":
        return labels.feedbackReasonWrongLanguage;
      default:
        return labels.feedbackReasonOther;
    }
  };

  const submitFeedback = async (nextVote: "up" | "down", nextReason?: NegativeReason | null) => {
    setVote(nextVote);
    try {
      // APP reuses existing companion Core feedback — never invent a parallel APP table.
      if (workspace === "app") {
        const question = questionText.trim() || answerText.trim().slice(0, 200) || "app-kompis";
        const res = await fetch("/api/aipify/companion/answer-feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversation_id: `platform-kompis-app:${pathname || "app"}`,
            message_id: messageId,
            question,
            answer_summary: answerText.slice(0, 4000),
            sources: [],
            route_context: pathname || null,
            language: locale,
            feedback_type: nextVote === "up" ? "helpful" : "not_helpful",
            negative_reason: nextReason ?? null,
            metadata: { surface: "platform_kompis_app", workspace: "app" },
          }),
        });
        const json = (await res.json().catch(() => ({}))) as {
          recorded?: boolean;
          error?: string;
        };
        if (!res.ok || json.recorded !== true) {
          setStatus(feedbackUnavailableLabel);
          return;
        }
        setStatus(labels.feedbackThanks);
        setShowReasons(false);
        return;
      }

      const res = await fetch("/api/platform-kompis/answer-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspace,
          locale,
          messageId,
          feedbackType: nextVote === "up" ? "helpful" : "not_helpful",
          negativeReason: nextReason ?? null,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        persistence?: string;
      };
      if (!res.ok || !json.ok || json.persistence === "disabled") {
        setStatus(feedbackUnavailableLabel);
        return;
      }
      setStatus(labels.feedbackThanks);
      setShowReasons(false);
    } catch {
      setStatus(feedbackUnavailableLabel);
    }
  };

  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          className={`inline-flex size-8 items-center justify-center rounded-lg border text-slate-600 transition ${
            vote === "up"
              ? "border-emerald-500 bg-emerald-50 text-emerald-700 ring-1 ring-emerald-500"
              : "border-slate-200 hover:bg-slate-50"
          }`}
          aria-label={labels.thumbsUp}
          title={labels.thumbsUp}
          onClick={() => void submitFeedback("up")}
        >
          <UpIcon className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          className={`inline-flex size-8 items-center justify-center rounded-lg border text-slate-600 transition ${
            vote === "down"
              ? "border-amber-500 bg-amber-50 text-amber-800 ring-1 ring-amber-500"
              : "border-slate-200 hover:bg-slate-50"
          }`}
          aria-label={labels.thumbsDown}
          title={labels.thumbsDown}
          onClick={() => {
            setVote("down");
            setShowReasons(true);
          }}
        >
          <DownIcon className="size-3.5" aria-hidden />
        </button>
        <button
          type="button"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
          aria-label={labels.copyAnswer}
          title={labels.copyAnswer}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(answerText);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1600);
            } catch {
              setStatus(labels.errorTitle);
            }
          }}
        >
          {CopyIcon ? <CopyIcon className="size-3.5" aria-hidden /> : null}
          {copied ? labels.copyConfirm : labels.copyAnswer}
        </button>
      </div>
      {showReasons ? (
        <div className="rounded-xl border border-slate-200 bg-white p-2">
          <div className="flex flex-wrap gap-1">
            {NEGATIVE_REASONS.map((item) => (
              <button
                key={item}
                type="button"
                className={`rounded-lg border px-2 py-1 text-[11px] ${
                  reason === item
                    ? "border-emerald-500 text-emerald-800 ring-1 ring-emerald-500"
                    : "border-slate-200 text-slate-700"
                }`}
                onClick={() => setReason(item)}
              >
                {reasonLabel(item)}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="rounded-lg bg-violet-700 px-2.5 py-1 text-[11px] font-medium text-white"
              onClick={() => void submitFeedback("down", reason)}
            >
              {labels.feedbackSubmit}
            </button>
            <button
              type="button"
              className="rounded-lg px-2.5 py-1 text-[11px] font-medium text-slate-600"
              onClick={() => setShowReasons(false)}
            >
              {labels.feedbackCancel}
            </button>
          </div>
        </div>
      ) : null}
      {status ? <p className="text-[11px] text-slate-500">{status}</p> : null}
    </div>
  );
}

const KOMPIS_MASCOT_SRC = "/website-kompis/dashboard/kompis_mascot_premium_v2.png";

export function PlatformKompisAssistantAvatar({ label }: { label: string }) {
  return (
    <span
      className="inline-flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#F0EAFE] ring-1 ring-violet-100"
      aria-label={label}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- approved static mascot asset */}
      <img src={KOMPIS_MASCOT_SRC} alt="" className="size-8 object-contain" aria-hidden />
    </span>
  );
}

export function PlatformKompisWelcomeMascot({
  alt,
}: {
  alt: string;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[220px] justify-center px-2 sm:max-w-[200px]">
      {/* eslint-disable-next-line @next/next/no-img-element -- approved static mascot asset */}
      <img
        src={KOMPIS_MASCOT_SRC}
        alt={alt}
        className="h-auto w-[min(100%,220px)] max-w-[220px] object-contain sm:max-w-[180px] max-sm:max-w-[150px]"
      />
    </div>
  );
}
