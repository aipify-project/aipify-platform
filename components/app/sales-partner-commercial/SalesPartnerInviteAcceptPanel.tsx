"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export type InviteAcceptLabels = {
  title: string;
  successBody: string;
  waitlistBody: string;
  duplicateBody: string;
  continueCta: string;
  blockedBody: string;
  errorExpired: string;
  errorRevoked: string;
  errorCapacity: string;
  errorInvalid: string;
  errorEmailMismatch: string;
  errorGeneric: string;
};

type AcceptPhase = "loading" | "success" | "waitlist" | "duplicate" | "error" | "blocked";

type Props = { labels: InviteAcceptLabels };

export function SalesPartnerInviteAcceptPanel({ labels }: Props) {
  const router = useRouter();
  const search = useSearchParams();
  const token = (search.get("token") ?? "").trim();
  const [phase, setPhase] = useState<AcceptPhase>("loading");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!token) {
        setPhase("error");
        setError("invalid_token");
        return;
      }
      try {
        const res = await fetch("/api/app/sales-partner/sellers/invite/accept", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const body = (await res.json().catch(() => null)) as {
          ok?: boolean;
          duplicate?: boolean;
          waitlisted?: boolean;
          membership_status?: string | null;
          error?: string;
          notice?: string;
        } | null;
        if (cancelled) return;
        if (res.status === 401) {
          router.replace(
            `/login?next=${encodeURIComponent(`/app/sales-partner/invite/accept?token=${token}`)}`,
          );
          return;
        }
        if (res.status === 423 || body?.notice === "seller_invite_writer_not_activated") {
          setPhase("blocked");
          setError(body?.error ?? "seller_invite_writer_not_activated");
          return;
        }
        if (!res.ok || !body?.ok) {
          setPhase("error");
          setError(body?.error ?? "accept_failed");
          return;
        }
        if (body.waitlisted === true || body.membership_status === "waitlist") {
          setPhase("waitlist");
          return;
        }
        setPhase(body.duplicate ? "duplicate" : "success");
      } catch {
        if (!cancelled) {
          setPhase("error");
          setError("accept_failed");
        }
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [token, router]);

  const errorCopy =
    error === "invitation_expired"
      ? labels.errorExpired
      : error === "invitation_revoked"
        ? labels.errorRevoked
        : error === "capacity_reached"
          ? labels.errorCapacity
          : error === "invitation_not_found" || error === "invalid_token"
            ? labels.errorInvalid
            : error === "email_mismatch"
              ? labels.errorEmailMismatch
              : labels.errorGeneric;

  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <section className={`${AppLayoutClasses.card} max-w-xl space-y-3`}>
        <h1 className="text-xl font-semibold">{labels.title}</h1>
        {phase === "loading" ? (
          <div className="flex min-h-[120px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        ) : null}
        {phase === "success" ? (
          <>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.successBody}</p>
            <Link
              href="/app/sales-partner/products"
              className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white"
            >
              {labels.continueCta}
            </Link>
          </>
        ) : null}
        {phase === "waitlist" ? (
          <>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.waitlistBody}</p>
            <Link
              href="/app/sales-partner"
              className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white"
            >
              {labels.continueCta}
            </Link>
          </>
        ) : null}
        {phase === "duplicate" ? (
          <>
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">{labels.duplicateBody}</p>
            <Link
              href="/app/sales-partner/products"
              className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white"
            >
              {labels.continueCta}
            </Link>
          </>
        ) : null}
        {phase === "blocked" ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
            {labels.blockedBody}
          </p>
        ) : null}
        {phase === "error" ? (
          <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="alert">
            {errorCopy}
          </p>
        ) : null}
      </section>
    </div>
  );
}
