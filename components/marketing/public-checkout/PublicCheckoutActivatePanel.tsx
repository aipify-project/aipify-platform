"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AipifyLoader } from "@/components/ui/aipify-loader";

export type PublicCheckoutActivateLabels = {
  title: string;
  pending: string;
  redeem: string;
  completeProfile: string;
  invalid: string;
  expired: string;
  closed: string;
  continueCta: string;
};

type Props = {
  token: string;
  purchaseRef: string;
  labels: PublicCheckoutActivateLabels;
};

export function PublicCheckoutActivatePanel({ token, purchaseRef, labels }: Props) {
  const [phase, setPhase] = useState<"loading" | "ready" | "done" | "error">("loading");
  const [message, setMessage] = useState(labels.pending);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const params = new URLSearchParams();
      if (purchaseRef) params.set("purchaseRef", purchaseRef);
      try {
        const res = await fetch(`/api/public-checkout/activation/status?${params.toString()}`, {
          cache: "no-store",
        });
        const body = (await res.json().catch(() => null)) as {
          paymentVerified?: boolean;
          status?: string;
          durableActivationStore?: string;
        } | null;
        if (cancelled) return;
        if (body?.durableActivationStore === "not_applied") {
          setPhase("error");
          setMessage(labels.closed);
          return;
        }
        if (!token) {
          setPhase("error");
          setMessage(labels.invalid);
          return;
        }
        if (body?.paymentVerified === true && body.durableActivationStore === "present") {
          setPhase("ready");
          setMessage(labels.pending);
          return;
        }
        setPhase("error");
        setMessage(labels.closed);
      } catch {
        if (!cancelled) {
          setPhase("error");
          setMessage(labels.closed);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [purchaseRef, token, labels.closed, labels.invalid, labels.pending]);

  async function redeem() {
    setBusy(true);
    try {
      const res = await fetch("/api/public-checkout/activation/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const body = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
        decision?: { requiresProfileCompletion?: boolean; mayEnterApp?: boolean };
      } | null;
      if (!res.ok || !body?.ok) {
        setPhase("error");
        setMessage(body?.error === "activation_token_expired" ? labels.expired : labels.invalid);
        return;
      }
      setPhase("done");
      setMessage(
        body.decision?.requiresProfileCompletion ? labels.completeProfile : labels.pending,
      );
    } catch {
      setPhase("error");
      setMessage(labels.closed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#F7F6F3] px-4 py-16 sm:px-6">
      <section className="mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">{labels.title}</h1>
        {phase === "loading" ? (
          <div className="flex min-h-[96px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        ) : (
          <p className="text-sm text-slate-600">{message}</p>
        )}
        {phase === "ready" ? (
          <button
            type="button"
            onClick={() => void redeem()}
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#7C3AED] px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {labels.redeem}
          </button>
        ) : null}
        {phase === "done" ? (
          <Link
            href="/register/workspace"
            className="inline-flex min-h-11 items-center justify-center rounded-[10px] bg-[#7C3AED] px-4 text-sm font-semibold text-white"
          >
            {labels.continueCta}
          </Link>
        ) : null}
      </section>
    </main>
  );
}
