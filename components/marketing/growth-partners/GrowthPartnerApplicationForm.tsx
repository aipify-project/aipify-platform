"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { PasswordMatchHint } from "@/components/auth/PasswordMatchHint";
import { AipifyHumanVerification, PublicFormHoneypot } from "@/components/ui/aipify-human-verification";
import {
  GROWTH_PARTNER_COUNTRY_OPTIONS,
  GROWTH_PARTNER_PHONE_COUNTRIES,
  buildSellerApplicationLoginUrl,
  buildSellerApplyReturnPath,
  dialForCountry,
  GP_SELLER_APPLY_DRAFT_FIELDS,
  GP_SELLER_APPLY_DRAFT_SESSION_KEY,
  parseGrowthPartnerSignupResult,
} from "@/lib/growth-partner-signup";
import { buildClientAuthCallbackRedirectUrl } from "@/lib/auth/auth-redirect-urls";
import { getPasswordStrength } from "@/lib/auth/registration/validation";
import { createClient } from "@/lib/supabase/client";
import { trackEvent } from "@/lib/marketing/analytics";
import { usePublicFormGuard } from "@/lib/public-forms/use-public-form-guard";
import {
  formatOnboardingThanks,
  GP_FORM_STARTED_AT_KEY,
  GP_SELLER_AUTH_STEP_TIMEOUT_MS,
  GP_SELLER_ONBOARDING_REDIRECT_WATCHDOG_MS,
  GP_SELLER_SIGNUP_FETCH_TIMEOUT_MS,
  isSellerSignupAuthError,
  resolveSellerOnboardingContinueHref,
  sellerApplicantFirstName,
  withTimeout,
} from "@/lib/growth-partner-signup/submit-auth";
import {
  decideSellerSignIn,
  decideSellerSignUp,
  shouldRetrySellerAuthFailure,
} from "@/lib/growth-partner-signup/seller-auth-errors";
import type { GrowthPartnerFormLabels } from "./types";
import type { HumanVerificationLabels } from "@/lib/system-notice/types";
import { SellerOnboardingPopup } from "./SellerOnboardingPopup";

const DRAFT_KEY = GP_SELLER_APPLY_DRAFT_SESSION_KEY;
const DRAFT_FIELDS = GP_SELLER_APPLY_DRAFT_FIELDS;
const DRAFT_FLAGS = [
  "registered_business",
  "certification_understood",
  "info_accurate",
  "terms_accepted",
] as const;

const CONTROL_CLASS =
  "mt-2 box-border h-12 w-full rounded-xl border border-aipify-border bg-aipify-surface px-4 text-sm leading-normal text-aipify-text placeholder:text-aipify-text-muted focus:border-aipify-companion focus:outline-none focus:ring-2 focus:ring-aipify-focus";
const INPUT_CLASS = `${CONTROL_CLASS} py-0`;
const SELECT_CLASS = `${CONTROL_CLASS} appearance-none bg-[length:16px_16px] bg-[right_14px_center] bg-no-repeat pr-11`;
const SELECT_CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23737B9A' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpolyline points='6 9 12 15 18 9'/%3E%3C/svg%3E\")";
const LABEL_CLASS = "block text-sm font-medium text-aipify-text-secondary";

type Props = {
  labels: GrowthPartnerFormLabels;
  verificationLabels: HumanVerificationLabels;
  /** Applicant UI locale — used for confirmation email language. */
  locale?: string;
  id?: string;
};

type Step = 1 | 2 | 3;

function defaultSellerCountry(locale: string): string {
  if (locale === "sv") return "SE";
  if (locale === "da") return "DK";
  if (locale === "no") return "NO";
  return "";
}

function defaultSellerDial(locale: string): string {
  if (locale === "sv") return "+46";
  if (locale === "da") return "+45";
  if (locale === "no") return "+47";
  return "";
}

type FieldErrors = Record<string, string>;

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export default function GrowthPartnerApplicationForm({
  labels,
  verificationLabels,
  locale = "en",
  id = "seller-application-form",
}: Props) {
  const [step, setStep] = useState<Step>(1);
  const [country, setCountry] = useState(() => defaultSellerCountry(locale));
  const [phoneDial, setPhoneDial] = useState(() => defaultSellerDial(locale));
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "success">("idle");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [referenceId, setReferenceId] = useState<string | null>(null);
  const [redirectPath, setRedirectPath] = useState("/app/sales-partner");
  const [passwordValue, setPasswordValue] = useState("");
  const [passwordConfirmValue, setPasswordConfirmValue] = useState("");
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [draftReady, setDraftReady] = useState(false);
  const [showSignInToContinue, setShowSignInToContinue] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingPhase, setOnboardingPhase] = useState<"request" | "received">("request");
  const [onboardingHeading, setOnboardingHeading] = useState(labels.onboardingThanksFallback);
  const submitLockRef = useRef(false);
  const signInContinueHref = buildSellerApplicationLoginUrl(locale);

  const {
    requireVerification,
    guardFields,
    onVerified,
    onVerificationReset,
    verificationRequired,
  } = usePublicFormGuard({ persistStartedAtKey: GP_FORM_STARTED_AT_KEY });

  const regHelper = labels.businessRegistrationHelpers[country] ?? labels.businessRegistrationHelper;
  const progressPct = step === 1 ? 33 : step === 2 ? 66 : 100;
  const passwordStrength = getPasswordStrength(passwordValue);
  const strengthLabel =
    labels.passwordStrength?.[passwordStrength] ??
    ({ weak: "Weak", fair: "Fair", good: "Good", strong: "Strong" } as const)[passwordStrength];

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const supabase = createClient();
        const { data } = await withTimeout(
          supabase.auth.getSession(),
          GP_SELLER_AUTH_STEP_TIMEOUT_MS,
          "session_timeout",
        );
        if (!cancelled && data.session?.user?.email) {
          setSignedInEmail(data.session.user.email.toLowerCase());
        }
      } catch {
        /* anonymous visitor */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const applyDraft = (draft: Record<string, unknown>) => {
      if (typeof draft.step === "number" && draft.step >= 1 && draft.step <= 3) {
        setStep(draft.step as Step);
      }
      if (typeof draft.country === "string" && draft.country) {
        setCountry(draft.country);
        setPhoneDial(typeof draft.phoneDial === "string" ? draft.phoneDial : dialForCountry(draft.country));
      }
      requestAnimationFrame(() => {
        const form = document.getElementById(id) as HTMLFormElement | null;
        if (!form) {
          if (!cancelled) setDraftReady(true);
          return;
        }
        for (const name of DRAFT_FIELDS) {
          const el = form.elements.namedItem(name);
          if (
            (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) &&
            typeof draft[name] === "string"
          ) {
            el.value = draft[name];
          }
        }
        for (const name of DRAFT_FLAGS) {
          const el = form.elements.namedItem(name);
          if (el instanceof HTMLInputElement) {
            el.checked = draft[name] === 1 || draft[name] === "1" || draft[name] === true;
          }
        }
        if (!cancelled) setDraftReady(true);
      });
    };

    (async () => {
      try {
        let raw = sessionStorage.getItem(DRAFT_KEY);
        if (!raw) {
          const res = await fetch("/api/marketing/growth-partner-apply-draft", {
            method: "GET",
            credentials: "same-origin",
          });
          if (res.ok) {
            const json = (await res.json()) as { draft?: Record<string, unknown> };
            if (json.draft) {
              raw = JSON.stringify(json.draft);
              sessionStorage.setItem(DRAFT_KEY, raw);
            }
          }
        }
        if (!raw) {
          if (!cancelled) setDraftReady(true);
          return;
        }
        applyDraft(JSON.parse(raw) as Record<string, unknown>);
      } catch {
        if (!cancelled) setDraftReady(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!signedInEmail) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/marketing/growth-partner-application-status", {
          credentials: "same-origin",
        });
        if (!res.ok || cancelled) return;
        const json = (await res.json()) as { exists?: boolean; continuePath?: string };
        if (json.exists) {
          setOnboardingOpen(false);
          window.location.assign(
            resolveSellerOnboardingContinueHref(
              json.continuePath ?? "/app/sales-partner",
              window.location.hostname,
              locale,
            ),
          );
        }
      } catch {
        /* stay on the form when status cannot be read */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [signedInEmail, locale]);

  useEffect(() => {
    if (!draftReady || !signedInEmail) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const resuming = params.get("resume") === "1" || window.location.hash === "#apply";
      if (!resuming) return;
      const raw = sessionStorage.getItem(DRAFT_KEY);
      const draft = raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
      const stepFromDraft =
        draft && typeof draft.step === "number" && draft.step >= 1 && draft.step <= 3
          ? (draft.step as Step)
          : null;
      if (stepFromDraft) {
        setStep(stepFromDraft);
      } else if (signedInEmail) {
        setStep(3);
      }
      const target = document.getElementById(id);
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch {
      /* ignore */
    }
  }, [draftReady, signedInEmail, id]);

  function buildDraftPayload(form: HTMLFormElement, nextStep: Step): Record<string, string | number> {
    const data = new FormData(form);
    const payload: Record<string, string | number> = {
      step: nextStep,
      country,
      phoneDial,
      locale,
    };
    for (const name of DRAFT_FIELDS) {
      payload[name] = String(data.get(name) ?? "");
    }
    for (const name of DRAFT_FLAGS) {
      payload[name] = data.get(name) === "on" ? 1 : 0;
    }
    return payload;
  }

  function persistDraft(form: HTMLFormElement, nextStep: Step) {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(buildDraftPayload(form, nextStep)));
    } catch {
      /* ignore quota / private mode */
    }
  }

  async function persistDraftForAuth(form: HTMLFormElement, nextStep: Step) {
    persistDraft(form, nextStep);
    try {
      await fetch("/api/marketing/growth-partner-apply-draft", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildDraftPayload(form, nextStep)),
      });
    } catch {
      /* same-origin sessionStorage still holds the draft */
    }
  }

  function clearDraft() {
    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
    void fetch("/api/marketing/growth-partner-apply-draft", {
      method: "DELETE",
      credentials: "same-origin",
    }).catch(() => undefined);
  }

  function flagSignInRequired(form: HTMLFormElement) {
    void persistDraftForAuth(form, step);
    setShowSignInToContinue(true);
  }

  async function continueToSignIn(form: HTMLFormElement | null) {
    if (form) await persistDraftForAuth(form, step);
    window.location.assign(signInContinueHref);
  }

  function onCountryChange(next: string) {
    setCountry(next);
    if (next) setPhoneDial(dialForCountry(next));
  }

  function clearFieldError(name: string) {
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function validateStep(form: HTMLFormElement, currentStep: Step): FieldErrors {
    const data = new FormData(form);
    const errors: FieldErrors = {};

    if (currentStep === 1) {
      if (!String(data.get("full_name") ?? "").trim()) errors.full_name = labels.errorRequired;
      if (!String(data.get("email") ?? "").trim()) errors.email = labels.errorRequired;
      if (!String(data.get("phone_number") ?? "").trim()) errors.phone_number = labels.errorRequired;
      if (!phoneDial) errors.phone_number = labels.errorRequired;
      if (!country) errors.country = labels.errorRequired;
    }

    if (currentStep === 2) {
      if (!String(data.get("company_name") ?? "").trim()) errors.company_name = labels.errorRequired;
      if (!String(data.get("address") ?? "").trim()) errors.address = labels.errorRequired;
    }

    if (currentStep === 3) {
      if (!signedInEmail) {
        const password = String(data.get("password") ?? "");
        const passwordConfirm = String(data.get("password_confirm") ?? "");
        if (password.length < 8 || password !== passwordConfirm) {
          errors.password = labels.errorPasswordMismatch;
        }
      }
      if (data.get("registered_business") !== "on") errors.registered_business = labels.errorRequired;
      if (data.get("certification_understood") !== "on") errors.certification_understood = labels.errorRequired;
      if (data.get("info_accurate") !== "on") errors.info_accurate = labels.errorRequired;
      if (data.get("terms_accepted") !== "on") errors.terms_accepted = labels.errorRequired;
    }

    return errors;
  }

  function handleContinue(form: HTMLFormElement) {
    const errors = validateStep(form, step);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    const next = (step < 3 ? ((step + 1) as Step) : step);
    persistDraft(form, next);
    setStep(next);
  }

  async function resolveBrowserSessionUser() {
    const supabase = createClient();
    const { data } = await withTimeout(
      supabase.auth.getSession(),
      GP_SELLER_AUTH_STEP_TIMEOUT_MS,
      "session_timeout",
    );
    return data.session?.user ?? null;
  }

  async function waitForBrowserSessionUser() {
    const deadline = Date.now() + GP_SELLER_AUTH_STEP_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const user = await resolveBrowserSessionUser();
      if (user) return user;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    return null;
  }

  async function postSellerSignup(body: Record<string, unknown>) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), GP_SELLER_SIGNUP_FETCH_TIMEOUT_MS);
    try {
      return await fetch("/api/marketing/growth-partner-signup", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
  }

  function clearFormStartedAt() {
    try {
      sessionStorage.removeItem(GP_FORM_STARTED_AT_KEY);
    } catch {
      /* ignore */
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitLockRef.current || status === "loading") return;
    const form = e.currentTarget;
    const errors = validateStep(form, 3);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;
    if (!requireVerification()) return;

    submitLockRef.current = true;
    setStatus("loading");
    setError(null);
    setShowSignInToContinue(false);
    if (signedInEmail) {
      try {
        const existing = await fetch("/api/marketing/growth-partner-application-status", {
          credentials: "same-origin",
        });
        if (existing.ok) {
          const json = (await existing.json()) as { exists?: boolean; continuePath?: string };
          if (json.exists) {
            setOnboardingOpen(false);
            window.location.assign(
              resolveSellerOnboardingContinueHref(
                json.continuePath ?? "/app/sales-partner",
                window.location.hostname,
                locale,
              ),
            );
            return;
          }
        }
      } catch {
        /* continue to submit only when status cannot be read */
      }
    }
    const firstName = sellerApplicantFirstName(String(new FormData(form).get("full_name") ?? ""));
    setOnboardingHeading(
      formatOnboardingThanks(labels.onboardingThanks, labels.onboardingThanksFallback, firstName),
    );
    setOnboardingPhase("request");

    const data = new FormData(form);
    const password = String(data.get("password") ?? "");
    const passwordConfirm = String(data.get("password_confirm") ?? "");
    const email = String(data.get("email") ?? "").trim().toLowerCase();

    if (!signedInEmail && (password.length < 8 || password !== passwordConfirm)) {
      submitLockRef.current = false;
      setOnboardingOpen(false);
      setStatus("error");
      setError(labels.errorPasswordMismatch);
      return;
    }

    const payload = {
      full_name: String(data.get("full_name") ?? "").trim(),
      company_name: String(data.get("company_name") ?? "").trim(),
      business_registration_number: String(data.get("business_registration_number") ?? "").trim(),
      country,
      address: String(data.get("address") ?? "").trim(),
      phone_country_code: phoneDial,
      phone_number: String(data.get("phone_number") ?? "").trim(),
      email,
      website: String(data.get("website") ?? "").trim(),
      market: String(data.get("market") ?? "").trim(),
      professional_role: String(data.get("professional_role") ?? "").trim(),
      sales_background: String(data.get("sales_background") ?? "").trim(),
      experience: String(data.get("sales_background") ?? "").trim(),
      gender: String(data.get("gender") ?? "").trim(),
      registered_business_confirmed: data.get("registered_business") === "on",
      certification_understood: data.get("certification_understood") === "on",
      info_accurate_confirmed: data.get("info_accurate") === "on",
      terms_accepted: data.get("terms_accepted") === "on",
    };

    try {
      const supabase = createClient();
      const existingUser = await resolveBrowserSessionUser();
      const existingEmail = existingUser?.email?.toLowerCase() ?? null;

      if (existingUser) {
        if (existingEmail && existingEmail !== email) {
          flagSignInRequired(form);
          throw new Error(labels.errorSignInRequired);
        }
      } else if (signedInEmail) {
        // The page showed a signed-in reuse path, but the cookie session is gone.
        // Never retry with the hidden reuse placeholder password.
        flagSignInRequired(form);
        throw new Error(labels.errorSignInRequired);
      } else {
        let signInResult = await withTimeout(
          supabase.auth.signInWithPassword({
            email,
            password,
          }),
          GP_SELLER_AUTH_STEP_TIMEOUT_MS,
          "signin_timeout",
        );
        if (signInResult.error && shouldRetrySellerAuthFailure(signInResult.error)) {
          await new Promise((resolve) => setTimeout(resolve, 800));
          signInResult = await withTimeout(
            supabase.auth.signInWithPassword({
              email,
              password,
            }),
            GP_SELLER_AUTH_STEP_TIMEOUT_MS,
            "signin_timeout",
          );
        }
        const { data: signInData, error: signInError } = signInResult;
        if (signInError) {
          const signInDecision = decideSellerSignIn(signInError);
          if (signInDecision.action === "confirm_email") {
            throw new Error(labels.errorEmailConfirmRequired);
          }
          if (signInDecision.action === "signup") {
            let signUpResult = await withTimeout(
              supabase.auth.signUp({
                email,
                password,
                options: {
                  emailRedirectTo: buildClientAuthCallbackRedirectUrl(
                    buildSellerApplyReturnPath(locale),
                  ),
                  data: { full_name: payload.full_name, product_intent: "growth_partner" },
                },
              }),
              GP_SELLER_AUTH_STEP_TIMEOUT_MS,
              "signup_timeout",
            );
            if (signUpResult.error && shouldRetrySellerAuthFailure(signUpResult.error)) {
              await new Promise((resolve) => setTimeout(resolve, 800));
              signUpResult = await withTimeout(
                supabase.auth.signUp({
                  email,
                  password,
                  options: {
                    emailRedirectTo: buildClientAuthCallbackRedirectUrl(
                      buildSellerApplyReturnPath(locale),
                    ),
                    data: { full_name: payload.full_name, product_intent: "growth_partner" },
                  },
                }),
                GP_SELLER_AUTH_STEP_TIMEOUT_MS,
                "signup_timeout",
              );
            }
            const { data: signUpData, error: signUpError } = signUpResult;
            const signUpDecision = decideSellerSignUp({
              error: signUpError,
              hasSession: Boolean(signUpData?.session),
            });
            if (signUpDecision.action === "existing_account") {
              flagSignInRequired(form);
              throw new Error(labels.errorExistingAccount);
            }
            if (signUpDecision.action === "retryable_failure") {
              throw new Error(labels.errorGeneric);
            }
            if (signUpDecision.action === "confirm_email") {
              // Email confirmation required — keep the application draft for return.
              await persistDraftForAuth(form, 3);
              setOnboardingOpen(false);
              setStatus("error");
              setError(labels.errorEmailConfirmRequired);
              submitLockRef.current = false;
              return;
            }
          } else {
            // Transport, restart, rate-limit, and unknown Auth failures are not proof of an existing account.
            throw new Error(labels.errorGeneric);
          }
        } else if (!signInData.session) {
          flagSignInRequired(form);
          throw new Error(labels.errorSignInRequired);
        }

        const confirmed = await waitForBrowserSessionUser();
        if (!confirmed) {
          flagSignInRequired(form);
          throw new Error(labels.errorSignInRequired);
        }
      }

      const signupBody = guardFields(email, {
        ...payload,
        preferred_locale: locale,
        _honeypot: data.get("_honeypot"),
      });
      setOnboardingOpen(true);
      let res = await postSellerSignup(signupBody);
      if (res.status === 401) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        res = await postSellerSignup(signupBody);
      }
      const json = await res.json();
      const result = parseGrowthPartnerSignupResult(json);
      if (res.status === 401 || result.error === "Authentication required") {
        flagSignInRequired(form);
        throw new Error(labels.errorSignInRequired);
      }
      if (!res.ok || !result.ok) {
        const rawError = result.error ?? "";
        const looksTechnical =
          /operator does not exist|Postgres|SQLSTATE|42883|23505|PGRST|duplicate key|unique constraint|customers_email_lower_uidx/i.test(
            rawError,
          );
        throw new Error(looksTechnical || !rawError ? labels.errorGeneric : rawError);
      }

      const raw = asRecord(json);
      const applicationReference =
        typeof raw.application_reference === "string" && raw.application_reference.trim()
          ? raw.application_reference.trim()
          : null;
      // Never show raw UUIDs to applicants — fall back to omitting the reference line.
      const looksLikeUuid =
        !!applicationReference &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(applicationReference);
      const nextPath = result.redirectPath ?? "/app/sales-partner";
      setReferenceId(looksLikeUuid ? null : applicationReference);
      setRedirectPath(nextPath);
      clearDraft();
      clearFormStartedAt();
      setStatus("success");
      const alreadySubmitted = raw.idempotent === true;
      if (!alreadySubmitted) {
        setOnboardingPhase("received");
        trackEvent("growth_partner_signup", { country });
      } else {
        setOnboardingOpen(false);
      }
      setOnboardingOpen(false);
      window.location.assign(
        resolveSellerOnboardingContinueHref(nextPath, window.location.hostname, locale),
      );
      window.setTimeout(() => {
        setOnboardingOpen(false);
      }, GP_SELLER_ONBOARDING_REDIRECT_WATCHDOG_MS);
    } catch (err) {
      setOnboardingOpen(false);
      setStatus("error");
      const message = err instanceof Error ? err.message : labels.errorGeneric;
      const aborted = err instanceof DOMException && err.name === "AbortError";
      const timedOut = message.endsWith("_timeout") || aborted;
      const looksTechnical =
        /operator does not exist|Postgres|SQLSTATE|42883|23505|PGRST|duplicate key|unique constraint|customers_email_lower_uidx/i.test(
          message,
        );
      if (isSellerSignupAuthError(message) || message === labels.errorSignInRequired) {
        flagSignInRequired(form);
        setError(labels.errorSignInRequired);
      } else if (timedOut) {
        setError(labels.errorGeneric);
      } else {
        setError(looksTechnical ? labels.errorGeneric : message);
      }
      // Keep draft + form values so the applicant can retry safely after a transient/Core failure.
      persistDraft(form, step);
      submitLockRef.current = false;
    } finally {
      setStatus((s) => (s === "loading" ? "idle" : s));
    }
  }

  const onboardingPopup = (
    <SellerOnboardingPopup
      open={onboardingOpen}
      heading={onboardingHeading}
      setup={onboardingPhase === "received" ? labels.onboardingSetup : labels.onboardingRequest}
      kompis={onboardingPhase === "received" ? labels.onboardingKompis : labels.onboardingRequestKompis}
      received={onboardingPhase === "received" ? labels.onboardingReceived : undefined}
      progressLabel={
        onboardingPhase === "received" ? labels.onboardingProgressLabel : labels.submitting
      }
      mascotAlt={labels.onboardingMascotAlt}
    />
  );

  if (status === "success") {
    return (
      <>
      {onboardingPopup}
      <div id={id} className="rounded-[20px] border border-aipify-border bg-aipify-surface p-6 shadow-lg sm:rounded-3xl sm:p-8">
        <div className="text-center">
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-2xl text-emerald-600"
            aria-hidden="true"
          >
            ✓
          </div>
          <h2 className="mt-5 text-xl font-bold text-aipify-text">{labels.successTitle}</h2>
          <p className="mt-3 text-sm leading-relaxed text-aipify-text-secondary">{labels.successBody}</p>
          {referenceId ? (
            <p className="mt-4 text-sm text-aipify-text-secondary">
              <span className="font-medium text-aipify-text">{labels.successReferenceLabel}:</span>{" "}
              <span className="font-mono text-xs">{referenceId}</span>
            </p>
          ) : null}
        </div>

        <div className="mt-8 rounded-2xl border border-aipify-border bg-aipify-surface-muted/60 p-5">
          <h3 className="text-sm font-semibold text-aipify-text">{labels.successNextStepsTitle}</h3>
          <ol className="mt-3 space-y-2">
            {labels.successNextSteps.map((item) => (
              <li key={item} className="flex gap-2 text-sm text-aipify-text-secondary">
                <span className="text-aipify-companion" aria-hidden="true">•</span>
                {item}
              </li>
            ))}
          </ol>
        </div>

        <p className="mt-6 text-sm text-aipify-text-secondary">{labels.successContact}</p>

        <Link
          href={resolveSellerOnboardingContinueHref(
            redirectPath,
            typeof window !== "undefined" ? window.location.hostname : null,
          )}
          className="mt-6 flex w-full items-center justify-center rounded-xl bg-[#7C3AED] px-6 py-4 text-base font-semibold !text-white shadow-sm transition hover:bg-[#6D28D9]"
        >
          {labels.successPortalCta}
        </Link>
      </div>
      </>
    );
  }

  return (
    <>
    {onboardingPopup}
    <form
      id={id}
      onSubmit={step === 3 ? handleSubmit : (e) => { e.preventDefault(); handleContinue(e.currentTarget); }}
      className="rounded-[20px] border border-aipify-border bg-aipify-surface p-6 shadow-lg sm:rounded-3xl sm:p-8"
      noValidate
      data-draft-ready={draftReady ? "true" : "false"}
    >
      <PublicFormHoneypot />
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-bold text-aipify-text">{labels.title}</h2>
        <span className="text-xs font-semibold uppercase tracking-wide text-aipify-text-muted">
          {labels.stepCounter.replace("{current}", String(step)).replace("{total}", "3")}
        </span>
      </div>
      {labels.intro ? (
        <p className="mt-3 text-sm leading-relaxed text-aipify-text-secondary">{labels.intro}</p>
      ) : null}

      <div className="mt-4" role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-1.5 w-full rounded-full bg-aipify-surface-muted">
          <div
            className="h-1.5 rounded-full bg-aipify-companion transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-xs text-aipify-text-muted">
          <span>{labels.stepAbout}</span>
          <span>{labels.stepBusiness}</span>
          <span>{labels.stepAccount}</span>
        </div>
      </div>

      {signedInEmail ? (
        <p className="mt-4 rounded-xl border border-aipify-border bg-aipify-surface-muted/60 px-4 py-3 text-sm text-aipify-text-secondary" role="status">
          {labels.signedInHint}
        </p>
      ) : labels.signedOutHint ? (
        <p className="mt-4 rounded-xl border border-aipify-border bg-aipify-surface-muted/60 px-4 py-3 text-sm text-aipify-text-secondary" role="note">
          {labels.signedOutHint}{" "}
          <a
            href={signInContinueHref}
            className="font-medium text-aipify-companion hover:underline"
            onClick={(event) => {
              event.preventDefault();
              const form = document.getElementById(id) as HTMLFormElement | null;
              void continueToSignIn(form);
            }}
          >
            {labels.signInToContinueCta}
          </a>
        </p>
      ) : null}

      <div className={step === 1 ? "mt-6 space-y-5" : "hidden"} aria-hidden={step !== 1}>
          <div>
            <label htmlFor="gp-full-name" className={LABEL_CLASS}>{labels.fullName}</label>
            <input
              id="gp-full-name"
              name="full_name"
              required
              className={INPUT_CLASS}
              autoComplete="name"
              aria-describedby={fieldErrors.full_name ? "gp-full-name-error" : undefined}
              onChange={() => clearFieldError("full_name")}
            />
            {fieldErrors.full_name ? (
              <p id="gp-full-name-error" className="mt-1.5 text-xs text-amber-800" role="alert">{fieldErrors.full_name}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="gp-email" className={LABEL_CLASS}>{labels.email}</label>
            <input
              id="gp-email"
              name="email"
              required
              type="email"
              className={INPUT_CLASS}
              autoComplete="email"
              defaultValue={signedInEmail ?? undefined}
              readOnly={Boolean(signedInEmail)}
              aria-describedby={fieldErrors.email ? "gp-email-error" : undefined}
              onChange={() => clearFieldError("email")}
            />
            {fieldErrors.email ? (
              <p id="gp-email-error" className="mt-1.5 text-xs text-amber-800" role="alert">{fieldErrors.email}</p>
            ) : null}
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="gp-dial" className={LABEL_CLASS}>{labels.phoneCountryCode}</label>
              <select
                id="gp-dial"
                value={phoneDial}
                onChange={(e) => setPhoneDial(e.target.value)}
                className={SELECT_CLASS}
                style={{ backgroundImage: SELECT_CHEVRON }}
              >
                <option value="" className="bg-aipify-canvas">
                  {labels.phoneCountryCode}
                </option>
                {GROWTH_PARTNER_PHONE_COUNTRIES.map((c) => (
                  <option key={c.dial} value={c.dial} className="bg-aipify-canvas">
                    {c.flag} {c.dial}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="gp-phone" className={LABEL_CLASS}>{labels.phoneNumber}</label>
              <input
                id="gp-phone"
                name="phone_number"
                required
                type="tel"
                className={INPUT_CLASS}
                autoComplete="tel-national"
                aria-describedby={fieldErrors.phone_number ? "gp-phone-error" : undefined}
                onChange={() => clearFieldError("phone_number")}
              />
              {fieldErrors.phone_number ? (
                <p id="gp-phone-error" className="mt-1.5 text-xs text-amber-800" role="alert">{fieldErrors.phone_number}</p>
              ) : null}
            </div>
          </div>
          <div>
            <label htmlFor="gp-country" className={LABEL_CLASS}>{labels.country}</label>
            <select
              id="gp-country"
              name="country"
              value={country}
              onChange={(e) => onCountryChange(e.target.value)}
              className={SELECT_CLASS}
              style={{ backgroundImage: SELECT_CHEVRON }}
            >
              <option value="" className="bg-aipify-canvas">
                {labels.country}
              </option>
              {GROWTH_PARTNER_COUNTRY_OPTIONS.map((c) => (
                <option key={c.code} value={c.code} className="bg-aipify-canvas">
                  {labels.countryOptions[c.code] ?? c.code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gp-role" className={LABEL_CLASS}>
              {labels.professionalRole}{" "}
              <span className="font-normal text-aipify-text-muted">({labels.professionalRoleOptional})</span>
            </label>
            <input id="gp-role" name="professional_role" className={INPUT_CLASS} autoComplete="organization-title" />
          </div>
      </div>

      <div className={step === 2 ? "mt-6 space-y-5" : "hidden"} aria-hidden={step !== 2}>
          <div>
            <label htmlFor="gp-company" className={LABEL_CLASS}>{labels.companyName}</label>
            <input
              id="gp-company"
              name="company_name"
              required
              className={INPUT_CLASS}
              autoComplete="organization"
              aria-describedby={fieldErrors.company_name ? "gp-company-error" : undefined}
              onChange={() => clearFieldError("company_name")}
            />
            {fieldErrors.company_name ? (
              <p id="gp-company-error" className="mt-1.5 text-xs text-amber-800" role="alert">{fieldErrors.company_name}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="gp-reg" className={LABEL_CLASS}>{labels.businessRegistrationNumber}</label>
            <input id="gp-reg" name="business_registration_number" className={INPUT_CLASS} />
            <p className="mt-1.5 text-xs text-aipify-text-muted">{regHelper}</p>
          </div>
          <div>
            <label htmlFor="gp-address" className={LABEL_CLASS}>{labels.address}</label>
            <input
              id="gp-address"
              name="address"
              required
              className={INPUT_CLASS}
              autoComplete="street-address"
              aria-describedby={fieldErrors.address ? "gp-address-error" : undefined}
              onChange={() => clearFieldError("address")}
            />
            {fieldErrors.address ? (
              <p id="gp-address-error" className="mt-1.5 text-xs text-amber-800" role="alert">{fieldErrors.address}</p>
            ) : null}
          </div>
          <div>
            <label htmlFor="gp-website" className={LABEL_CLASS}>
              {labels.website}{" "}
              <span className="font-normal text-aipify-text-muted">({labels.websiteOptional})</span>
            </label>
            <input id="gp-website" name="website" type="url" className={INPUT_CLASS} autoComplete="url" />
          </div>
          <div>
            <label htmlFor="gp-market" className={LABEL_CLASS}>
              {labels.market}{" "}
              <span className="font-normal text-aipify-text-muted">({labels.marketOptional})</span>
            </label>
            <input id="gp-market" name="market" className={INPUT_CLASS} />
          </div>
          <div>
            <label htmlFor="gp-sales-background" className={LABEL_CLASS}>
              {labels.salesBackground}{" "}
              <span className="font-normal text-aipify-text-muted">({labels.salesBackgroundOptional})</span>
            </label>
            <textarea
              id="gp-sales-background"
              name="sales_background"
              rows={4}
              maxLength={2000}
              className={`${INPUT_CLASS} h-auto py-3`}
              aria-describedby="gp-sales-background-help"
            />
            <p id="gp-sales-background-help" className="mt-1.5 text-xs text-aipify-text-muted">
              {labels.salesBackgroundHelp}
            </p>
          </div>
          <div>
            <label htmlFor="gp-gender" className={LABEL_CLASS}>
              {labels.gender}{" "}
              <span className="font-normal text-aipify-text-muted">({labels.genderOptional})</span>
            </label>
            <select id="gp-gender" name="gender" className={SELECT_CLASS} defaultValue="" style={{ backgroundImage: SELECT_CHEVRON }}>
              <option value="">{labels.genderNone}</option>
              <option value="female">{labels.genderFemale}</option>
              <option value="male">{labels.genderMale}</option>
              <option value="other">{labels.genderOther}</option>
              <option value="prefer_not_to_say">{labels.genderPreferNot}</option>
            </select>
            <p className="mt-1.5 text-xs text-aipify-text-muted">{labels.genderUseNote}</p>
          </div>
      </div>

      <div className={step === 3 ? "mt-6 space-y-5" : "hidden"} aria-hidden={step !== 3}>
          {!signedInEmail ? (
            <div className="space-y-3">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="gp-password" className={LABEL_CLASS}>{labels.password}</label>
                  <input
                    id="gp-password"
                    name="password"
                    required
                    type="password"
                    minLength={8}
                    className={INPUT_CLASS}
                    autoComplete="new-password"
                    value={passwordValue}
                    aria-describedby={fieldErrors.password ? "gp-password-error" : "gp-password-strength"}
                    onChange={(e) => {
                      setPasswordValue(e.target.value);
                      clearFieldError("password");
                    }}
                  />
                  {passwordValue ? (
                    <p id="gp-password-strength" className="mt-1.5 text-xs text-aipify-text-muted" role="status">
                      {strengthLabel}
                    </p>
                  ) : null}
                </div>
                <div>
                  <label htmlFor="gp-password-confirm" className={LABEL_CLASS}>{labels.passwordConfirm}</label>
                  <input
                    id="gp-password-confirm"
                    name="password_confirm"
                    required
                    type="password"
                    minLength={8}
                    className={INPUT_CLASS}
                    autoComplete="new-password"
                    value={passwordConfirmValue}
                    onChange={(e) => setPasswordConfirmValue(e.target.value)}
                  />
                  <PasswordMatchHint
                    password={passwordValue}
                    confirmPassword={passwordConfirmValue}
                    matchLabel={labels.passwordStrength?.match ?? "Passwords match"}
                    mismatchLabel={labels.passwordStrength?.mismatch ?? labels.errorPasswordMismatch}
                  />
                </div>
              </div>
              {fieldErrors.password ? (
                <p id="gp-password-error" className="text-xs text-amber-800" role="alert">{fieldErrors.password}</p>
              ) : null}
            </div>
          ) : (
            <>
              <input type="hidden" name="password" value="signed-in-reuse" />
              <input type="hidden" name="password_confirm" value="signed-in-reuse" />
            </>
          )}

          <div className="space-y-3 border-t border-aipify-border pt-5">
            <label className="flex gap-3 text-sm text-aipify-text-secondary">
              <input name="registered_business" type="checkbox" required className="mt-1 rounded border-aipify-border text-aipify-companion" />
              <span>{labels.checkboxRegisteredBusiness}</span>
            </label>
            <label className="flex gap-3 text-sm text-aipify-text-secondary">
              <input name="certification_understood" type="checkbox" required className="mt-1 rounded border-aipify-border text-aipify-companion" />
              <span>{labels.checkboxCertification}</span>
            </label>
            <label className="flex gap-3 text-sm text-aipify-text-secondary">
              <input name="info_accurate" type="checkbox" required className="mt-1 rounded border-aipify-border text-aipify-companion" />
              <span>{labels.checkboxInfoAccurate}</span>
            </label>
            <label className="flex gap-3 text-sm text-aipify-text-secondary">
              <input name="terms_accepted" type="checkbox" required className="mt-1 rounded border-aipify-border text-aipify-companion" />
              <span>
                {labels.checkboxTerms}{" "}
                <Link href="/growth-partner-terms" className="font-medium text-aipify-companion hover:underline" target="_blank">
                  {labels.termsLinkLabel}
                </Link>
              </span>
            </label>
          </div>

          <AipifyHumanVerification
            labels={verificationLabels}
            variant="light"
            compact
            onVerified={onVerified}
            onReset={onVerificationReset}
          />

          {verificationRequired ? (
            <p className="text-sm text-amber-800" role="alert">{verificationLabels.required}</p>
          ) : null}
      </div>

      {error ? <p className="mt-4 text-sm text-amber-800" role="alert">{error}</p> : null}

      {showSignInToContinue ? (
        <div className="mt-4 rounded-xl border border-aipify-border bg-aipify-surface-muted/80 p-4">
          <a
            href={signInContinueHref}
            className="flex w-full items-center justify-center rounded-xl bg-[#7C3AED] px-6 py-3 text-sm font-semibold !text-white shadow-sm transition hover:bg-[#6D28D9]"
            onClick={(event) => {
              event.preventDefault();
              const form = document.getElementById(id) as HTMLFormElement | null;
              void continueToSignIn(form);
            }}
          >
            {labels.signInToContinueCta}
          </a>
        </div>
      ) : null}

      <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s > 1 ? ((s - 1) as Step) : s))}
            className="rounded-xl border border-aipify-border bg-aipify-surface px-6 py-3 text-sm font-semibold text-aipify-text transition hover:bg-aipify-surface-muted"
          >
            {labels.back}
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={status === "loading" || onboardingOpen}
          className="rounded-xl bg-[#7C3AED] px-6 py-4 text-base font-semibold !text-white shadow-sm transition hover:bg-[#6D28D9] disabled:opacity-60 sm:min-w-[200px]"
        >
          {status === "loading" ? labels.submitting : step === 3 ? labels.submit : labels.continue}
        </button>
      </div>

      {step === 3 ? (
        <p className="mt-4 text-xs leading-relaxed text-aipify-text-muted">{labels.legalNote}</p>
      ) : null}
    </form>
    </>
  );
}
