"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AipifyCompanionLauncherIcon } from "@/components/branding/AipifyCompanionLauncherIcon";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";
import { resolvePlatformKompisPageContext } from "@/lib/platform-kompis/page-context";
import {
  clearPlatformKompisChatSession,
  readPlatformKompisChatSession,
  writePlatformKompisChatSession,
  type PlatformKompisChatMessage,
} from "@/lib/platform-kompis/chat-session";

type PlatformKompisAssistantShellProps = {
  labels: PlatformKompisAssistantLabels;
  workspace: PlatformKompisWorkspace;
  locale: string;
  compact?: boolean;
  organizationKey?: string | null;
  programScopeId?: string | null;
};

export function PlatformKompisAssistantShell({
  labels,
  workspace,
  locale,
  compact = false,
  organizationKey = null,
  programScopeId = null,
}: PlatformKompisAssistantShellProps) {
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

  const send = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput("");
    setError(null);
    const userMessage: PlatformKompisChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };
    setMessages((prev) => [...prev, userMessage]);
    setSending(true);

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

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
        sources?: Array<{ id: string; label: string }>;
        error?: string;
      };
      if (!response.ok || !json.ok) {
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
        },
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError(labels.cancelled);
      } else {
        setError(labels.errorTitle);
      }
    } finally {
      setSending(false);
    }
  }, [input, sending, pathname, workspace, locale, labels]);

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

      {open ? (
        <div
          className={`fixed inset-y-0 right-0 z-40 flex flex-col border-l border-slate-200 bg-white shadow-xl ${
            expanded ? "w-full max-w-3xl" : "w-full max-w-md"
          }`}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-base font-semibold text-slate-900">
                {labels.title}
              </h2>
              <p className="truncate text-xs text-slate-500">
                {labels.pageContext}: {pageContext.pageId}
              </p>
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

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 ? (
              <p className="text-sm text-slate-600">{labels.emptyHint}</p>
            ) : null}
            {messages.map((message) => (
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
              </div>
            ))}
            {sending ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <AipifyLoader />
                <span className="sr-only">{labels.loading}</span>
              </div>
            ) : null}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>

          <form
            className="border-t border-slate-200 p-3"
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
      ) : null}
    </>
  );
}
