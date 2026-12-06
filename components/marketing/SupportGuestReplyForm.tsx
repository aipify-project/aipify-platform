"use client";

import { useEffect, useState, useTransition } from "react";

export type SupportGuestReplyFormLabels = {
  title: string;
  subtitle: string;
  ticketLabel: string;
  message: string;
  submit: string;
  submitting: string;
  success: string;
  errorGeneric: string;
  errorUnavailable: string;
  errorExpired: string;
  messageTooShort: string;
  noteSecureWeb: string;
};

type Props = {
  token: string;
  labels: SupportGuestReplyFormLabels;
};

export default function SupportGuestReplyForm({ token, labels }: Props) {
  const [message, setMessage] = useState("");
  const [ticketNumber, setTicketNumber] = useState<string | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable" | "expired" | "sent">(
    "loading",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/support/guest-reply/${encodeURIComponent(token)}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
        if (cancelled) return;
        if (!res.ok || !json || json.ok !== true) {
          const reason = typeof json?.reason === "string" ? json.reason : "unavailable";
          setStatus(reason === "expired" || reason === "revoked" ? "expired" : "unavailable");
          setError(
            reason === "expired" || reason === "revoked"
              ? labels.errorExpired
              : labels.errorUnavailable,
          );
          return;
        }
        setTicketNumber(typeof json.ticketNumber === "string" ? json.ticketNumber : "—");
        setStatus("ready");
      } catch {
        if (!cancelled) {
          setStatus("unavailable");
          setError(labels.errorUnavailable);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, labels.errorExpired, labels.errorUnavailable]);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (message.trim().length < 10) {
      setError(labels.messageTooShort);
      return;
    }
    setError(null);
    startTransition(() => {
      void (async () => {
        try {
          const res = await fetch(`/api/support/guest-reply/${encodeURIComponent(token)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify({
              body: message,
              idempotencyKey: `guest-web:${token}:${Date.now()}`,
            }),
          });
          const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
          if (!res.ok || !json || json.ok !== true) {
            const reason = typeof json?.reason === "string" ? json.reason : "error";
            setError(
              reason === "expired" || reason === "revoked"
                ? labels.errorExpired
                : reason === "core_not_applied"
                  ? labels.errorUnavailable
                  : labels.errorGeneric,
            );
            return;
          }
          setStatus("sent");
        } catch {
          setError(labels.errorGeneric);
        }
      })();
    });
  }

  if (status === "sent") {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-slate-900">{labels.success}</h1>
        <p className="text-sm text-slate-600">{labels.noteSecureWeb}</p>
      </div>
    );
  }

  if (status === "unavailable" || status === "expired") {
    return (
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold text-slate-900">{labels.title}</h1>
        <p className="text-sm text-slate-600" role="alert">
          {error ?? labels.errorUnavailable}
        </p>
        <p className="text-sm text-slate-500">{labels.noteSecureWeb}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">{labels.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{labels.subtitle}</p>
        {ticketNumber ? (
          <p className="mt-2 text-sm text-slate-700">
            {labels.ticketLabel}: <span className="font-medium">{ticketNumber}</span>
          </p>
        ) : null}
      </div>
      <label className="block space-y-1.5">
        <span className="text-sm font-medium text-slate-800">{labels.message}</span>
        <textarea
          required
          minLength={10}
          maxLength={8000}
          rows={8}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-violet-600 focus:outline-none focus:ring-2 focus:ring-violet-600/30"
          disabled={pending || status === "loading"}
        />
      </label>
      {error ? (
        <p className="text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || status !== "ready"}
        className="inline-flex h-10 items-center justify-center rounded-lg bg-[#7C3AED] px-4 text-sm font-medium text-white hover:bg-[#6D28D9] disabled:opacity-60"
      >
        {pending ? labels.submitting : labels.submit}
      </button>
      <p className="text-xs text-slate-500">{labels.noteSecureWeb}</p>
    </form>
  );
}
