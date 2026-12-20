"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { KompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import {
  clearSignupHandoff,
  readSignupHandoff,
  writeSignupHandoff,
} from "@/lib/marketing/kompis-web-sales/signup-handoff";
import {
  normalizeWebsiteUrl,
  validateSignupCollectFields,
  type SignupCollectValues,
} from "@/lib/marketing/kompis-web-sales/signup-preflight";
import {
  isPublicFooterEnabledLocale,
  publicFooterLocaleOptions,
  type PublicFooterEnabledLocale,
} from "@/lib/i18n/public-locales";
import { buildClientAuthCallbackRedirectUrl } from "@/lib/auth/auth-redirect-urls";
import { resolvePostRegistrationContinueHref } from "@/lib/registration/post-registration-continue";
import { createClient } from "@/lib/supabase/client";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import {
  isKompisWebPublicPlanId,
  kompisWebFreeRegistrationHref,
  readKompisWebSelectedPlan,
  resolveKompisWebStartPlan,
  writeKompisWebSelectedPlan,
  type KompisWebPublicPlanId,
} from "@/lib/marketing/kompis-web-sales/plan-cta";
import { UnifiedCheckoutPanel } from "@/components/shared/unified-checkout";
import type { UnifiedCheckoutLabels } from "@/lib/unified-checkout/labels";
import { buildPublicKompisStartCheckoutModel } from "@/lib/unified-checkout/public-kompis-start-model";
import {
  buildPublicSalesPartnerStartCheckoutModel,
  isSalesPartnerPublicPlanKey,
  type SalesPartnerPublicPlanKey,
} from "@/lib/unified-checkout/public-sales-partner-start-model";
import KompisWebSalesFinalPromo from "./KompisWebSalesFinalPromo";
import "./kompis-web-sales.css";

const BRAND_MARK = "/website-kompis/dashboard/kompis_mascot_premium_v2.png";

type Step = "collect" | "account" | "success";

type Props = {
  labels: KompisWebSalesLabels;
  checkoutLabels: UnifiedCheckoutLabels;
  locale: PublicFooterEnabledLocale;
  appName: string;
};

type InitialCollect = {
  step: Step;
  email: string;
  website: string;
  company: string;
  language: PublicFooterEnabledLocale;
};

function emptyCollect(fallbackLocale: PublicFooterEnabledLocale): InitialCollect {
  return {
    step: "collect",
    email: "",
    website: "",
    company: "",
    language: fallbackLocale,
  };
}

function fromValues(values: SignupCollectValues): InitialCollect {
  return { step: "account", ...values };
}

export default function KompisWebStartPage({ labels, checkoutLabels, locale, appName }: Props) {
  const router = useRouter();
  const search = useSearchParams();
  const localeOptions = publicFooterLocaleOptions();
  const start = labels.start;
  const initial = useMemo(() => emptyCollect(locale), [locale]);

  const [step, setStep] = useState<Step>(initial.step);
  const [email, setEmail] = useState(initial.email);
  const [website, setWebsite] = useState(initial.website);
  const [company, setCompany] = useState(initial.company);
  const [language, setLanguage] = useState(initial.language);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const planFromQuery = search.get("plan");
  const [selectedPlan, setSelectedPlan] = useState<KompisWebPublicPlanId | null>(
    isKompisWebPublicPlanId(planFromQuery) ? planFromQuery : null,
  );
  const [salesPartnerPlan, setSalesPartnerPlan] = useState<SalesPartnerPublicPlanKey | null>(null);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const productFamily = search.get("product");

  useEffect(() => {
    const planFromQuery = search.get("plan");
    if (productFamily === "sales_partner_commercial" && isSalesPartnerPublicPlanKey(planFromQuery)) {
      setSalesPartnerPlan(planFromQuery);
      setSelectedPlan(null);
    } else if (productFamily === "sales_partner_commercial") {
      setSalesPartnerPlan(null);
      setSelectedPlan(null);
    } else {
      // Query wins; session next; bare /start defaults to free — never silent Pro.
      const resolved = resolveKompisWebStartPlan(planFromQuery, readKompisWebSelectedPlan());
      writeKompisWebSelectedPlan(resolved);
      setSelectedPlan(resolved);
      setSalesPartnerPlan(null);
    }

    const handoff = readSignupHandoff();
    if (handoff) {
      const next = fromValues(handoff);
      setStep(next.step);
      setEmail(next.email);
      setWebsite(next.website);
      setCompany(next.company);
      setLanguage(next.language);
      if (search.toString()) router.replace(labels.hrefs.start);
      return;
    }

    // One-time migration: absorb legacy query prefill, then strip PII from the URL.
    // Preserve product+plan only when present (no PII).
    const languageRaw = search.get("language");
    const languageValue =
      languageRaw && isPublicFooterEnabledLocale(languageRaw) ? languageRaw : locale;
    const legacy = validateSignupCollectFields({
      email: search.get("email") ?? "",
      website: search.get("website") ?? "",
      company: search.get("company") ?? "",
      language: languageValue,
    });
    if (legacy.ok) {
      writeSignupHandoff(legacy.values);
      const next = fromValues(legacy.values);
      setStep(next.step);
      setEmail(next.email);
      setWebsite(next.website);
      setCompany(next.company);
      setLanguage(next.language);
      router.replace(labels.hrefs.start);
    } else if (search.toString() && (search.get("email") || search.get("company") || search.get("website"))) {
      router.replace(labels.hrefs.start);
    } else if (
      search.toString() &&
      isKompisWebPublicPlanId(search.get("plan")) &&
      !search.get("email") &&
      !search.get("company") &&
      !search.get("website")
    ) {
      // Keep plan in session; clean URL so plan is not lost across refresh.
      router.replace(labels.hrefs.start);
    }
  }, [labels.hrefs.start, locale, productFamily, router, search]);

  const successBody = useMemo(
    () => start.successBody.replace("{email}", email.trim() || "…"),
    [email, start.successBody],
  );

  const checkoutModel = useMemo(() => {
    const fields = { email, website, company, language };
    if (salesPartnerPlan) {
      const sellersUnit =
        language.startsWith("no") || language.startsWith("da") || language.startsWith("sv")
          ? "selgere"
          : language.startsWith("pl")
            ? "sprzedawców"
            : language.startsWith("uk")
              ? "продавців"
              : language.startsWith("es")
                ? "vendedores"
                : "sellers";
      return buildPublicSalesPartnerStartCheckoutModel({
        plan: salesPartnerPlan,
        locale: language,
        checkoutLabels,
        customerFields: fields,
        selectedOptionId,
        sellersUnitLabel: sellersUnit,
      });
    }
    return buildPublicKompisStartCheckoutModel({
      plan: selectedPlan,
      locale: language,
      labels,
      checkoutLabels,
      customerFields: fields,
      selectedOptionId,
    });
  }, [
    salesPartnerPlan,
    selectedPlan,
    language,
    labels,
    checkoutLabels,
    email,
    website,
    company,
    selectedOptionId,
  ]);

  function onCollectSubmit() {
    setError(null);
    if (!checkoutModel.orderEnabled && !checkoutModel.allowRegistrationContinue) {
      setError(checkoutModel.orderDisabledReason ?? checkoutLabels.checkoutClosed);
      return;
    }
    const result = validateSignupCollectFields({ email, website, company, language });
    if (!result.ok) {
      if (result.code === "email") setError(start.errorEmail);
      else if (result.code === "website") setError(start.errorWebsite);
      else setError(start.errorRequired);
      return;
    }
    writeSignupHandoff(result.values);
    setEmail(result.values.email);
    setWebsite(result.values.website);
    setCompany(result.values.company);
    setLanguage(result.values.language);
    setStep("account");
  }

  async function onAccount(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!fullName.trim() || !password || !confirmPassword) {
      setError(start.errorRequired);
      return;
    }
    if (password.length < 8) {
      setError(start.errorPasswordShort);
      return;
    }
    if (password !== confirmPassword) {
      setError(start.errorPasswordMismatch);
      return;
    }
    if (!termsAccepted) {
      setError(start.errorTerms);
      return;
    }

    const collect = validateSignupCollectFields({ email, website, company, language });
    if (!collect.ok) {
      setStep("collect");
      if (collect.code === "email") setError(start.errorEmail);
      else if (collect.code === "website") setError(start.errorWebsite);
      else setError(start.errorRequired);
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const emailRedirectTo = buildClientAuthCallbackRedirectUrl("/app");
      const websiteNormalized = collect.values.website
        ? (normalizeWebsiteUrl(collect.values.website) ?? collect.values.website)
        : "";
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: collect.values.email,
        password,
        options: {
          emailRedirectTo,
          data: {
            full_name: fullName.trim(),
            company_name: collect.values.company,
            website: websiteNormalized,
            preferred_language: collect.values.language,
            product_intent: "kompis_web",
          },
        },
      });

      if (signUpError) {
        const msg = signUpError.message.toLowerCase();
        if (msg.includes("rate limit")) setError(start.errorRateLimit);
        else if (msg.includes("already registered") || msg.includes("already exists")) {
          setError(start.errorExists);
        } else setError(signUpError.message || start.errorGeneric);
        return;
      }

      if (data.user?.identities?.length === 0) {
        setError(start.errorExists);
        return;
      }

      clearSignupHandoff();
      if (data.session) {
        window.location.assign(
          resolvePostRegistrationContinueHref("/app", window.location.hostname),
        );
        return;
      }
      setStep("success");
    } catch {
      setError(start.errorGeneric);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="kompis-web-sales">
      <header className="kompis-web-sales-nav">
        <div className="kompis-web-sales-shell kompis-web-sales-nav-inner">
          <Link href={labels.hrefs.home} className="kompis-web-sales-brand" aria-label={appName}>
            <Image src={BRAND_MARK} alt="" width={40} height={40} priority />
            <span>{appName}</span>
          </Link>
          <div className="kompis-web-sales-nav-actions">
            <Link href={labels.hrefs.login} className="kompis-web-sales-secondary">
              {labels.nav.login}
            </Link>
          </div>
        </div>
      </header>

      <main className="kompis-web-sales-shell" style={{ paddingBlock: "40px", maxWidth: 1280 }}>
        <p className="kompis-web-sales-eyebrow">{labels.hero.eyebrow}</p>
        <Link href={labels.hrefs.home} className="kompis-web-sales-cta-quiet" style={{ display: "inline-flex", marginBottom: 18 }}>
          {start.backHome}
        </Link>

        {step === "collect" ? (
          <div {...marketingDataAttr("cta_click", "kompis_web_start_collect_continue")}>
            <UnifiedCheckoutPanel
              model={checkoutModel}
              labels={{
                ...checkoutLabels,
                websiteLabel: `${checkoutLabels.websiteLabel} (${labels.signupCard.websiteOptional})`,
                companyLabel: `${checkoutLabels.companyLabel} (${labels.signupCard.websiteOptional})`,
              }}
              languageOptions={localeOptions.map((opt) => ({
                value: opt.locale,
                label: opt.nativeLabel,
              }))}
              error={error}
              onSelectOptionId={setSelectedOptionId}
              onCustomerFieldsChange={(patch) => {
                if (typeof patch.email === "string") setEmail(patch.email);
                if (typeof patch.website === "string") setWebsite(patch.website);
                if (typeof patch.company === "string") setCompany(patch.company);
                if (typeof patch.language === "string" && isPublicFooterEnabledLocale(patch.language)) {
                  setLanguage(patch.language);
                }
              }}
              onSubmit={onCollectSubmit}
              companyRequired={false}
            />
          </div>
        ) : null}

        {step === "account" ? (
          <form className="kompis-web-sales-panel kompis-web-sales-signup" onSubmit={onAccount} noValidate>
            <h1 style={{ fontSize: "1.55rem", margin: "0 0 8px" }}>{start.accountTitle}</h1>
            <p className="kompis-web-sales-hint" style={{ marginTop: 0 }}>
              {start.accountSubtitle}
            </p>
            <p className="kompis-web-sales-hint" style={{ marginTop: 0 }} aria-live="polite">
              {[email, website, company].filter(Boolean).join(" · ")}
            </p>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-start-name">{start.fullNameLabel}</label>
              <input
                id="kws-start-name"
                name="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder={start.fullNamePlaceholder}
              />
            </div>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-start-password">{start.passwordLabel}</label>
              <input
                id="kws-start-password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-start-confirm">{start.confirmPasswordLabel}</label>
              <input
                id="kws-start-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <label style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: "0.95rem" }}>
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                style={{ marginTop: 4 }}
              />
              <span>
                {start.termsLabel}{" "}
                <Link href={labels.hrefs.terms}>{labels.footer.terms}</Link>
                {" · "}
                <Link href={labels.hrefs.privacy}>{labels.footer.privacy}</Link>
              </span>
            </label>
            {error ? (
              <p className="kompis-web-sales-alert" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              className="kompis-web-sales-primary"
              style={{ width: "100%" }}
              disabled={loading}
              {...marketingDataAttr("cta_click", "kompis_web_start_create_account")}
            >
              {start.createAccount}
            </button>
            <button type="button" className="kompis-web-sales-cta-quiet" onClick={() => setStep("collect")}>
              {start.back}
            </button>
          </form>
        ) : null}

        {step === "success" ? (
          <div className="kompis-web-sales-panel kompis-web-sales-signup">
            <h1 style={{ fontSize: "1.55rem", margin: "0 0 8px" }}>{start.successTitle}</h1>
            <p className="kompis-web-sales-hint">{successBody}</p>
            <p className="kompis-web-sales-hint">{start.helpHint}</p>
            <Link
              href={`${labels.hrefs.login}${labels.hrefs.login.includes("?") ? "&" : "?"}next=${encodeURIComponent("/app")}`}
              className="kompis-web-sales-primary"
              style={{ width: "100%", textAlign: "center" }}
            >
              {start.loginCta}
            </Link>
            <Link href={labels.hrefs.home} className="kompis-web-sales-cta-quiet" style={{ textAlign: "center" }}>
              {start.homeCta}
            </Link>
          </div>
        ) : null}
      </main>

      {step === "collect" ? (
        <KompisWebSalesFinalPromo
          labels={labels.finalCta}
          primaryHref={kompisWebFreeRegistrationHref(labels.hrefs.start)}
          secondaryHref={labels.hrefs.contact}
          analyticsPrefix="start_final"
        />
      ) : null}
    </div>
  );
}
