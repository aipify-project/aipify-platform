"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { buildClientAuthCallbackRedirectUrl } from "@/lib/auth/auth-redirect-urls";
import { PasswordMatchHint } from "@/components/auth/PasswordMatchHint";
import { passwordsConfirmReady } from "@/lib/auth/password-confirm";
import { resolvePostRegistrationContinueHref } from "@/lib/registration/post-registration-continue";
import { createClient } from "@/lib/supabase/client";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type FreeAccountRegisterLabels = {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  acceptTerms: string;
  termsLink: string;
  privacyLink: string;
  createAccount: string;
  hasAccount: string;
  signIn: string;
  checkEmail: string;
  continueWorkspace: string;
  match: string;
  mismatch: string;
  errors: {
    requiredFields: string;
    emailInvalid: string;
    passwordTooShort: string;
    passwordMismatch: string;
    termsRequired: string;
    emailAlreadyRegistered: string;
    rateLimit: string;
    generic: string;
  };
};

export function FreeAccountRegisterForm({
  labels,
}: {
  labels: FreeAccountRegisterLabels;
}) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (!fullName.trim() || !email.trim() || !password || !confirmPassword) {
      setError(labels.errors.requiredFields);
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError(labels.errors.emailInvalid);
      return;
    }
    if (password.length < 8) {
      setError(labels.errors.passwordTooShort);
      return;
    }
    if (password !== confirmPassword) {
      setError(labels.errors.passwordMismatch);
      return;
    }
    if (!termsAccepted) {
      setError(labels.errors.termsRequired);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const emailRedirectTo = buildClientAuthCallbackRedirectUrl("/app");
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            product_intent: "kompis_web",
          },
        },
      });

      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        if (msg.includes("rate limit")) {
          setError(labels.errors.rateLimit);
        } else if (msg.includes("already registered") || msg.includes("already exists")) {
          setError(labels.errors.emailAlreadyRegistered);
        } else {
          setError(labels.errors.generic);
        }
        return;
      }

      if (data.user?.identities?.length === 0) {
        setError(labels.errors.emailAlreadyRegistered);
        return;
      }

      if (data.session) {
        window.location.assign(
          resolvePostRegistrationContinueHref("/app", window.location.hostname),
        );
        return;
      }

      setSuccess(labels.checkEmail);
    } catch {
      setError(labels.errors.generic);
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100";

  return (
    <form onSubmit={(event) => void onSubmit(event)} className="space-y-5">
      {error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      ) : null}
      {success ? (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {success}
        </div>
      ) : null}

      <div>
        <label htmlFor="free-full-name" className="text-sm font-medium text-gray-800">
          {labels.fullName}
        </label>
        <input
          id="free-full-name"
          type="text"
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          className={inputClass}
          required
        />
      </div>
      <div>
        <label htmlFor="free-email" className="text-sm font-medium text-gray-800">
          {labels.email}
        </label>
        <input
          id="free-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
          required
        />
      </div>
      <div>
        <label htmlFor="free-password" className="text-sm font-medium text-gray-800">
          {labels.password}
        </label>
        <input
          id="free-password"
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
          required
        />
      </div>
      <div>
        <label htmlFor="free-confirm-password" className="text-sm font-medium text-gray-800">
          {labels.confirmPassword}
        </label>
        <input
          id="free-confirm-password"
          type="password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={inputClass}
          required
        />
        <PasswordMatchHint
          password={password}
          confirmPassword={confirmPassword}
          matchLabel={labels.match}
          mismatchLabel={labels.mismatch}
        />
      </div>

      <label className="flex items-start gap-3 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={termsAccepted}
          onChange={(e) => setTermsAccepted(e.target.checked)}
          className="mt-0.5 rounded border-gray-300 text-violet-600 focus:ring-violet-500"
          required
        />
        <span>
          {labels.acceptTerms}{" "}
          <Link href="/terms" className="font-semibold text-violet-600 hover:text-violet-700" target="_blank">
            {labels.termsLink}
          </Link>
          {" · "}
          <Link href="/privacy" className="font-semibold text-violet-600 hover:text-violet-700" target="_blank">
            {labels.privacyLink}
          </Link>
        </span>
      </label>

      <button
        type="submit"
        disabled={loading || Boolean(success) || !passwordsConfirmReady(password, confirmPassword)}
        className="w-full rounded-xl bg-[#7C3AED] px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {labels.createAccount}
      </button>

      <p className="text-center text-sm text-gray-600">
        {labels.hasAccount}{" "}
        <Link href="/login" className="font-semibold text-violet-600 hover:text-violet-700">
          {labels.signIn}
        </Link>
      </p>
      <p className="text-center text-sm text-gray-600">
        <Link href="/register/workspace" className="font-semibold text-violet-600 hover:text-violet-700">
          {labels.continueWorkspace}
        </Link>
      </p>
    </form>
  );
}
