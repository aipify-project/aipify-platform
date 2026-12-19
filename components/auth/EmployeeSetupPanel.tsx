"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AipifyLoader } from "@/components/ui/aipify-loader";

export type EmployeeSetupLabels = {
  continueCta: string;
  signIn: string;
  invalid: string;
  mismatch: string;
  pending: string;
  unavailable: string;
};

export function EmployeeSetupPanel({ labels }: { labels: EmployeeSetupLabels }) {
  const router = useRouter();
  const search = useSearchParams();
  const token = (search.get("token") ?? "").trim();
  const [message, setMessage] = useState(labels.pending);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!token) {
        setMessage(labels.invalid);
        setLoading(false);
        return;
      }
      try {
        const res = await fetch("/api/auth/employee-setup", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const body = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
        if (cancelled) return;
        if (res.status === 401) {
          router.replace(`/login?next=${encodeURIComponent(`/auth/setup?token=${token}`)}`);
          return;
        }
        if (body?.ok) {
          router.replace("/app");
          return;
        }
        if (body?.error === "email_mismatch") setMessage(labels.mismatch);
        else if (body?.error === "setup_not_activated" || body?.error === "setup_unavailable") {
          setMessage(labels.unavailable);
        } else setMessage(labels.invalid);
      } catch {
        if (!cancelled) setMessage(labels.unavailable);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [token, router, labels.invalid, labels.mismatch, labels.unavailable]);

  return (
    <div className="space-y-3">
      {loading ? (
        <div className="flex min-h-[96px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      ) : (
        <p className="text-sm text-slate-600">{message}</p>
      )}
    </div>
  );
}
