"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import type { KompisWebSalesLabels } from "@/lib/marketing/kompis-web-sales/labels";
import { kompisWebSalesHelperDisplayName } from "@/lib/marketing/kompis-web-sales/locale";
import { writeSignupHandoff } from "@/lib/marketing/kompis-web-sales/signup-handoff";
import {
  validateSignupCollectFields,
  type SignupCollectField,
} from "@/lib/marketing/kompis-web-sales/signup-preflight";
import {
  isPublicFooterEnabledLocale,
  publicFooterLocaleOptions,
  type PublicFooterEnabledLocale,
} from "@/lib/i18n/public-locales";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import {
  kompisWebFreeRegistrationHref,
  kompisWebPlanStartHref,
  writeKompisWebSelectedPlan,
} from "@/lib/marketing/kompis-web-sales/plan-cta";
import KompisWebSalesFinalPromo from "./KompisWebSalesFinalPromo";
import "./kompis-web-sales.css";

/** Approved Buddy Web / Platform Kompis mark — not legacy first-gen avatar. */
const BRAND_MARK = "/website-kompis/dashboard/kompis_mascot_premium_v2.png";
const HERO_MASCOT = "/website-kompis/dashboard/kompis_mascot_premium_v2.png";
const HERO_GLOW = "/website-kompis/dashboard/kompis_hero_glow_premium_v2.png";

type Props = {
  labels: KompisWebSalesLabels;
  locale: PublicFooterEnabledLocale;
  appName: string;
  /** Registration action. Defaults to the main-site start path. */
  startHref?: string;
  /** Verified public name only. Omitted when the partner link is not published. */
  advisorLine?: string | null;
  /** Quiet notice for an unverified link. The product page stays the page. */
  closedNotice?: string | null;
  /** Keeps the current public path when the visitor changes language. Plain paths only. */
  localePaths?: Partial<Record<PublicFooterEnabledLocale, string>>;
  /** Fail-closed contact note. No write, no success claim. */
  followUp?: { title: string; pending: string; privacy: string; privacyLabel: string } | null;
  /** Live personal-page interest form. Rendered in main before the footer. */
  interestPanel?: ReactNode;
};

const BENEFIT_ICONS = [
  // source
  <path key="s" d="M7 4h10v4H7V4Zm0 6h10v10H7V10Zm2 2v6h6v-6H9Z" fill="currentColor" />,
  // page
  <path key="p" d="M6 3h8l4 4v14H6V3Zm8 1.5V8h3.5L14 4.5ZM8 12h8v2H8v-2Zm0 4h6v2H8v-2Z" fill="currentColor" />,
  // multilingual
  <path key="m" d="M4 5h7v2H8.8A13 13 0 0 1 12 14.2V16a15 15 0 0 0-4.4-7.2A15 15 0 0 0 3.2 16H1a17 17 0 0 1 4.4-8.5A11 11 0 0 1 4 5Zm9 2h10v2h-3.1A15 15 0 0 1 22 16h-2a13 13 0 0 0-2.4-6.2A13 13 0 0 0 15.2 16H13a15 15 0 0 1 2.8-7H13V7Z" fill="currentColor" />,
  // human
  <path key="h" d="M12 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 10c4.4 0 8 2.2 8 5v1H4v-1c0-2.8 3.6-5 8-5Z" fill="currentColor" />,
  // fast
  <path key="f" d="M13 2 4 14h7l-1 8 10-14h-7l1-6Z" fill="currentColor" />,
];

function ChevronDown() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function PlanCheckIcon() {
  return (
    <svg className="kompis-web-sales-plan-check" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.16" />
      <path
        d="M6.2 10.2 8.7 12.7 13.8 7.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function KompisWebSalesPage({
  labels,
  locale,
  appName,
  startHref,
  advisorLine,
  closedNotice,
  localePaths,
  followUp,
  interestPanel,
}: Props) {
  const router = useRouter();
  const registrationHref = startHref || labels.hrefs.start;
  const freePlanHref = kompisWebFreeRegistrationHref(registrationHref);
  const standardPlanHref = kompisWebPlanStartHref("standard", registrationHref);
  const proPlanHref = kompisWebPlanStartHref("pro", registrationHref);
  const faqHref = localePaths ? "#faq" : labels.hrefs.faq;
  const [pending, startTransition] = useTransition();
  const [langOpen, setLangOpen] = useState(false);
  const [langError, setLangError] = useState<string | null>(null);
  const menuId = useId();
  const langRef = useRef<HTMLDivElement>(null);
  const localeOptions = publicFooterLocaleOptions();
  const activeLocale = localeOptions.find((opt) => opt.locale === locale) ?? localeOptions[0];
  const helperName = kompisWebSalesHelperDisplayName(locale);
  const [signupLanguage, setSignupLanguage] = useState(locale);
  const [signupError, setSignupError] = useState<string | null>(null);
  const [signupInvalidField, setSignupInvalidField] = useState<SignupCollectField | null>(null);
  const [controlActiveIndex, setControlActiveIndex] = useState(0);
  const controlItems = labels.demo.controlItems;
  const activeControlItem =
    controlItems[controlActiveIndex] ?? controlItems[0] ?? labels.demo.controlTitle;
  const emailInputRef = useRef<HTMLInputElement>(null);
  const websiteInputRef = useRef<HTMLInputElement>(null);
  const companyInputRef = useRef<HTMLInputElement>(null);
  const languageSelectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    setSignupLanguage(locale);
  }, [locale]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!langRef.current?.contains(event.target as Node)) setLangOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setLangOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function messageForSignupFailure(code: "required" | "email" | "website" | "language"): string {
    if (code === "email") return labels.signupCard.errorEmail;
    if (code === "website") return labels.signupCard.errorWebsite;
    return labels.signupCard.errorRequired;
  }

  function focusSignupField(field: SignupCollectField) {
    const node =
      field === "email"
        ? emailInputRef.current
        : field === "website"
          ? websiteInputRef.current
          : field === "company"
            ? companyInputRef.current
            : languageSelectRef.current;
    node?.focus();
  }

  function goStart(event?: FormEvent) {
    event?.preventDefault();
    const form = event?.currentTarget;
    // Free registration only — never inherit a prior Pro/Standard session plan.
    writeKompisWebSelectedPlan("free");
    if (!(form instanceof HTMLFormElement)) {
      router.push(freePlanHref);
      return;
    }

    const data = new FormData(form);
    const result = validateSignupCollectFields({
      email: String(data.get("email") ?? ""),
      website: String(data.get("website") ?? ""),
      company: String(data.get("company") ?? ""),
      language: String(data.get("language") ?? signupLanguage),
    });

    if (!result.ok) {
      setSignupInvalidField(result.field);
      setSignupError(messageForSignupFailure(result.code));
      focusSignupField(result.field);
      return;
    }

    setSignupError(null);
    setSignupInvalidField(null);
    writeSignupHandoff(result.values);
    router.push(freePlanHref);
  }

  function switchLocale(next: string) {
    if (!isPublicFooterEnabledLocale(next) || next === locale || pending) return;
    setLangError(null);
    setLangOpen(false);
    startTransition(async () => {
      try {
        const res = await fetch("/api/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: next }),
        });
        if (!res.ok) {
          setLangError(labels.nav.languageSwitchFailed);
          return;
        }
        const mappedPath = localePaths?.[next as PublicFooterEnabledLocale];
        if (mappedPath) {
          window.location.assign(`${mappedPath}${window.location.hash}`);
          return;
        }
        const params = new URLSearchParams(window.location.search);
        params.set("lang", next);
        window.location.assign(`${window.location.pathname}?${params.toString()}${window.location.hash}`);
      } catch {
        setLangError(labels.nav.languageSwitchFailed);
      }
    });
  }

  return (
    <div className="kompis-web-sales">
      <header className="kompis-web-sales-nav">
        <div className="kompis-web-sales-shell kompis-web-sales-nav-inner">
          <Link href={labels.hrefs.home} className="kompis-web-sales-brand" aria-label={appName}>
            <Image src={BRAND_MARK} alt="" width={40} height={40} priority />
            <span>{appName}</span>
          </Link>

          <nav className="kompis-web-sales-nav-links" aria-label={labels.nav.product}>
            <a href="#product">{labels.nav.product}</a>
            <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
            <a href="#how">{labels.nav.how}</a>
            <a href="#pricing">{labels.nav.pricing}</a>
            <a href="#faq">{labels.nav.faq}</a>
            <Link href={labels.hrefs.becomeSeller}>{labels.nav.becomeSeller}</Link>
          </nav>

          <div className="kompis-web-sales-nav-actions">
            <div className="kompis-web-sales-lang" ref={langRef}>
              <button
                type="button"
                className="kompis-web-sales-lang-trigger"
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-controls={menuId}
                aria-label={labels.nav.languageMenu}
                disabled={pending}
                onClick={() => setLangOpen((open) => !open)}
              >
                <Image src={activeLocale.flagSrc} alt="" width={20} height={14} />
                <span className="kompis-web-sales-lang-label">{activeLocale.nativeLabel}</span>
                <ChevronDown />
              </button>
              <div
                id={menuId}
                className="kompis-web-sales-lang-menu"
                role="listbox"
                aria-label={labels.nav.languageMenu}
                hidden={!langOpen}
              >
                {localeOptions.map((opt) => (
                  <button
                    key={opt.locale}
                    type="button"
                    role="option"
                    className="kompis-web-sales-lang-option"
                    aria-current={opt.locale === locale ? "true" : undefined}
                    onClick={() => switchLocale(opt.locale)}
                  >
                    <Image src={opt.flagSrc} alt="" width={22} height={15} />
                    <span>{opt.nativeLabel}</span>
                  </button>
                ))}
              </div>
            </div>
            <Link href={labels.hrefs.login} className="kompis-web-sales-secondary">
              {labels.nav.login}
            </Link>
            <Link
              href={freePlanHref}
              className="kompis-web-sales-primary"
              {...marketingDataAttr("cta_click", "kompis_web_sales_nav_start_free")}
            >
              {labels.nav.startFree}
            </Link>
          </div>
        </div>
        <div className="kompis-web-sales-shell kompis-web-sales-mobile-nav" aria-label={labels.nav.product}>
          <a href="#product">{labels.nav.product}</a>
          <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
          <a href="#how">{labels.nav.how}</a>
          <a href="#pricing">{labels.nav.pricing}</a>
          <a href="#faq">{labels.nav.faq}</a>
          <Link href={labels.hrefs.becomeSeller}>{labels.nav.becomeSeller}</Link>
        </div>
        {langError ? (
          <p className="kompis-web-sales-shell kompis-web-sales-alert" role="alert">
            {langError}
          </p>
        ) : null}
      </header>

      <main>
        <section className="kompis-web-sales-shell kompis-web-sales-hero" id="product" aria-labelledby="kompis-web-sales-hero-title">
          <div className="kompis-web-sales-hero-copy">
            {advisorLine ? <p className="kompis-web-sales-advisor">{advisorLine}</p> : null}
            <p className="kompis-web-sales-eyebrow">{labels.hero.eyebrow}</p>
            <h1 id="kompis-web-sales-hero-title" className="kompis-web-sales-display">
              {labels.hero.titleBefore}
              {labels.hero.titleHighlight ? (
                <>
                  {" "}
                  <span className="kompis-web-sales-gradient-text">{labels.hero.titleHighlight}</span>
                </>
              ) : null}
            </h1>
            <p className="kompis-web-sales-lead" style={{ marginBottom: 12 }}>
              {labels.hero.subtitle}
            </p>
            {labels.hero.benefit ? (
              <p className="kompis-web-sales-note" style={{ marginBottom: closedNotice ? 12 : 28 }}>
                {labels.hero.benefit}
              </p>
            ) : null}
            {closedNotice ? (
              <p className="kompis-web-sales-note" role="status" style={{ marginBottom: 28 }}>
                {closedNotice}
              </p>
            ) : null}
            <div className="kompis-web-sales-cta-row" style={{ marginTop: 4 }}>
              <Link
                href={freePlanHref}
                className="kompis-web-sales-primary"
                {...marketingDataAttr("cta_click", "kompis_web_sales_hero_start_free")}
              >
                {labels.hero.primaryCta}
              </Link>
              <a href="#how" className="kompis-web-sales-cta-quiet">
                {labels.hero.secondaryCta}
              </a>
              <Link
                href={labels.hrefs.contact}
                className="kompis-web-sales-cta-quiet"
                {...marketingDataAttr("cta_click", "kompis_web_sales_hero_contact")}
              >
                {labels.hero.contactCta}
              </Link>
            </div>
            <div className="kompis-web-sales-trust">
              <span>{labels.hero.trustNoCard}</span>
              <span>{labels.hero.trustSetup}</span>
              <span>{labels.hero.trustFreeQuota}</span>
            </div>
          </div>

          <div className="kompis-web-sales-mascot-stage">
            <div className="kompis-web-sales-mascot-glow" aria-hidden="true" />
            <Image
              src={HERO_GLOW}
              alt=""
              width={520}
              height={292}
              className="kompis-web-sales-mascot-glow-img"
              priority
            />
            <Image
              className="kompis-web-sales-mascot"
              src={HERO_MASCOT}
              alt={labels.hero.mascotAlt}
              width={380}
              height={380}
              priority
            />
          </div>

          <form className="kompis-web-sales-panel kompis-web-sales-signup" onSubmit={goStart} noValidate>
            <h2>{labels.signupCard.title}</h2>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-email">{labels.signupCard.emailLabel}</label>
              <input
                ref={emailInputRef}
                id="kws-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                aria-invalid={signupInvalidField === "email" ? true : undefined}
                aria-describedby={signupError ? "kws-signup-error" : undefined}
                placeholder={labels.signupCard.emailPlaceholder}
                onChange={() => {
                  if (signupError) setSignupError(null);
                  if (signupInvalidField) setSignupInvalidField(null);
                }}
              />
            </div>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-website">
                {labels.signupCard.websiteLabel}
                {labels.signupCard.websiteOptional ? ` (${labels.signupCard.websiteOptional})` : ""}
              </label>
              <input
                ref={websiteInputRef}
                id="kws-website"
                name="website"
                type="text"
                autoComplete="url"
                aria-invalid={signupInvalidField === "website" ? true : undefined}
                placeholder={labels.signupCard.websitePlaceholder}
                onChange={() => {
                  if (signupError) setSignupError(null);
                  if (signupInvalidField) setSignupInvalidField(null);
                }}
              />
            </div>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-company">
                {labels.signupCard.companyLabel}
                {labels.signupCard.websiteOptional ? ` (${labels.signupCard.websiteOptional})` : ""}
              </label>
              <input
                ref={companyInputRef}
                id="kws-company"
                name="company"
                type="text"
                autoComplete="organization"
                aria-invalid={signupInvalidField === "company" ? true : undefined}
                placeholder={labels.signupCard.companyPlaceholder}
                onChange={() => {
                  if (signupError) setSignupError(null);
                  if (signupInvalidField) setSignupInvalidField(null);
                }}
              />
            </div>
            <div className="kompis-web-sales-field">
              <label htmlFor="kws-language">{labels.signupCard.languageLabel}</label>
              <select
                ref={languageSelectRef}
                id="kws-language"
                name="language"
                value={signupLanguage}
                required
                aria-invalid={signupInvalidField === "language" ? true : undefined}
                onChange={(e) => {
                  const next = e.target.value;
                  if (isPublicFooterEnabledLocale(next)) setSignupLanguage(next);
                  if (signupError) setSignupError(null);
                  if (signupInvalidField) setSignupInvalidField(null);
                }}
              >
                {localeOptions.map((opt) => (
                  <option key={opt.locale} value={opt.locale}>
                    {opt.nativeLabel}
                  </option>
                ))}
              </select>
            </div>
            {signupError ? (
              <p id="kws-signup-error" className="kompis-web-sales-alert" role="alert">
                {signupError}
              </p>
            ) : null}
            <button
              type="submit"
              className="kompis-web-sales-primary"
              style={{ width: "100%" }}
              {...marketingDataAttr("cta_click", "kompis_web_sales_signup_card")}
            >
              {labels.signupCard.submit}
            </button>
            <p className="kompis-web-sales-hint">{labels.signupCard.continueHint}</p>
            <p className="kompis-web-sales-hint">
              <Link href={labels.hrefs.login}>{labels.signupCard.loginPrompt}</Link>
            </p>
          </form>
        </section>

        <section className="kompis-web-sales-shell kompis-web-sales-section" aria-label={labels.benefits.title}>
          <div className="kompis-web-sales-feature-strip">
            {labels.benefits.items.map((item, index) => (
              <article key={item.title} className="kompis-web-sales-feature-item">
                <span className="kompis-web-sales-feature-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24">{BENEFIT_ICONS[index]}</svg>
                </span>
                <strong>{item.title}</strong>
                <span>{item.body}</span>
              </article>
            ))}
          </div>
        </section>

        <section
          className="kompis-web-sales-shell kompis-web-sales-section"
          id="more-products"
          aria-labelledby="kompis-web-sales-more-products-title"
        >
          <div className="kompis-web-sales-demo-intro">
            <h2 id="kompis-web-sales-more-products-title" className="kompis-web-sales-section-title">
              {labels.moreProducts.title}
            </h2>
            {labels.moreProducts.subtitle ? (
              <p className="kompis-web-sales-section-lead">{labels.moreProducts.subtitle}</p>
            ) : null}
          </div>
          <div className="kompis-web-sales-demo-grid">
            <article className="kompis-web-sales-demo-card">
              <h3>{labels.moreProducts.salesPartnerTitle}</h3>
              <p className="kompis-web-sales-section-lead">{labels.moreProducts.salesPartnerBody}</p>
              <div className="kompis-web-sales-cta-row" style={{ marginTop: 16 }}>
                <Link
                  href={labels.hrefs.salesPartner}
                  className="kompis-web-sales-secondary"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_more_products_sales_partner")}
                >
                  {labels.moreProducts.salesPartnerCta}
                </Link>
              </div>
            </article>
            <article className="kompis-web-sales-demo-card">
              <h3>{labels.moreProducts.sellerTitle}</h3>
              <p className="kompis-web-sales-section-lead">{labels.moreProducts.sellerBody}</p>
              <div className="kompis-web-sales-cta-row" style={{ marginTop: 16 }}>
                <Link
                  href={labels.hrefs.becomeSeller}
                  className="kompis-web-sales-secondary"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_more_products_seller")}
                >
                  {labels.moreProducts.sellerCta}
                </Link>
              </div>
            </article>
          </div>
        </section>

        <section className="kompis-web-sales-shell kompis-web-sales-section" id="how" aria-labelledby="kompis-web-sales-how-title">
          <div className="kompis-web-sales-how">
            <div className="kompis-web-sales-how-copy">
              <h2 id="kompis-web-sales-how-title">{labels.how.title}</h2>
              <p>{labels.how.intro}</p>
            </div>
            <div className="kompis-web-sales-how-grid">
              {labels.how.steps.map((step, index) => (
                <article key={step.title} className="kompis-web-sales-how-card">
                  <div className="kompis-web-sales-how-card-top">
                    <span className="kompis-web-sales-step-index">{index + 1}</span>
                    <span className="kompis-web-sales-how-icon" aria-hidden="true">
                      <svg viewBox="0 0 24 24">{BENEFIT_ICONS[index % BENEFIT_ICONS.length]}</svg>
                    </span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                  {index < labels.how.steps.length - 1 ? (
                    <span className="kompis-web-sales-how-arrow" aria-hidden="true">
                      →
                    </span>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="kompis-web-sales-demo-title">
          <div className="kompis-web-sales-demo-intro">
            <h2 id="kompis-web-sales-demo-title" className="kompis-web-sales-section-title">
              {labels.demo.title}
            </h2>
            <p className="kompis-web-sales-section-lead">{labels.demo.subtitle}</p>
            <span className="kompis-web-sales-badge">{labels.demo.illustrationBadge}</span>
          </div>
          <div className="kompis-web-sales-demo-grid">
            <article className="kompis-web-sales-demo-card">
              <h3>{labels.demo.widgetTitle}</h3>
              <div className="kompis-web-sales-chat">
                <div className="kompis-web-sales-chat-head">
                  <span className="kompis-web-sales-chat-identity">
                    <Image src={BRAND_MARK} alt="" width={28} height={28} />
                    <span>{helperName}</span>
                  </span>
                  <span className="kompis-web-sales-chat-status">{labels.demo.widgetStatus}</span>
                </div>
                <div className="kompis-web-sales-chat-body">
                  <p className="kompis-web-sales-bubble visitor">{labels.demo.widgetVisitor}</p>
                  <p className="kompis-web-sales-bubble reply">{labels.demo.widgetReply}</p>
                </div>
              </div>
            </article>
            <article className="kompis-web-sales-demo-card">
              <h3>{labels.demo.controlTitle}</h3>
              <div className="kompis-web-sales-control-shell">
                <div
                  className="kompis-web-sales-control-nav"
                  role="tablist"
                  aria-label={labels.demo.controlTitle}
                >
                  {controlItems.slice(0, 4).map((item, index) => (
                    <button
                      key={item}
                      type="button"
                      role="tab"
                      aria-selected={index === controlActiveIndex}
                      data-active={index === controlActiveIndex ? "true" : undefined}
                      onClick={() => setControlActiveIndex(index)}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                <div className="kompis-web-sales-control-main" role="tabpanel">
                  <p className="kompis-web-sales-control-kicker">{labels.demo.controlBody}</p>
                  <h4 className="kompis-web-sales-control-feature-title">{activeControlItem}</h4>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="kompis-web-sales-shell kompis-web-sales-section" id="pricing" aria-labelledby="kompis-web-sales-pricing-title">
          <div className="kompis-web-sales-pricing">
            <div className="kompis-web-sales-pricing-copy">
              <h2 id="kompis-web-sales-pricing-title">{labels.pricing.title}</h2>
              <p className="kompis-web-sales-pricing-lead">{labels.pricing.subtitle}</p>
              <p className="kompis-web-sales-note">{labels.pricing.plannedNote}</p>
            </div>
            <div className="kompis-web-sales-plans">
              <article className="kompis-web-sales-plan kompis-web-sales-plan-free">
                <span className="kompis-web-sales-plan-badge">{labels.pricing.free.badge}</span>
                <h3>{labels.pricing.free.name}</h3>
                <p className="kompis-web-sales-plan-figure" aria-label={labels.pricing.free.quota}>
                  <span className="kompis-web-sales-plan-figure-num">{labels.pricing.free.quotaFigure}</span>
                  <span className="kompis-web-sales-plan-figure-unit">{labels.pricing.free.quotaUnit}</span>
                </p>
                <p className="kompis-web-sales-plan-price-line">
                  <span className="kompis-web-sales-plan-price-main kompis-web-sales-plan-price-free">
                    {labels.pricing.free.price}
                  </span>
                </p>
                <ul className="kompis-web-sales-plan-features">
                  {labels.pricing.free.features.map((feature) => (
                    <li key={feature}>
                      <PlanCheckIcon />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={freePlanHref}
                  className="kompis-web-sales-secondary kompis-web-sales-plan-cta"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_pricing_free")}
                >
                  {labels.pricing.free.cta}
                </Link>
              </article>
              <article className="kompis-web-sales-plan kompis-web-sales-plan-standard kompis-web-sales-plan-featured">
                <span className="kompis-web-sales-plan-ribbon">{labels.pricing.paid.badge}</span>
                <span className="kompis-web-sales-plan-tagline">{labels.pricing.paid.tagline}</span>
                <h3>{labels.pricing.paid.name}</h3>
                <p className="kompis-web-sales-plan-figure" aria-label={labels.pricing.paid.quota}>
                  <span className="kompis-web-sales-plan-figure-num">{labels.pricing.paid.quotaFigure}</span>
                  <span className="kompis-web-sales-plan-figure-unit">{labels.pricing.paid.quotaUnit}</span>
                </p>
                <div className="kompis-web-sales-plan-prices">
                  <p className="kompis-web-sales-plan-price-main">{labels.pricing.paid.priceMonthly}</p>
                  <p className="kompis-web-sales-plan-price-alt">{labels.pricing.paid.priceAnnual}</p>
                  <p className="kompis-web-sales-plan-price-note">{labels.pricing.paid.priceNote}</p>
                </div>
                <ul className="kompis-web-sales-plan-features">
                  {labels.pricing.paid.features.map((feature) => (
                    <li key={feature}>
                      <PlanCheckIcon />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={standardPlanHref}
                  className="kompis-web-sales-primary kompis-web-sales-plan-cta"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_pricing_paid")}
                >
                  {labels.pricing.paid.cta}
                </Link>
                <p className="kompis-web-sales-hint">{labels.pricing.paid.checkoutUnavailable}</p>
              </article>
              <article className="kompis-web-sales-plan kompis-web-sales-plan-pro">
                <span className="kompis-web-sales-plan-tagline">{labels.pricing.pro.tagline}</span>
                <h3>{labels.pricing.pro.name}</h3>
                <p className="kompis-web-sales-plan-figure" aria-label={labels.pricing.pro.quota}>
                  <span className="kompis-web-sales-plan-figure-num">{labels.pricing.pro.quotaFigure}</span>
                  <span className="kompis-web-sales-plan-figure-unit">{labels.pricing.pro.quotaUnit}</span>
                </p>
                <div className="kompis-web-sales-plan-prices">
                  <p className="kompis-web-sales-plan-price-main">{labels.pricing.pro.priceMonthly}</p>
                  <p className="kompis-web-sales-plan-price-alt">{labels.pricing.pro.priceAnnual}</p>
                  <p className="kompis-web-sales-plan-price-note">{labels.pricing.pro.priceNote}</p>
                </div>
                <ul className="kompis-web-sales-plan-features">
                  {labels.pricing.pro.features.map((feature) => (
                    <li key={feature}>
                      <PlanCheckIcon />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <Link
                  href={proPlanHref}
                  className="kompis-web-sales-secondary kompis-web-sales-plan-cta"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_pricing_pro")}
                >
                  {labels.pricing.pro.cta}
                </Link>
                <p className="kompis-web-sales-hint">{labels.pricing.pro.checkoutUnavailable}</p>
              </article>
            </div>
          </div>
        </section>

        <section
          className="kompis-web-sales-shell kompis-web-sales-section"
          id="growth-partners"
          aria-labelledby="kompis-web-sales-partners-title"
        >
          <div className="kompis-web-sales-partners-band">
            <div className="kompis-web-sales-partners-copy">
              <h2 id="kompis-web-sales-partners-title">{labels.growthPartners.title}</h2>
              <p>{labels.growthPartners.body}</p>
              <p className="kompis-web-sales-note">{labels.growthPartners.commissionNote}</p>
              <div className="kompis-web-sales-cta-row" style={{ marginTop: 20 }}>
                <Link
                  href={labels.hrefs.becomeSeller}
                  className="kompis-web-sales-primary"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_growth_partners_apply")}
                >
                  {labels.growthPartners.cta}
                </Link>
                <Link
                  href={labels.hrefs.growthPartners}
                  className="kompis-web-sales-cta-quiet"
                  {...marketingDataAttr("cta_click", "kompis_web_sales_growth_partners_info")}
                >
                  {labels.growthPartners.learnMore}
                </Link>
              </div>
              {labels.growthPartners.certifiedPartnerNote ? (
                <p className="kompis-web-sales-note" style={{ marginTop: 16 }}>
                  {labels.growthPartners.certifiedPartnerNote}
                </p>
              ) : null}
              {labels.growthPartners.certifiedPartnerCta ? (
                <div className="kompis-web-sales-cta-row" style={{ marginTop: 12 }}>
                  <Link
                    href={labels.hrefs.certifiedSalesPartner}
                    className="kompis-web-sales-cta-quiet"
                    {...marketingDataAttr("cta_click", "kompis_web_sales_certified_sales_partner")}
                  >
                    {labels.growthPartners.certifiedPartnerCta}
                  </Link>
                </div>
              ) : null}
            </div>
          </div>
        </section>

        <section className="kompis-web-sales-shell kompis-web-sales-section" id="faq" aria-labelledby="kompis-web-sales-faq-title">
          <h2 id="kompis-web-sales-faq-title" className="kompis-web-sales-section-title">
            {labels.faq.title}
          </h2>
          <div className="kompis-web-sales-faq-grid">
            {labels.faq.items.map((item) => (
              <details key={item.question} className="kompis-web-sales-faq-item">
                <summary>
                  <span>{item.question}</span>
                  <ChevronDown />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
          <p className="kompis-web-sales-note" style={{ marginTop: 16 }}>
            <Link href={labels.hrefs.privacy}>{labels.footer.privacy}</Link>
          </p>
        </section>

        <KompisWebSalesFinalPromo
          labels={labels.finalCta}
          primaryHref={freePlanHref}
          secondaryHref={labels.hrefs.contact}
          analyticsPrefix="kompis_web_sales_final"
        />
        {interestPanel ? (
          <section
            className="kompis-web-sales-shell kompis-web-sales-section kompis-web-sales-interest-wrap"
            aria-labelledby="personal-sales-interest"
          >
            {interestPanel}
          </section>
        ) : null}
        {followUp ? (
          <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="sales-follow-up">
            <h2 id="sales-follow-up">{followUp.title}</h2>
            <p className="kompis-web-sales-lead">{followUp.pending}</p>
            <p className="kompis-web-sales-note">{followUp.privacy}</p>
            <Link href={labels.hrefs.privacy}>{followUp.privacyLabel}</Link>
          </section>
        ) : null}
      </main>

      <footer className="kompis-web-sales-footer">
        <div className="kompis-web-sales-shell kompis-web-sales-footer-inner">
          <Link href={labels.hrefs.home} className="kompis-web-sales-brand">
            <Image src={BRAND_MARK} alt="" width={32} height={32} />
            <span>{labels.footer.tagline}</span>
          </Link>
          <nav className="kompis-web-sales-footer-links" aria-label={labels.footer.home}>
            <a href="#product">{labels.footer.product}</a>
            <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
            <a href="#how">{labels.footer.how}</a>
            <a href="#pricing">{labels.footer.pricing}</a>
            <a href={faqHref}>{labels.footer.faq}</a>
            <Link href={labels.hrefs.contact}>{labels.footer.contact}</Link>
            <Link
              href={labels.hrefs.becomeSeller}
              {...marketingDataAttr("cta_click", "kompis_web_sales_footer_become_seller")}
            >
              {labels.footer.becomeSeller}
            </Link>
            <Link href={labels.hrefs.privacy}>{labels.footer.privacy}</Link>
            <Link href={labels.hrefs.terms}>{labels.footer.terms}</Link>
            <Link href={labels.hrefs.cookies}>{labels.footer.cookies}</Link>
            <Link href={labels.hrefs.subscription}>{labels.footer.subscriptionPolicy}</Link>
            <Link href={labels.hrefs.dpa}>{labels.footer.dpa}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
