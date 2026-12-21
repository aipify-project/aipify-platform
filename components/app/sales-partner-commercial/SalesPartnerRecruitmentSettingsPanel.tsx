"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, Globe2, LayoutTemplate, Megaphone, Sparkles } from "lucide-react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import { CommissionChoiceTile } from "@/components/app/sales-partner-commercial/CommissionChoiceTile";
import { SalesPartnerRecruitmentLandingView } from "@/components/app/sales-partner-commercial/SalesPartnerRecruitmentLandingView";
import {
  SettingsActionFooter,
  SettingsGatedCallout,
  SettingsIconWell,
  SettingsSectionCard,
} from "@/components/app/sales-partner-commercial/settings/SalesPartnerSettingsChrome";
import {
  defaultRecruitmentLandingDraft,
  validateRecruitmentLandingDraft,
  type RecruitmentLandingDraft,
} from "@/lib/sales-partner-commercial-product/recruitment-landing";
import {
  RECRUITMENT_EDITABLE_LOCALES,
  RECRUITMENT_KOMPIS_TRANSLATE_ACTIVATED,
  applyLocaleContentToDraft,
  emptyRecruitmentLocaleContent,
  extractLocaleContentFromDraft,
  type RecruitmentLocaleVersionMap,
} from "@/lib/sales-partner-commercial-product/recruitment-locale-versions";
import {
  PAGE_STUDIO_TEMPLATES,
  applyPageStudioTemplate,
  defaultPageStudioDesign,
  sanitizeHexColor,
  sanitizePageStudioDesign,
  type PageStudioDesignSettings,
  type PageStudioTemplateId,
} from "@/lib/sales-partner-commercial-product/page-studio-design";
import {
  defaultPageStudioSections,
  isDataBlockedPageStudioSection,
  isRequiredPageStudioSection,
  movePageStudioSection,
  sanitizePageStudioSections,
  setPageStudioSectionVisible,
  type PageStudioSectionId,
  type PageStudioSectionState,
} from "@/lib/sales-partner-commercial-product/page-studio-sections";
import {
  RECRUITMENT_PREVIEW_MESSAGE_TYPE,
  writeRecruitmentPreviewToLocalStorage,
} from "@/lib/sales-partner-commercial-product/recruitment-preview-storage";
import { LOCALE_LABELS, type Locale } from "@/lib/i18n/config";
import { getCustomerActiveLocaleDefinitions } from "@/lib/i18n/customer-active-locale-registry";
import { fetchClientActiveLocales } from "@/lib/global-language-center/fetch-active-locales-client";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";
import { useOptionalCompanionExperience } from "@/components/app/companion-experience";

type Props = {
  labels: SalesPartnerCommercialLabels;
  organizationName?: string | null;
  /** Operator UI locale — distinct from content language being edited. */
  operatorLocale?: string;
};

const ACTIVE_LOCALE_BY_CODE = Object.fromEntries(
  getCustomerActiveLocaleDefinitions().map((d) => [d.locale, d]),
) as Record<string, ReturnType<typeof getCustomerActiveLocaleDefinitions>[number]>;

function localeDisplayName(locale: string, nativeNames: Record<string, string>): string {
  return nativeNames[locale] || LOCALE_LABELS[locale as Locale] || locale.toUpperCase();
}

function LocaleFlagMark({
  locale,
  flagSrc,
}: {
  locale: string;
  flagSrc?: string | null;
}) {
  const def = ACTIVE_LOCALE_BY_CODE[locale];
  const src = flagSrc || def?.flagSrc;
  if (!src) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- small static flag SVG from public/flags
    <img
      src={src}
      alt=""
      width={20}
      height={14}
      className="h-[14px] w-5 rounded-[3px] border border-black/5 object-cover"
    />
  );
}

export function SalesPartnerRecruitmentSettingsPanel({
  labels,
  organizationName,
  operatorLocale = "",
}: Props) {
  const companion = useOptionalCompanionExperience();
  const defaults = useMemo(
    () => defaultRecruitmentLandingDraft(organizationName),
    [organizationName],
  );
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<RecruitmentLandingDraft>(defaults);
  const [contentLocale, setContentLocale] = useState<string>(operatorLocale);
  const [enabledLocales, setEnabledLocales] = useState<string[]>([operatorLocale]);
  const [editableLocales, setEditableLocales] = useState<string[]>([...RECRUITMENT_EDITABLE_LOCALES]);
  const [localeNativeNames, setLocaleNativeNames] = useState<Record<string, string>>({});
  const [localeFlagSrc, setLocaleFlagSrc] = useState<Record<string, string | null>>({});
  const [versions, setVersions] = useState<RecruitmentLocaleVersionMap>({});
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  /** Server-resolved writer gates — never import compile-time env constants into this client panel. */
  const [writesActivated, setWritesActivated] = useState(false);
  const [publishActivated, setPublishActivated] = useState(false);
  const [capabilitiesLoaded, setCapabilitiesLoaded] = useState(false);
  const [design, setDesign] = useState<PageStudioDesignSettings>(defaultPageStudioDesign);
  const [sections, setSections] = useState<PageStudioSectionState[]>(defaultPageStudioSections);
  const [termsReady, setTermsReady] = useState<boolean | null>(null);
  const slugLocked = draft.status === "published" && Boolean(draft.slugCandidate?.trim());

  function templateLabel(id: PageStudioTemplateId): string {
    switch (id) {
      case "corporate":
        return labels.pageStudioTemplateCorporate;
      case "modern":
        return labels.pageStudioTemplateModern;
      case "luxury":
        return labels.pageStudioTemplateLuxury;
      case "nordic":
        return labels.pageStudioTemplateNordic;
      case "commerce":
        return labels.pageStudioTemplateCommerce;
      case "creative":
        return labels.pageStudioTemplateCreative;
      default:
        return id;
    }
  }

  function sectionLabel(id: PageStudioSectionId): string {
    switch (id) {
      case "hero":
        return labels.pageStudioSectionHero;
      case "about":
        return labels.pageStudioSectionAbout;
      case "benefits":
        return labels.pageStudioSectionBenefits;
      case "commissions":
        return labels.pageStudioSectionCommissions;
      case "products":
        return labels.pageStudioSectionProducts;
      case "howItWorks":
        return labels.pageStudioSectionHowItWorks;
      case "channels":
        return labels.pageStudioSectionChannels;
      case "registration":
        return labels.pageStudioSectionRegistration;
      case "faq":
        return labels.pageStudioSectionFaq;
      case "imageText":
        return labels.pageStudioSectionImageText;
      case "video":
        return labels.pageStudioSectionVideo;
      case "stories":
        return labels.pageStudioSectionStories;
      case "cta":
        return labels.pageStudioSectionCta;
      case "contact":
        return labels.pageStudioSectionContact;
      case "footer":
        return labels.pageStudioSectionFooter;
      default:
        return id;
    }
  }

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/app/sales-partner/recruitment", {
          credentials: "same-origin",
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          landing?: Partial<RecruitmentLandingDraft>;
          organizationName?: string;
          localeVersions?: RecruitmentLocaleVersionMap;
          contentLocale?: string;
          writesActivated?: boolean;
          publishActivated?: boolean;
          pageStudioDesign?: PageStudioDesignSettings;
          pageStudioSections?: PageStudioSectionState[];
        } | null;
        if (cancelled) return;
        setWritesActivated(Boolean(data?.writesActivated));
        setPublishActivated(Boolean(data?.publishActivated));
        if (data?.pageStudioDesign) {
          setDesign(sanitizePageStudioDesign(data.pageStudioDesign));
        }
        if (data?.pageStudioSections) {
          setSections(sanitizePageStudioSections(data.pageStudioSections));
        }
        setCapabilitiesLoaded(true);
        const base = defaultRecruitmentLandingDraft(
          data?.organizationName ?? organizationName,
        );
        const landing = data?.landing ? { ...base, ...data.landing } : base;
        const authorizedName = (data?.organizationName ?? organizationName)?.trim() || "";
        // Prepopulate identity only when Core has no saved value.
        if (!String(landing.companyDisplayName ?? "").trim() && authorizedName) {
          landing.companyDisplayName = authorizedName;
        }
        if (!String(landing.programDisplayName ?? "").trim() && authorizedName) {
          landing.programDisplayName = authorizedName;
        }
        if (!String(landing.headline ?? "").trim()) {
          landing.headline = labels.recruitmentPreviewHeadlineFallback;
        }
        if (!String(landing.intro ?? "").trim()) {
          landing.intro = labels.recruitmentPreviewIntroFallback;
        }
        if (!String(landing.benefitsText ?? "").trim()) {
          landing.benefitsText = labels.recruitmentPreviewBenefitsFallback;
        }
        setDraft(landing);
        const storedContentLocale =
          data?.contentLocale && data.contentLocale.trim()
            ? data.contentLocale.trim().toLowerCase()
            : "";
        const operatorSessionLocale = operatorLocale.trim();
        const initialLocale = storedContentLocale || operatorSessionLocale;
        setContentLocale(initialLocale);
        const map: RecruitmentLocaleVersionMap = {
          ...(data?.localeVersions ?? {}),
          [initialLocale]: extractLocaleContentFromDraft(landing),
        };
        setVersions(map);
        setEnabledLocales(
          [...new Set([...Object.keys(map), initialLocale])].filter(Boolean),
        );
      } catch {
        if (!cancelled) {
          setCapabilitiesLoaded(true);
          setNotice(labels.retry);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    labels.retry,
    labels.recruitmentPreviewHeadlineFallback,
    labels.recruitmentPreviewIntroFallback,
    labels.recruitmentPreviewBenefitsFallback,
    organizationName,
    operatorLocale,
  ]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/app/sales-partner/seller-commission-terms?language=${encodeURIComponent(operatorLocale)}`,
          { credentials: "same-origin", cache: "no-store" },
        );
        const data = (await res.json().catch(() => null)) as {
          readiness?: { hasPublishedTerms?: boolean; blocksRecruitment?: boolean };
        } | null;
        if (cancelled) return;
        setTermsReady(data?.readiness?.hasPublishedTerms === true);
      } catch {
        if (!cancelled) setTermsReady(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [operatorLocale]);

  useEffect(() => {
    let cancelled = false;
    void fetchClientActiveLocales().then((locales) => {
      if (cancelled || !locales) return;
      setEditableLocales(locales.map((row) => row.id));
      setLocaleNativeNames(Object.fromEntries(locales.map((row) => [row.id, row.nativeName])));
      setLocaleFlagSrc(Object.fromEntries(locales.map((row) => [row.id, row.flagSrc])));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function persistCurrentLocaleIntoMap(
    current: RecruitmentLandingDraft,
    locale: string,
    map: RecruitmentLocaleVersionMap,
  ): RecruitmentLocaleVersionMap {
    return {
      ...map,
      [locale]: extractLocaleContentFromDraft(current),
    };
  }

  function switchContentLocale(next: string) {
    if (next === contentLocale) return;
    setVersions((prev) => {
      const saved = persistCurrentLocaleIntoMap(draft, contentLocale, prev);
      const nextContent = saved[next] ?? emptyRecruitmentLocaleContent();
      setDraft(applyLocaleContentToDraft(draft, nextContent));
      return saved;
    });
    setContentLocale(next);
    setNotice(null);
  }

  function addLanguage(locale: string) {
    if (enabledLocales.includes(locale)) {
      switchContentLocale(locale);
      return;
    }
    setEnabledLocales((prev) => [...prev, locale]);
    setVersions((prev) => {
      const saved = persistCurrentLocaleIntoMap(draft, contentLocale, prev);
      const nextContent = saved[locale] ?? emptyRecruitmentLocaleContent();
      setDraft(applyLocaleContentToDraft(draft, nextContent));
      return { ...saved, [locale]: nextContent };
    });
    setContentLocale(locale);
  }

  function patch<K extends keyof RecruitmentLandingDraft>(
    key: K,
    value: RecruitmentLandingDraft[K],
  ) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  function onTranslateWithKompis() {
    if (!RECRUITMENT_KOMPIS_TRANSLATE_ACTIVATED) {
      setNotice(labels.recruitmentTranslateBlocked);
      return;
    }
    setNotice(labels.recruitmentTranslateBlocked);
  }

  function openFullPagePreview() {
    if (!contentLocale.trim()) {
      setNotice(labels.retry);
      return;
    }
    const model = {
      companyDisplayName: draft.companyDisplayName,
      programDisplayName: draft.programDisplayName,
      headline: draft.headline || labels.recruitmentPreviewHeadlineFallback,
      intro: draft.intro || labels.recruitmentPreviewIntroFallback,
      benefitsText: draft.benefitsText || labels.recruitmentPreviewBenefitsFallback,
      supportContact: draft.supportContact,
      termsUrl: draft.termsUrl,
      privacyUrl: draft.privacyUrl,
      logoPath: draft.logoPath,
      destinationWebsiteUrl: draft.destinationWebsiteUrl,
      design,
      sections,
    };
    // localStorage is shared across tabs (sessionStorage is not — Safari new-tab bug).
    if (!writeRecruitmentPreviewToLocalStorage(model)) {
      setNotice(labels.retry);
      return;
    }
    // Do not use noopener — preview tab may request payload via postMessage.
    // Content locale drives preview chrome independently of APP UI locale.
    const previewWin = window.open(
      `/app/sales-partner/recruitment/preview?contentLocale=${encodeURIComponent(contentLocale)}`,
      "_blank",
      "noreferrer",
    );
    try {
      previewWin?.postMessage(
        { type: RECRUITMENT_PREVIEW_MESSAGE_TYPE, model },
        window.location.origin,
      );
    } catch {
      /* storage path remains */
    }
  }

  async function onSave(): Promise<boolean> {
    if (saving) return false;
    if (!writesActivated) {
      setNotice(labels.recruitmentSaveBlocked);
      return false;
    }
    if (!contentLocale.trim()) {
      setNotice(labels.retry);
      return false;
    }
    const validated = validateRecruitmentLandingDraft(draft);
    if (!validated.ok) {
      setNotice(labels.recruitmentValidationFailed);
      return false;
    }
    setSaving(true);
    setNotice(null);
    const nextVersions = persistCurrentLocaleIntoMap(validated.value, contentLocale, versions);
    setVersions(nextVersions);
    try {
      const payload = {
        ...validated.value,
        // Permanent URL: never send a changed slug after first publish.
        slugCandidate: slugLocked ? draft.slugCandidate : validated.value.slugCandidate,
        contentLocale,
        localeVersions: nextVersions,
        pageStudioDesign: design,
        pageStudioSections: sections,
      };
      const res = await fetch("/api/app/sales-partner/recruitment", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => null)) as {
        saved?: boolean;
        persisted?: boolean;
        notice?: string;
        error?: string;
        writesActivated?: boolean;
        landing?: Partial<RecruitmentLandingDraft>;
      } | null;
      if (typeof data?.writesActivated === "boolean") {
        setWritesActivated(data.writesActivated);
      }
      if (data?.saved === true && data?.persisted === true) {
        if (data.landing) {
          setDraft((prev) => ({ ...prev, ...data.landing }));
        }
        setNotice(labels.recruitmentSaved);
        return true;
      }
      if (
        data?.writesActivated === false ||
        data?.notice === "recruitment_writer_not_activated" ||
        data?.notice === "recruitment_core_writer_pending"
      ) {
        setNotice(labels.recruitmentSaveBlocked);
        return false;
      }
      const reason = (data?.error ?? data?.notice ?? "").trim();
      setNotice(reason ? `${labels.retry} (${reason})` : labels.retry);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function onPublish() {
    if (publishing) return;
    if (!publishActivated || !writesActivated) {
      setNotice(labels.recruitmentPublishBlocked);
      return;
    }
    const validated = validateRecruitmentLandingDraft(draft);
    if (!validated.ok) {
      setNotice(labels.recruitmentValidationFailed);
      return;
    }
    setPublishing(true);
    setNotice(null);
    try {
      // Persist draft first so publish reads authoritative Core state.
      const saved = await onSave();
      if (!saved) return;
      const res = await fetch("/api/app/sales-partner/recruitment/publish", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          confirmation: true,
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        persisted?: boolean;
        notice?: string;
        error?: string;
        publishActivated?: boolean;
        writesActivated?: boolean;
        result?: {
          landing?: { status?: string; slug?: string; public_path?: string | null };
        } | null;
      } | null;
      if (typeof data?.publishActivated === "boolean") {
        setPublishActivated(data.publishActivated);
      }
      if (typeof data?.writesActivated === "boolean") {
        setWritesActivated(data.writesActivated);
      }
      if (data?.ok === true && data?.persisted === true) {
        const landing = data.result?.landing;
        setDraft((prev) => ({
          ...prev,
          status: "published",
          slugCandidate:
            typeof landing?.slug === "string" && landing.slug.trim()
              ? landing.slug.trim()
              : prev.slugCandidate,
          publicPath:
            typeof landing?.public_path === "string" ? landing.public_path : prev.publicPath,
        }));
        setNotice(labels.recruitmentPublished);
        return;
      }
      if (
        data?.notice === "recruitment_publish_not_activated" ||
        data?.publishActivated === false
      ) {
        setNotice(labels.recruitmentPublishBlocked);
        return;
      }
      const reason = (data?.error ?? data?.notice ?? "").trim();
      setNotice(reason ? `${labels.retry} (${reason})` : labels.retry);
    } finally {
      setPublishing(false);
    }
  }

  const availableToAdd = editableLocales.filter((loc) => !enabledLocales.includes(loc));
  const localeStatus = versions[contentLocale]?.status ?? "draft";

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <SettingsIconWell icon={Megaphone} />
          <div className="min-w-0 space-y-1">
            <h2 className="text-xl font-semibold tracking-tight">{labels.recruitmentTitle}</h2>
            <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.recruitmentSubtitle}
            </p>
            <p className="text-xs text-[color:var(--aipify-text-muted)]">
              {labels.recruitmentOperatorLocaleHint.replace(
                "{locale}",
                localeDisplayName(operatorLocale, {}),
              )}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AipifyStatusBadge
            kind={draft.status === "published" ? "completed" : "waiting"}
            label={
              draft.status === "published"
                ? labels.recruitmentStatusPublished
                : labels.recruitmentStatusDraft
            }
          />
          <AipifyStatusBadge
            kind={localeStatus === "published" ? "completed" : "waiting"}
            label={`${localeDisplayName(contentLocale, localeNativeNames)}: ${
              localeStatus === "published"
                ? labels.recruitmentStatusPublished
                : labels.recruitmentStatusDraft
            }`}
          />
        </div>
      </header>

      {termsReady === false ? (
        <SettingsGatedCallout
          title={labels.sellerCommissionTermsStatusMissing}
          body={labels.sellerCommissionTermsRecruitmentBlocked}
          statusLabel={labels.settingsBadgeRequiresActivation}
          nextHref="/app/sales-partner/settings?tab=commission"
          nextLabel={labels.sellerCommissionTermsTab}
        />
      ) : null}

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
        <SettingsSectionCard
          title={labels.recruitmentLanguagesTitle}
          description={labels.recruitmentEditorTitle}
          icon={Globe2}
          statusLabel={
            localeStatus === "published"
              ? labels.settingsBadgeReady
              : labels.settingsBadgeDraft
          }
          statusKind={localeStatus === "published" ? "completed" : "waiting"}
        >
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {enabledLocales.map((loc) => (
                <CommissionChoiceTile
                  key={loc}
                  selected={contentLocale === loc}
                  leading={<LocaleFlagMark locale={loc} flagSrc={localeFlagSrc[loc]} />}
                  label={localeDisplayName(loc, localeNativeNames)}
                  description={
                    (versions[loc]?.status ?? "draft") === "published"
                      ? labels.recruitmentStatusPublished
                      : labels.recruitmentStatusDraft
                  }
                  onSelect={() => switchContentLocale(loc)}
                />
              ))}
            </div>
            {availableToAdd.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs text-[color:var(--aipify-text-muted)]">
                  {labels.recruitmentAddLanguage}
                </p>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label={labels.recruitmentAddLanguage}
                >
                  {availableToAdd.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => addLanguage(loc)}
                      className="inline-flex min-h-9 items-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] bg-white px-3 text-sm font-medium hover:border-[#16954B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                    >
                      <LocaleFlagMark locale={loc} flagSrc={localeFlagSrc[loc]} />
                      {localeDisplayName(loc, localeNativeNames)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  if (companion?.openDrawerWithQuery) {
                    companion.openDrawerWithQuery(labels.recruitmentKompisPrompt);
                    setNotice(labels.sellerCommissionTermsKompisOpened);
                    return;
                  }
                  setNotice(labels.sellerCommissionTermsKompisUnavailable);
                }}
                className="inline-flex min-h-9 items-center justify-center gap-2 rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              >
                <Sparkles className="h-4 w-4" aria-hidden />
                {labels.recruitmentKompisHelpCta}
              </button>
              <button
                type="button"
                onClick={onTranslateWithKompis}
                disabled={!RECRUITMENT_KOMPIS_TRANSLATE_ACTIVATED}
                className="inline-flex min-h-9 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                title={labels.recruitmentTranslateBlocked}
              >
                {labels.recruitmentTranslateWithKompis}
              </button>
            </div>
          </div>
        </SettingsSectionCard>

        <SettingsSectionCard
          title={labels.recruitmentSharedIdentity}
          description={labels.recruitmentFixedHeroNote}
          icon={LayoutTemplate}
          statusLabel={
            !capabilitiesLoaded
              ? labels.settingsBadgeDraft
              : writesActivated
                ? labels.settingsBadgeDraft
                : labels.settingsBadgeRequiresActivation
          }
          statusKind={
            !capabilitiesLoaded ? "waiting" : writesActivated ? "waiting" : "restricted"
          }
        >
          <div className="space-y-3">
            {(
              [
                ["companyDisplayName", labels.fieldCompany],
                ["supportContact", labels.fieldSupport],
                ["destinationWebsiteUrl", labels.fieldWebsite],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block space-y-1 text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">{label}</span>
                <input
                  value={String(draft[key] ?? "")}
                  onChange={(e) => patch(key, e.target.value)}
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                />
              </label>
            ))}
          </div>
        </SettingsSectionCard>

        <SettingsSectionCard
          title={labels.recruitmentLocalizedContent.replace(
            "{locale}",
            localeDisplayName(contentLocale, localeNativeNames),
          )}
          icon={Megaphone}
          statusLabel={
            localeStatus === "published"
              ? labels.settingsBadgeReady
              : labels.settingsBadgeDraft
          }
          statusKind={localeStatus === "published" ? "completed" : "waiting"}
        >
          <div className="space-y-3">
            {(
              [
                ["programDisplayName", labels.fieldProgram],
                ["headline", labels.recruitmentHeadline],
                ["intro", labels.recruitmentIntro],
                ["benefitsText", labels.recruitmentBenefits],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block space-y-1 text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">{label}</span>
                {key === "intro" || key === "benefitsText" ? (
                  <textarea
                    value={String(draft[key] ?? "")}
                    onChange={(e) => patch(key, e.target.value)}
                    rows={key === "intro" ? 4 : 5}
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                  />
                ) : (
                  <input
                    value={String(draft[key] ?? "")}
                    onChange={(e) => patch(key, e.target.value)}
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                  />
                )}
              </label>
            ))}
          </div>
        </SettingsSectionCard>

        <SettingsSectionCard
          title={labels.pageStudioBrandingTitle}
          description={labels.pageStudioBrandingSubtitle}
          icon={LayoutTemplate}
        >
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.pageStudioTemplatesTitle}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {PAGE_STUDIO_TEMPLATES.map((template) => {
                  const selected = design.templateId === template.id;
                  return (
                    <button
                      key={template.id}
                      type="button"
                      onClick={() =>
                        setDesign((prev) => applyPageStudioTemplate(template.id, prev))
                      }
                      className={`overflow-hidden rounded-xl border-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
                        selected
                          ? "border-[#16A34A] shadow-sm"
                          : "border-[color:var(--aipify-border)]"
                      }`}
                      aria-pressed={selected}
                    >
                      <span
                        className="block h-12 w-full"
                        style={{
                          background: `linear-gradient(135deg, ${template.heroBackground}, ${template.accentColor})`,
                        }}
                        aria-hidden
                      />
                      <span className="block px-2 py-1.5 text-xs font-medium text-[color:var(--aipify-text-primary)]">
                        {templateLabel(template.id)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">
                  {labels.pageStudioHeroBackground}
                </span>
                <input
                  type="color"
                  value={sanitizeHexColor(design.heroBackground, "#7252de")}
                  onChange={(e) =>
                    setDesign((prev) => ({
                      ...prev,
                      heroBackground: sanitizeHexColor(e.target.value, prev.heroBackground),
                    }))
                  }
                  className="h-10 w-full cursor-pointer rounded-xl border border-[color:var(--aipify-border)] bg-white px-1"
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">
                  {labels.pageStudioCtaBackground}
                </span>
                <input
                  type="color"
                  value={sanitizeHexColor(design.ctaBackground, "#7252de")}
                  onChange={(e) =>
                    setDesign((prev) => ({
                      ...prev,
                      ctaBackground: sanitizeHexColor(e.target.value, prev.ctaBackground),
                    }))
                  }
                  className="h-10 w-full cursor-pointer rounded-xl border border-[color:var(--aipify-border)] bg-white px-1"
                />
              </label>
            </div>

            <div>
              <p className="mb-2 text-sm text-[color:var(--aipify-text-secondary)]">
                {labels.pageStudioLogoPlacement}
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ["left", labels.pageStudioLogoLeft],
                    ["center", labels.pageStudioLogoCenter],
                    ["right", labels.pageStudioLogoRight],
                  ] as const
                ).map(([value, label]) => (
                  <CommissionChoiceTile
                    key={value}
                    selected={design.logoPlacement === value}
                    label={label}
                    onSelect={() =>
                      setDesign((prev) => ({ ...prev, logoPlacement: value }))
                    }
                  />
                ))}
              </div>
            </div>
          </div>
        </SettingsSectionCard>

        <SettingsSectionCard
          title={labels.pageStudioSectionsTitle}
          description={labels.pageStudioSectionsSubtitle}
          icon={LayoutTemplate}
        >
          <ul className="space-y-2">
            {sections.map((section, index) => {
              const required = isRequiredPageStudioSection(section.id);
              const blocked = isDataBlockedPageStudioSection(section.id);
              return (
                <li
                  key={section.id}
                  className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 ${
                    section.visible
                      ? "border-[#16A34A] bg-white"
                      : "border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40"
                  }`}
                >
                  <span className="min-w-0 flex-1 text-sm font-medium text-[color:var(--aipify-text-primary)]">
                    {sectionLabel(section.id)}
                  </span>
                  {required ? (
                    <span className="text-xs text-[color:var(--aipify-text-muted)]">
                      {labels.pageStudioSectionLocked}
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="min-h-9 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-xs font-medium"
                      onClick={() =>
                        setSections((prev) =>
                          setPageStudioSectionVisible(prev, section.id, !section.visible),
                        )
                      }
                    >
                      {section.visible
                        ? labels.pageStudioHideSection
                        : labels.pageStudioShowSection}
                    </button>
                  )}
                  <button
                    type="button"
                    className="min-h-9 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-xs font-medium disabled:opacity-40"
                    disabled={index === 0}
                    aria-label={labels.pageStudioMoveUp}
                    onClick={() =>
                      setSections((prev) => movePageStudioSection(prev, section.id, -1))
                    }
                  >
                    {labels.pageStudioMoveUp}
                  </button>
                  <button
                    type="button"
                    className="min-h-9 rounded-[10px] border border-[color:var(--aipify-border)] px-3 text-xs font-medium disabled:opacity-40"
                    disabled={index === sections.length - 1}
                    aria-label={labels.pageStudioMoveDown}
                    onClick={() =>
                      setSections((prev) => movePageStudioSection(prev, section.id, 1))
                    }
                  >
                    {labels.pageStudioMoveDown}
                  </button>
                  {blocked ? (
                    <p className="w-full text-xs text-[color:var(--aipify-text-muted)]">
                      {labels.pageStudioSectionBlocked}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </SettingsSectionCard>

        <SettingsSectionCard
          title={labels.fieldTerms}
          description={labels.recruitmentEditorTitle}
          icon={Globe2}
        >
          <div className="space-y-3">
            {(
              [
                ["termsUrl", labels.fieldTerms],
                ["privacyUrl", labels.fieldPrivacy],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="block space-y-1 text-sm">
                <span className="text-[color:var(--aipify-text-secondary)]">{label}</span>
                <input
                  value={String(draft[key] ?? "")}
                  onChange={(e) => patch(key, e.target.value)}
                  className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2"
                />
              </label>
            ))}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                className="flex w-full items-center justify-between rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 text-left text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                aria-expanded={advancedOpen}
              >
                <span>{labels.recruitmentAdvancedSlug}</span>
                <span className="text-[color:var(--aipify-text-muted)]" aria-hidden>
                  {advancedOpen ? "−" : "+"}
                </span>
              </button>
              {advancedOpen ? (
                <label className="block space-y-1 text-sm">
                  <span className="text-[color:var(--aipify-text-secondary)]">
                    {labels.recruitmentSlug}
                  </span>
                  <p className="text-xs text-[color:var(--aipify-text-muted)]">
                    {slugLocked
                      ? labels.recruitmentSlugLockedHint
                      : labels.recruitmentSlugHint}
                  </p>
                  <input
                    value={draft.slugCandidate}
                    onChange={(e) => {
                      if (slugLocked) return;
                      patch("slugCandidate", e.target.value);
                    }}
                    readOnly={slugLocked}
                    aria-readonly={slugLocked}
                    className="w-full rounded-xl border border-[color:var(--aipify-border)] px-3 py-2 read-only:bg-[color:var(--aipify-surface-muted,#f5f5f4)]"
                  />
                </label>
              ) : null}
            </div>
          </div>

          <SettingsActionFooter
            note={
              notice ??
              (!capabilitiesLoaded
                ? undefined
                : !writesActivated
                  ? labels.recruitmentSaveBlocked
                  : draft.publicPath
                    ? `${labels.recruitmentPublicUrlLabel}: ${draft.publicPath}`
                    : labels.recruitmentGateReady)
            }
          >
            <button
              type="button"
              disabled={saving || publishing || !writesActivated}
              onClick={() => void onSave()}
              className="inline-flex min-h-9 items-center justify-center rounded-[10px] bg-[var(--app-primary)] px-4 text-sm font-medium text-white shadow-sm disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              {labels.save}
            </button>
            <button
              type="button"
              disabled={saving || publishing || !publishActivated || !writesActivated}
              onClick={() => void onPublish()}
              className="inline-flex min-h-9 items-center justify-center rounded-[10px] border border-[color:var(--aipify-border)] px-4 text-sm font-medium disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
              title={
                !publishActivated ? labels.recruitmentPublishBlocked : labels.recruitmentPublish
              }
            >
              {labels.recruitmentPublish}
            </button>
            <button
              type="button"
              onClick={openFullPagePreview}
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-[10px] border-2 border-[#16A34A] bg-white px-4 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
            >
              <Eye className="h-4 w-4" aria-hidden />
              {labels.recruitmentFullPreview}
            </button>
          </SettingsActionFooter>
        </SettingsSectionCard>
        </div>

        <aside className={`${AppLayoutClasses.card} space-y-3 xl:col-span-5 xl:sticky xl:top-4 xl:self-start`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <SettingsIconWell icon={Eye} />
              <h2 className="font-semibold">{labels.recruitmentPreviewTitle}</h2>
            </div>
            <div className="flex gap-1">
              <CommissionChoiceTile
                selected={previewMode === "desktop"}
                label={labels.recruitmentPreviewDesktop}
                onSelect={() => setPreviewMode("desktop")}
              />
              <CommissionChoiceTile
                selected={previewMode === "mobile"}
                label={labels.recruitmentPreviewMobile}
                onSelect={() => setPreviewMode("mobile")}
              />
            </div>
          </div>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.recruitmentFixedHeroNote}
          </p>
          <div
            className={`mx-auto overflow-hidden rounded-xl border border-[color:var(--aipify-border)] bg-[color:var(--aipify-surface-muted)]/40 p-2 ${previewMode === "mobile" ? "max-w-[320px]" : "w-full"}`}
          >
            <SalesPartnerRecruitmentLandingView
              compact
              preview
              model={{
                companyDisplayName: draft.companyDisplayName || labels.fieldCompany,
                programDisplayName: draft.programDisplayName || labels.fieldProgram,
                headline: draft.headline || labels.recruitmentPreviewHeadlineFallback,
                intro: draft.intro || labels.recruitmentPreviewIntroFallback,
                benefitsText: draft.benefitsText || labels.recruitmentPreviewBenefitsFallback,
                supportContact: draft.supportContact,
                termsUrl: draft.termsUrl,
                privacyUrl: draft.privacyUrl,
                logoPath: draft.logoPath,
                destinationWebsiteUrl: draft.destinationWebsiteUrl,
                design,
                sections,
              }}
              labels={{
                formPreview: labels.recruitmentFormPreview,
                formSubmit: labels.recruitmentFormSubmit,
                formSubmitDisabled: labels.recruitmentFormSubmitDisabled,
                noIncomePromise: labels.recruitmentNoIncomePromise,
                benefitsTitle: labels.recruitmentBenefitsSectionTitle,
                criteriaTitle: labels.recruitmentCriteriaSectionTitle,
                terms: labels.fieldTerms,
                privacy: labels.fieldPrivacy,
                applyName: labels.recruitmentApplyName,
                applyEmail: labels.recruitmentApplyEmail,
                howItWorksTitle: labels.pageStudioSectionHowItWorks,
                howStepApply: labels.pageStudioHowApply,
                howStepShare: labels.pageStudioHowShare,
                howStepFollowUp: labels.pageStudioHowFollowUp,
                contactTitle: labels.pageStudioSectionContact,
                sectionUnavailable: labels.pageStudioSectionBlocked,
              }}
            />
          </div>
        </aside>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="recruitment_settings" />
    </div>
  );
}
