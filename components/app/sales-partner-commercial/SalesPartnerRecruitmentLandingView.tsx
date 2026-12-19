"use client";

import { parseRecruitmentBenefitsText } from "@/lib/sales-partner-commercial-product/recruitment-benefits";
import {
  defaultPageStudioDesign,
  ensureReadableHeroText,
  type PageStudioDesignSettings,
} from "@/lib/sales-partner-commercial-product/page-studio-design";
import {
  defaultPageStudioSections,
  isDataBlockedPageStudioSection,
  sanitizePageStudioSections,
  type PageStudioSectionId,
  type PageStudioSectionState,
} from "@/lib/sales-partner-commercial-product/page-studio-sections";

export type RecruitmentLandingViewLabels = {
  formPreview: string;
  formSubmit: string;
  formSubmitDisabled: string;
  noIncomePromise: string;
  benefitsTitle: string;
  criteriaTitle: string;
  terms: string;
  privacy: string;
  previewModeBanner?: string;
  applyName: string;
  applyEmail: string;
  howItWorksTitle?: string;
  howStepApply?: string;
  howStepShare?: string;
  howStepFollowUp?: string;
  contactTitle?: string;
  sectionUnavailable?: string;
};

export type RecruitmentLandingViewModel = {
  companyDisplayName: string;
  programDisplayName: string;
  headline: string;
  intro: string;
  benefitsText: string;
  supportContact?: string;
  termsUrl?: string | null;
  privacyUrl?: string | null;
  logoPath?: string | null;
  destinationWebsiteUrl?: string | null;
  design?: PageStudioDesignSettings | null;
  sections?: PageStudioSectionState[] | null;
};

type Props = {
  model: RecruitmentLandingViewModel;
  labels: RecruitmentLandingViewLabels;
  /** Preview mode disables submit and shows banner. */
  preview?: boolean;
  compact?: boolean;
};

function GreenCheck() {
  return (
    <span
      className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] bg-[#16954B] text-white"
      aria-hidden
    >
      <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5">
        <path d="M3.5 8.5 6.5 11.5 12.5 4.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/**
 * Shared recruitment landing presentation — editor preview and public page.
 * Section order follows Page Studio layout. Data-blocked sections stay empty
 * on the public page until an authorized payload exists.
 */
export function SalesPartnerRecruitmentLandingView({
  model,
  labels,
  preview = false,
  compact = false,
}: Props) {
  const parsed = parseRecruitmentBenefitsText(model.benefitsText);
  const initials = (model.companyDisplayName || "SP").trim().slice(0, 2).toUpperCase();
  const design = model.design ?? defaultPageStudioDesign();
  const layout = sanitizePageStudioSections(model.sections ?? defaultPageStudioSections());
  const heroText = ensureReadableHeroText(design.heroBackground, design.heroText);
  const radiusClass = design.borderRadius === "sharp" ? "rounded-none" : "rounded-2xl";
  const logoJustify =
    design.logoPlacement === "left"
      ? "justify-start"
      : design.logoPlacement === "right"
        ? "justify-end"
        : "justify-center";
  const heroAlign =
    design.logoPlacement === "left"
      ? "text-left"
      : design.logoPlacement === "right"
        ? "text-right"
        : "text-center";

  function blockedNote() {
    if (!preview || !labels.sectionUnavailable) return null;
    return (
      <p className="px-6 py-3 text-xs text-[color:var(--aipify-text-muted)]">
        {labels.sectionUnavailable}
      </p>
    );
  }

  function renderSection(id: PageStudioSectionId) {
    if (isDataBlockedPageStudioSection(id)) return blockedNote();

    if (id === "hero") {
      return (
        <div
          className={`relative px-6 pb-12 pt-8 ${heroAlign}`}
          style={{ backgroundColor: design.heroBackground, color: heroText }}
        >
          {model.companyDisplayName.trim() ? (
            <p className="text-xs uppercase tracking-wide opacity-90">
              {model.companyDisplayName}
            </p>
          ) : null}
          <div className={`mt-5 flex ${logoJustify}`}>
            <div
              className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-2 bg-white/15 text-sm font-semibold"
              style={{ borderColor: `${heroText}B3` }}
            >
              {model.logoPath ? (
                // eslint-disable-next-line @next/next/no-img-element -- merchant logo path from Core; not a static import
                <img src={model.logoPath} alt="" className="h-full w-full object-contain" />
              ) : (
                initials
              )}
            </div>
          </div>
          <h1 className="mt-4 text-2xl font-semibold sm:text-3xl">{model.headline}</h1>
          <p className="mt-2 text-sm opacity-90 sm:text-base">{model.programDisplayName}</p>
        </div>
      );
    }

    if (id === "about") {
      return (
        <div className="px-6 pt-6">
          <p className="text-lg font-semibold text-[color:var(--aipify-text-primary)]">
            {model.companyDisplayName}
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--aipify-text-secondary)]">
            {model.intro}
          </p>
        </div>
      );
    }

    if (id === "benefits") {
      if (parsed.benefits.length === 0 && parsed.criteria.length === 0) return null;
      return (
        <div className="space-y-4 px-6">
          {parsed.benefits.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                {labels.benefitsTitle}
              </h2>
              <ul className="space-y-2">
                {parsed.benefits.map((item) => (
                  <li key={item} className="flex gap-2 text-sm text-[color:var(--aipify-text-secondary)]">
                    <GreenCheck />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {parsed.criteria.length > 0 ? (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
                {labels.criteriaTitle}
              </h2>
              <ul className="list-disc space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
                {parsed.criteria.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </section>
          ) : null}
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.noIncomePromise}</p>
        </div>
      );
    }

    if (id === "howItWorks") {
      if (!labels.howStepApply || !labels.howStepShare || !labels.howStepFollowUp) {
        return blockedNote();
      }
      return (
        <section className="space-y-2 px-6">
          <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.howItWorksTitle ?? labels.benefitsTitle}
          </h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm text-[color:var(--aipify-text-secondary)]">
            <li>{labels.howStepApply}</li>
            <li>{labels.howStepShare}</li>
            <li>{labels.howStepFollowUp}</li>
          </ol>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.noIncomePromise}</p>
        </section>
      );
    }

    if (id === "registration") {
      return (
        <form
          id="apply"
          className="mx-6 space-y-3 rounded-xl border border-dashed border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/30 px-4 py-4"
          onSubmit={(e) => {
            e.preventDefault();
          }}
          aria-label={labels.formPreview}
        >
          <p className="text-sm font-medium">{labels.formPreview}</p>
          <label className="block space-y-1 text-sm">
            <span>{labels.applyName}</span>
            <input
              type="text"
              name="name"
              disabled={preview}
              className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 disabled:opacity-70"
              autoComplete="name"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span>{labels.applyEmail}</span>
            <input
              type="email"
              name="email"
              disabled={preview}
              className="w-full rounded-xl border border-[color:var(--aipify-border)] bg-white px-3 py-2 disabled:opacity-70"
              autoComplete="email"
            />
          </label>
          <button
            type="submit"
            disabled
            className={`inline-flex min-h-10 w-full items-center justify-center px-4 text-sm font-medium opacity-50 sm:w-auto ${
              design.borderRadius === "sharp" ? "rounded-none" : "rounded-[10px]"
            }`}
            style={{ backgroundColor: design.ctaBackground, color: design.ctaText }}
            title={labels.formSubmitDisabled}
          >
            {labels.formSubmit}
          </button>
          {preview ? (
            <p className="text-xs text-[color:var(--aipify-text-muted)]">{labels.formSubmitDisabled}</p>
          ) : null}
        </form>
      );
    }

    if (id === "cta") {
      return (
        <div className="px-6">
          <a
            href="#apply"
            className={`inline-flex min-h-10 items-center justify-center px-4 text-sm font-medium ${
              design.borderRadius === "sharp" ? "rounded-none" : "rounded-[10px]"
            }`}
            style={{ backgroundColor: design.ctaBackground, color: design.ctaText }}
          >
            {labels.formSubmit}
          </a>
        </div>
      );
    }

    if (id === "contact") {
      if (!model.supportContact?.trim()) return null;
      return (
        <section className="px-6 text-sm text-[color:var(--aipify-text-secondary)]">
          <h2 className="text-sm font-semibold text-[color:var(--aipify-text-primary)]">
            {labels.contactTitle ?? labels.applyName}
          </h2>
          <p className="mt-1 whitespace-pre-wrap">{model.supportContact}</p>
        </section>
      );
    }

    if (id === "footer") {
      return (
        <div className="flex flex-wrap gap-3 px-6 pb-6 text-sm">
          {model.termsUrl ? (
            <a
              href={model.termsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[color:var(--aipify-companion-purple)] underline"
            >
              {labels.terms}
            </a>
          ) : null}
          {model.privacyUrl ? (
            <a
              href={model.privacyUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[color:var(--aipify-companion-purple)] underline"
            >
              {labels.privacy}
            </a>
          ) : null}
        </div>
      );
    }

    return null;
  }

  const visible = layout.filter((section) => section.visible);

  return (
    <div className={compact ? "space-y-4" : "space-y-6"}>
      {preview && labels.previewModeBanner ? (
        <p
          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
          role="status"
        >
          {labels.previewModeBanner}
        </p>
      ) : null}

      <div
        className={`space-y-5 overflow-hidden border border-[color:var(--aipify-border)] bg-white pb-2 shadow-sm ${radiusClass}`}
      >
        {visible.map((section) => (
          <div key={section.id}>{renderSection(section.id)}</div>
        ))}
      </div>
    </div>
  );
}
