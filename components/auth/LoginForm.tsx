"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { VerificationCodeInput } from "@/components/auth/VerificationCodeInput";
import { AipifyWebAppInstallAction } from "@/components/pwa/AipifyWebAppInstallAction";
import {
  normalizeSignInEmail,
  type PasswordSignInFailureCode,
} from "@/lib/auth/password-sign-in";
import {
  isPasswordlessAuthPrimaryPublic,
  PASSWORDLESS_OTP_LENGTH,
  PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
  type PasswordlessRequestFailure,
  type PasswordlessVerifyFailure,
} from "@/lib/auth/passwordless/client";
import { isCompleteVerificationCode } from "@/lib/auth/verification-code-input";
import { twoFactorRedirectPath, type TwoFactorStatus } from "@/lib/auth/two-factor";
import { isFetchNetworkError } from "@/lib/pwa/manifest-audit";
import type { PwaInstallLabels } from "@/lib/pwa/types";

type SignInAttemptResult =
  | { ok: true; destination: string }
  | { ok: false; error: PasswordSignInFailureCode; message?: string; networkError: boolean };

type LoginMode = "passwordless" | "password";
type PasswordlessStep = "email" | "code";

function mapSignInFailure(
  code: PasswordSignInFailureCode | undefined,
  labels: LoginFormProps["labels"],
): { message: string; networkError: boolean } {
  switch (code) {
    case "required_fields":
      return { message: labels.requiredFields, networkError: false };
    case "invalid_credentials":
      return { message: labels.invalidCredentials, networkError: false };
    case "email_not_confirmed":
      return { message: labels.emailNotConfirmed, networkError: false };
    case "session_expired":
      return { message: labels.sessionExpired, networkError: false };
    case "rate_limited":
      return { message: labels.rateLimited, networkError: true };
    case "network":
      return { message: labels.networkTitle, networkError: true };
    default:
      return { message: labels.generic, networkError: false };
  }
}

function mapPasswordlessRequestFailure(
  code: PasswordlessRequestFailure | undefined,
  labels: LoginFormProps["labels"],
  retryAfterSeconds?: number,
): { message: string; networkError: boolean } {
  switch (code) {
    case "required_fields":
      return { message: labels.emailRequired, networkError: false };
    case "cooldown":
      return {
        message: labels.passwordless.cooldown.replace(
          "{seconds}",
          String(Math.max(1, retryAfterSeconds ?? PASSWORDLESS_RESEND_COOLDOWN_SECONDS)),
        ),
        networkError: false,
      };
    case "rate_limited":
      return {
        message:
          typeof retryAfterSeconds === "number" && retryAfterSeconds > 0
            ? labels.passwordless.rateLimitedWait.replace(
                "{seconds}",
                String(retryAfterSeconds),
              )
            : labels.passwordless.rateLimited,
        networkError: false,
      };
    case "delivery_failed":
      return { message: labels.passwordless.deliveryFailed, networkError: false };
    case "network":
      return { message: labels.networkTitle, networkError: true };
    default:
      return { message: labels.generic, networkError: false };
  }
}

function mapPasswordlessVerifyFailure(
  code: PasswordlessVerifyFailure | undefined,
  labels: LoginFormProps["labels"],
  retryAfterSeconds?: number,
): { message: string; networkError: boolean } {
  switch (code) {
    case "required_fields":
      return { message: labels.passwordless.codeRequired, networkError: false };
    case "invalid_code":
      return { message: labels.passwordless.invalidCode, networkError: false };
    case "expired_code":
      return { message: labels.passwordless.expiredCode, networkError: false };
    case "email_not_confirmed":
      return { message: labels.emailNotConfirmed, networkError: false };
    case "session_expired":
      return { message: labels.sessionExpired, networkError: false };
    case "rate_limited":
      return {
        message:
          typeof retryAfterSeconds === "number" && retryAfterSeconds > 0
            ? labels.passwordless.rateLimitedWait.replace(
                "{seconds}",
                String(retryAfterSeconds),
              )
            : labels.passwordless.rateLimited,
        networkError: false,
      };
    case "network":
      return { message: labels.networkTitle, networkError: true };
    default:
      return { message: labels.generic, networkError: false };
  }
}

async function signInViaServerRoute(
  email: string,
  password: string,
  nextPath: string | null,
  portalIntent: string | null = null,
): Promise<SignInAttemptResult> {
  const signInResponse = await fetch("/api/auth/sign-in", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: normalizeSignInEmail(email),
      password,
      next: nextPath,
      ...(portalIntent ? { portal: portalIntent } : {}),
    }),
  });

  const signInPayload = (await signInResponse.json().catch(() => null)) as
    | {
        ok?: boolean;
        destination?: string;
        error?: PasswordSignInFailureCode;
        message?: string;
      }
    | null;

  if (signInResponse.ok && signInPayload?.ok && signInPayload.destination) {
    try {
      const { trackLogin } = await import("@/lib/product-analytics/track");
      trackLogin("password");
    } catch {
      // Analytics must never block sign-in.
    }
    return { ok: true, destination: signInPayload.destination };
  }

  return {
    ok: false,
    error: signInPayload?.error ?? "auth_failed",
    message: signInPayload?.message,
    networkError:
      isFetchNetworkError(signInPayload?.message ?? "") ||
      signInPayload?.error === "network" ||
      (!signInResponse.ok && signInResponse.status >= 500),
  };
}

async function completePostLogin(destination: string) {
  const { markPortalSessionActive, markTwoFactorPassed } = await import(
    "@/lib/auth/portal-session-bridge"
  );
  // Mark before navigation so APP shell does not flash a full-page loader on first paint.
  markPortalSessionActive();

  const statusRes = await fetch("/api/auth/2fa/status", { credentials: "same-origin" });
  if (statusRes.ok) {
    const status = (await statusRes.json()) as TwoFactorStatus;
    const gatePath = twoFactorRedirectPath(status, destination);
    if (gatePath) {
      window.location.assign(gatePath);
      return;
    }
    markTwoFactorPassed();
  } else {
    // Fail open to destination only for status transport errors — gate still re-checks.
    markTwoFactorPassed();
  }
  window.location.assign(destination);
}

type LoginFormProps = {
  labels: {
    email: string;
    password: string;
    signIn: string;
    forgotPassword: string;
    createAccount: string;
    noAccount: string;
    invalidCredentials: string;
    emailNotConfirmed: string;
    sessionExpired: string;
    rateLimited: string;
    requiredFields: string;
    emailRequired: string;
    generic: string;
    networkTitle: string;
    networkBody: string;
    networkTryAgain: string;
    networkStatus: string;
    networkSupport: string;
    trustSecurity: string;
    trustTwoFactor: string;
    passwordless: {
      welcomeBack: string;
      emailAddress: string;
      sendCode: string;
      enterCode: string;
      verifySignIn: string;
      sendNewCode: string;
      changeEmail: string;
      codeSentTo: string;
      expiryHint: string;
      usePasswordInstead: string;
      useCodeInstead: string;
      invalidCode: string;
      expiredCode: string;
      codeRequired: string;
      deliveryFailed: string;
      rateLimited: string;
      rateLimitedWait: string;
      cooldown: string;
      resendIn: string;
    };
    verificationCode: {
      groupLabel: string;
      digitLabel: string;
      incomplete: string;
    };
  };
  pwaLabels: PwaInstallLabels;
  hideRegisterLink?: boolean;
  postLoginNext?: string;
  /** When set (e.g. partner login), prefer /partners over customer APP home. */
  portalIntent?: string | null;
  showInstallLinks?: boolean;
};

export default function LoginForm({
  labels,
  pwaLabels,
  hideRegisterLink = false,
  postLoginNext,
  portalIntent = null,
  showInstallLinks = true,
}: LoginFormProps) {
  const searchParams = useSearchParams();
  const passwordlessPrimary = isPasswordlessAuthPrimaryPublic();
  const [mode, setMode] = useState<LoginMode>(
    passwordlessPrimary ? "passwordless" : "password",
  );
  const [step, setStep] = useState<PasswordlessStep>("email");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState<string | null>(null);
  const [expiresInMinutes, setExpiresInMinutes] = useState(10);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [networkError, setNetworkError] = useState(false);
  const [loading, setLoading] = useState(false);
  const requestInFlight = useRef(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  function resolveNextAndPortal() {
    const nextPath = postLoginNext ?? searchParams.get("next");
    const portal = portalIntent ?? searchParams.get("portal");
    return { nextPath, portal };
  }

  async function requestCode(e?: FormEvent) {
    e?.preventDefault();
    if (requestInFlight.current || loading || cooldown > 0) return;

    setError(null);
    setNetworkError(false);

    if (!email.trim()) {
      setError(labels.emailRequired);
      return;
    }

    requestInFlight.current = true;
    setLoading(true);
    try {
      const { nextPath, portal } = resolveNextAndPortal();
      const response = await fetch("/api/auth/passwordless/request", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizeSignInEmail(email),
          next: nextPath,
          ...(portal ? { portal } : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            accepted?: boolean;
            maskedEmail?: string;
            expiresInMinutes?: number;
            resendCooldownSeconds?: number;
            error?: PasswordlessRequestFailure;
            retryAfterSeconds?: number;
          }
        | null;

      if (response.ok && payload?.ok) {
        setMaskedEmail(payload.maskedEmail ?? null);
        setExpiresInMinutes(payload.expiresInMinutes ?? 10);
        setCooldown(
          payload.resendCooldownSeconds ?? PASSWORDLESS_RESEND_COOLDOWN_SECONDS,
        );
        setStep("code");
        setCode("");
        setError(null);
        return;
      }

      const retryAfter = payload?.retryAfterSeconds;
      const mapped = mapPasswordlessRequestFailure(payload?.error, labels, retryAfter);
      setNetworkError(mapped.networkError);
      setError(mapped.message);
      if (typeof retryAfter === "number" && retryAfter > 0) {
        setCooldown(retryAfter);
      } else if (payload?.error === "cooldown" || payload?.error === "rate_limited") {
        setCooldown(PASSWORDLESS_RESEND_COOLDOWN_SECONDS);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : labels.generic;
      setNetworkError(isFetchNetworkError(message));
      setError(isFetchNetworkError(message) ? labels.networkTitle : labels.generic);
    } finally {
      requestInFlight.current = false;
      setLoading(false);
    }
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNetworkError(false);

    const digits = code.replace(/\D/g, "");
    if (!isCompleteVerificationCode(digits)) {
      setError(
        digits.length === 0
          ? labels.passwordless.codeRequired
          : labels.verificationCode.incomplete,
      );
      return;
    }

    setLoading(true);
    try {
      const { nextPath, portal } = resolveNextAndPortal();
      const response = await fetch("/api/auth/passwordless/verify", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizeSignInEmail(email),
          token: digits,
          next: nextPath,
          ...(portal ? { portal } : {}),
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            destination?: string;
            error?: PasswordlessVerifyFailure;
            retryAfterSeconds?: number;
          }
        | null;

      if (response.ok && payload?.ok && payload.destination) {
        try {
          const { trackLogin } = await import("@/lib/product-analytics/track");
          trackLogin("passwordless_otp");
        } catch {
          // Analytics must never block sign-in.
        }
        await completePostLogin(payload.destination);
        return;
      }

      const retryAfter = payload?.retryAfterSeconds;
      const mapped = mapPasswordlessVerifyFailure(payload?.error, labels, retryAfter);
      setNetworkError(mapped.networkError);
      setError(mapped.message);
      if (typeof retryAfter === "number" && retryAfter > 0) {
        setCooldown(retryAfter);
      }
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : labels.generic;
      setNetworkError(isFetchNetworkError(message));
      setError(isFetchNetworkError(message) ? labels.networkTitle : labels.generic);
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setNetworkError(false);

    if (!email || !password) {
      setError(labels.requiredFields);
      return;
    }

    setLoading(true);

    try {
      const { nextPath, portal } = resolveNextAndPortal();
      const result = await signInViaServerRoute(email, password, nextPath, portal);

      if (!result.ok) {
        const mapped = mapSignInFailure(result.error, labels);
        setNetworkError(result.networkError || mapped.networkError);
        setError(mapped.message);
        return;
      }

      await completePostLogin(result.destination);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : labels.generic;
      setNetworkError(isFetchNetworkError(message));
      setError(isFetchNetworkError(message) ? labels.networkTitle : labels.generic);
    } finally {
      setLoading(false);
    }
  }

  function renderError() {
    if (!error) return null;
    return (
      <div
        role="alert"
        className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      >
        <p className="font-medium">{error}</p>
        {networkError ? (
          <div className="mt-2 space-y-2 text-red-800">
            <p>{labels.networkBody}</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                className="font-semibold text-violet-700 underline-offset-2 hover:underline"
              >
                {labels.networkTryAgain}
              </button>
              <a
                href="https://status.aipify.ai"
                className="font-semibold text-violet-700 underline-offset-2 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {labels.networkStatus}
              </a>
              <Link
                href="/contact"
                className="font-semibold text-violet-700 underline-offset-2 hover:underline"
              >
                {labels.networkSupport}
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  const inputClass =
    "mt-2 h-12 w-full rounded-xl border border-gray-200 bg-gray-50 px-4 text-sm text-gray-900 placeholder:text-gray-400 focus:border-violet-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-100";
  const buttonClass =
    "w-full rounded-xl bg-[#7C3AED] px-4 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6D28D9] disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div className="space-y-5">
      {mode === "passwordless" && step === "email" ? (
        <form onSubmit={requestCode} className="space-y-5">
          {renderError()}
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
              {labels.passwordless.emailAddress}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading || cooldown > 0}
            className={buttonClass}
          >
            {loading
              ? `${labels.passwordless.sendCode}…`
              : cooldown > 0
                ? labels.passwordless.resendIn.replace("{seconds}", String(cooldown))
                : labels.passwordless.sendCode}
          </button>
          <button
            type="button"
            className="w-full text-center text-sm font-medium text-violet-600 hover:text-violet-700"
            onClick={() => {
              setMode("password");
              setError(null);
              setNetworkError(false);
            }}
          >
            {labels.passwordless.usePasswordInstead}
          </button>
        </form>
      ) : null}

      {mode === "passwordless" && step === "code" ? (
        <form onSubmit={verifyCode} className="space-y-5">
          {renderError()}
          <div className="rounded-xl border border-violet-100 bg-violet-50/60 px-4 py-3 text-sm text-gray-700">
            <p>
              {labels.passwordless.codeSentTo}{" "}
              <span className="font-semibold text-gray-900">
                {maskedEmail ?? normalizeSignInEmail(email)}
              </span>
            </p>
            <p className="mt-1 text-xs text-gray-500">
              {labels.passwordless.expiryHint.replace(
                "{minutes}",
                String(expiresInMinutes),
              )}
            </p>
          </div>
          <div>
            <p id="otp-label" className="block text-sm font-medium text-gray-700">
              {labels.passwordless.enterCode}
            </p>
            <div className="mt-3">
              <VerificationCodeInput
                id="otp"
                value={code}
                onChange={setCode}
                autoFocus
                disabled={loading}
                hasError={Boolean(error) && !networkError}
                describedBy="otp-label otp-hint"
                labels={{
                  groupLabel: labels.verificationCode.groupLabel,
                  digitLabel: labels.verificationCode.digitLabel,
                }}
              />
            </div>
            <p id="otp-hint" className="sr-only">
              {labels.passwordless.enterCode}
            </p>
            {error && !networkError && code.length > 0 && code.length < PASSWORDLESS_OTP_LENGTH ? (
              <p className="mt-2 text-sm text-red-600" role="status">
                {labels.verificationCode.incomplete}
              </p>
            ) : null}
          </div>
          <button type="submit" disabled={loading} className={buttonClass}>
            {loading
              ? `${labels.passwordless.verifySignIn}…`
              : labels.passwordless.verifySignIn}
          </button>
          <div className="flex flex-col gap-2 text-center text-sm">
            <button
              type="button"
              disabled={loading || cooldown > 0}
              className="font-medium text-violet-600 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
              onClick={() => void requestCode()}
            >
              {cooldown > 0
                ? labels.passwordless.resendIn.replace("{seconds}", String(cooldown))
                : labels.passwordless.sendNewCode}
            </button>
            <button
              type="button"
              className="font-medium text-gray-600 hover:text-violet-700"
              onClick={() => {
                setStep("email");
                setCode("");
                setError(null);
              }}
            >
              {labels.passwordless.changeEmail}
            </button>
            <button
              type="button"
              className="font-medium text-violet-600 hover:text-violet-700"
              onClick={() => {
                setMode("password");
                setError(null);
              }}
            >
              {labels.passwordless.usePasswordInstead}
            </button>
          </div>
        </form>
      ) : null}

      {mode === "password" ? (
        <form onSubmit={handlePasswordSubmit} className="space-y-5">
          {renderError()}

          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700">
              {labels.email}
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700">
              {labels.password}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputClass}
              required
            />
          </div>

          <div className="flex justify-end">
            <Link
              href="/forgot-password"
              className="text-sm font-medium text-violet-600 hover:text-violet-700"
            >
              {labels.forgotPassword}
            </Link>
          </div>

          <button type="submit" disabled={loading} className={buttonClass}>
            {loading ? `${labels.signIn}…` : labels.signIn}
          </button>

          {passwordlessPrimary ? (
            <button
              type="button"
              className="w-full text-center text-sm font-medium text-violet-600 hover:text-violet-700"
              onClick={() => {
                setMode("passwordless");
                setStep("email");
                setError(null);
              }}
            >
              {labels.passwordless.useCodeInstead}
            </button>
          ) : null}
        </form>
      ) : null}

      <div className="space-y-1 text-center text-xs text-gray-500">
        <p>{labels.trustSecurity}</p>
        <p>{labels.trustTwoFactor}</p>
      </div>

      {!hideRegisterLink ? (
        <p className="text-center text-sm text-gray-600">
          {labels.noAccount}{" "}
          <Link
            href="/register"
            className="font-semibold text-violet-600 hover:text-violet-700"
          >
            {labels.createAccount}
          </Link>
        </p>
      ) : null}

      {showInstallLinks ? (
        <div className="border-t border-gray-100 pt-4 text-center">
          <AipifyWebAppInstallAction labels={pwaLabels} variant="compact" showGuideLink={false} />
          <Link
            href="/install"
            className="mt-2 inline-flex min-h-[44px] items-center text-xs font-medium text-gray-500 hover:text-violet-600"
          >
            {pwaLabels.learnMore}
          </Link>
        </div>
      ) : null}
    </div>
  );
}
