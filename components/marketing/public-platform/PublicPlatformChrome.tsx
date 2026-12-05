"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { PublicPlatformLabels } from "@/lib/marketing/public-platform/labels";
import type { PublicFooterEnabledLocale } from "@/lib/i18n/public-locales";
import { publicFooterLocaleOptions } from "@/lib/i18n/public-locales";
import "@/components/marketing/public-platform/public-platform.css";

const BRAND_MARK = "/website-kompis/design-v1/brand/aipify-mark.svg";

type Props = {
  labels: PublicPlatformLabels;
  locale: PublicFooterEnabledLocale;
  appName: string;
  active?: "home" | "sales-partner" | "buddy-web" | "growth";
  children: React.ReactNode;
};

function ChevronDown() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function PublicPlatformChrome({
  labels,
  locale,
  appName,
  active = "home",
  children,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [langOpen, setLangOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [langError, setLangError] = useState<string | null>(null);
  const langRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  const localeOptions = publicFooterLocaleOptions();
  const activeLocale = localeOptions.find((opt) => opt.locale === locale) ?? localeOptions[0]!;

  function switchLocale(next: PublicFooterEnabledLocale) {
    setLangOpen(false);
    setLangError(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/locale", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locale: next }),
        });
        if (!res.ok) {
          setLangError(labels.nav.languageMenu);
          return;
        }
        router.refresh();
      } catch {
        setLangError(labels.nav.languageMenu);
      }
    });
  }

  const navLinks = [
    { href: labels.hrefs.products, label: labels.nav.products, key: "home" as const },
    { href: labels.hrefs.salesPartner, label: labels.nav.salesPartner, key: "sales-partner" as const },
    { href: labels.hrefs.howItWorks, label: labels.nav.howItWorks, key: "home" as const },
    { href: labels.hrefs.pricing, label: labels.nav.pricing, key: "sales-partner" as const },
    { href: labels.hrefs.growthPartners, label: labels.nav.growthPartners, key: "growth" as const },
  ];

  return (
    <div className="public-platform">
      <header className="public-platform-nav">
        <div className="public-platform-shell public-platform-nav-inner">
          <Link href={labels.hrefs.home} className="public-platform-brand" aria-label={appName}>
            <Image src={BRAND_MARK} alt="" width={40} height={40} priority />
            <span>{appName}</span>
          </Link>

          <nav className="public-platform-nav-links" aria-label={labels.nav.menu}>
            {navLinks.map((link) => (
              <Link
                key={`${link.href}-${link.label}`}
                href={link.href}
                aria-current={active === link.key ? "page" : undefined}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="public-platform-nav-actions">
            <div className="public-platform-lang" ref={langRef}>
              <button
                type="button"
                className="public-platform-lang-trigger"
                aria-haspopup="listbox"
                aria-expanded={langOpen}
                aria-controls={menuId}
                aria-label={labels.nav.languageMenu}
                disabled={pending}
                onClick={() => setLangOpen((open) => !open)}
              >
                <Image src={activeLocale.flagSrc} alt="" width={20} height={14} />
                <span>{activeLocale.nativeLabel}</span>
                <ChevronDown />
              </button>
              <div
                id={menuId}
                className="public-platform-lang-menu"
                role="listbox"
                aria-label={labels.nav.languageMenu}
                hidden={!langOpen}
              >
                {localeOptions.map((opt) => (
                  <button
                    key={opt.locale}
                    type="button"
                    role="option"
                    className="public-platform-lang-option"
                    aria-current={opt.locale === locale ? "true" : undefined}
                    onClick={() => switchLocale(opt.locale)}
                  >
                    <Image src={opt.flagSrc} alt="" width={22} height={15} />
                    <span>{opt.nativeLabel}</span>
                  </button>
                ))}
              </div>
            </div>
            <Link href={labels.hrefs.login} className="public-platform-secondary">
              {labels.nav.login}
            </Link>
            <Link href={labels.hrefs.start} className="public-platform-primary">
              {labels.nav.startFree}
            </Link>
            <button
              type="button"
              className="public-platform-mobile-toggle"
              aria-expanded={mobileOpen}
              aria-label={labels.nav.menu}
              onClick={() => setMobileOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
        {mobileOpen ? (
          <div className="public-platform-shell public-platform-mobile-nav" aria-label={labels.nav.menu}>
            {navLinks.map((link) => (
              <Link key={`m-${link.href}-${link.label}`} href={link.href} onClick={() => setMobileOpen(false)}>
                {link.label}
              </Link>
            ))}
          </div>
        ) : null}
        {langError ? (
          <p className="public-platform-shell public-platform-alert" role="alert">
            {langError}
          </p>
        ) : null}
      </header>
      {children}
      <footer className="public-platform-footer">
        <div className="public-platform-shell public-platform-footer-inner">
          <p>{appName}</p>
          <div className="public-platform-footer-links">
            <Link href={labels.hrefs.salesPartner}>{labels.nav.salesPartner}</Link>
            <Link href={labels.hrefs.buddyWeb}>{labels.home.buddyWebName}</Link>
            <Link href={labels.hrefs.growthPartners}>{labels.nav.growthPartners}</Link>
            <Link href="/privacy">{labels.nav.privacy}</Link>
            <Link href="/terms">{labels.nav.terms}</Link>
            <Link href={labels.hrefs.contact}>{labels.nav.support}</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
