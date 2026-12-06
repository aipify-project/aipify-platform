"use client";

import { useState } from "react";

type Labels = {
  fullName: string;
  email: string;
  company: string;
  submit: string;
  success: string;
  blocked: string;
  invalid: string;
  duplicate: string;
  retry: string;
};

type Props = {
  slug: string;
  labels: Labels;
  applyActivated: boolean;
};

export function PublicRecruitmentApplyForm({ slug, labels, applyActivated }: Props) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    if (!applyActivated) {
      setNotice(labels.blocked);
      return;
    }
    if (!fullName.trim() || !email.trim() || !email.includes("@")) {
      setNotice(labels.invalid);
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/sales-partner/recruitment/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug,
          fullName: fullName.trim(),
          email: email.trim(),
          companyName: companyName.trim(),
          honeypot,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        notice?: string;
        reason?: string;
      } | null;
      if (data?.notice === "public_recruitment_apply_not_activated") {
        setNotice(labels.blocked);
        return;
      }
      if (data?.reason === "duplicate_pending" || data?.reason === "idempotent_replay") {
        setNotice(labels.duplicate);
        return;
      }
      if (data?.ok && (data.persisted || data.reason === "ignored")) {
        setNotice(labels.success);
        setFullName("");
        setEmail("");
        setCompanyName("");
        return;
      }
      setNotice(labels.retry);
    } catch {
      setNotice(labels.retry);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="space-y-3 rounded-2xl border border-[color:var(--aipify-border)] bg-white px-4 py-5"
      noValidate
    >
      <input
        type="text"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        value={honeypot}
        onChange={(e) => setHoneypot(e.target.value)}
        className="pointer-events-none absolute left-[-9999px] h-0 w-0 opacity-0"
        name="_honeypot"
      />
      <label className="block space-y-1">
        <span className="text-sm font-medium">{labels.fullName}</span>
        <input
          required
          name="full_name"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">{labels.email}</span>
        <input
          required
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
        />
      </label>
      <label className="block space-y-1">
        <span className="text-sm font-medium">{labels.company}</span>
        <input
          name="company_name"
          autoComplete="organization"
          value={companyName}
          onChange={(e) => setCompanyName(e.target.value)}
          className="mt-1 w-full min-h-[48px] rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface,#fff)] px-4 py-3 text-sm"
        />
      </label>
      {notice ? (
        <p className="text-sm text-[color:var(--aipify-text-secondary)]">{notice}</p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#7950DF] px-4 text-sm font-semibold text-white disabled:opacity-50"
      >
        {labels.submit}
      </button>
    </form>
  );
}
