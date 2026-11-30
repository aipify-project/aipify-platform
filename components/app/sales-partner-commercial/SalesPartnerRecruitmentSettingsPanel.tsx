"use client";

import { useEffect, useMemo, useState } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { ProductOfAipifyFooter } from "@/components/branding/ProductOfAipifyFooter";
import {
  defaultRecruitmentLandingDraft,
  RECRUITMENT_LANDING_PUBLISH_ACTIVATED,
  RECRUITMENT_LANDING_WRITES_ACTIVATED,
  validateRecruitmentLandingDraft,
  type RecruitmentLandingDraft,
} from "@/lib/sales-partner-commercial-product/recruitment-landing";
import type { SalesPartnerCommercialLabels } from "@/lib/sales-partner-commercial-product/labels";

type Props = {
  labels: SalesPartnerCommercialLabels;
  organizationName?: string | null;
};

/**
 * Settings → Recruitment landing — fixed Aipify hero; owner content fields only.
 */
export function SalesPartnerRecruitmentSettingsPanel({ labels, organizationName }: Props) {
  const defaults = useMemo(
    () => defaultRecruitmentLandingDraft(organizationName),
    [organizationName],
  );
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<RecruitmentLandingDraft>(defaults);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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
        } | null;
        if (cancelled) return;
        if (data?.landing) {
          setDraft({
            ...defaultRecruitmentLandingDraft(data.organizationName ?? organizationName),
            ...data.landing,
          });
        }
      } catch {
        if (!cancelled) setNotice(labels.retry);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [labels.retry, organizationName]);

  function patch<K extends keyof RecruitmentLandingDraft>(key: K, value: RecruitmentLandingDraft[K]) {
    setDraft((prev) => ({ ...prev, [key]: value }));
  }

  async function onSave() {
    if (saving) return;
    const validated = validateRecruitmentLandingDraft(draft);
    if (!validated.ok) {
      setNotice(labels.recruitmentValidationFailed);
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/app/sales-partner/recruitment", {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated.value),
      });
      const data = (await res.json().catch(() => null)) as {
        saved?: boolean;
        persisted?: boolean;
        notice?: string;
        error?: string;
        writesActivated?: boolean;
      } | null;
      if (data?.saved === true && data?.persisted === true) {
        setNotice(labels.recruitmentSaved);
        return;
      }
      if (
        data?.writesActivated === false ||
        data?.notice === "recruitment_writer_not_activated" ||
        data?.notice === "recruitment_core_writer_pending"
      ) {
        setNotice(labels.recruitmentSaveBlocked);
        return;
      }
      const reason = (data?.error ?? data?.notice ?? "").trim();
      setNotice(reason ? `${labels.retry} (${reason})` : labels.retry);
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <AipifyLoader centered />
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.sectionGap}`}>
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold">{labels.recruitmentTitle}</h1>
        <p className="max-w-3xl text-sm text-[color:var(--aipify-text-secondary)]">
          {labels.recruitmentSubtitle}
        </p>
        <AipifyStatusBadge
          kind={draft.status === "published" ? "completed" : "waiting"}
          label={
            draft.status === "published"
              ? labels.recruitmentStatusPublished
              : labels.recruitmentStatusDraft
          }
        />
      </header>

      <div className="grid gap-4 xl:grid-cols-12">
        <section className={`${AppLayoutClasses.card} xl:col-span-7 space-y-3`}>
          <h2 className="font-semibold">{labels.recruitmentEditorTitle}</h2>
          {(
            [
              ["companyDisplayName", labels.fieldCompany],
              ["programDisplayName", labels.fieldProgram],
              ["headline", labels.recruitmentHeadline],
              ["intro", labels.recruitmentIntro],
              ["benefitsText", labels.recruitmentBenefits],
              ["supportContact", labels.fieldSupport],
              ["destinationWebsiteUrl", labels.fieldWebsite],
              ["termsUrl", labels.fieldTerms],
              ["privacyUrl", labels.fieldPrivacy],
              ["slugCandidate", labels.recruitmentSlug],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="block space-y-1 text-sm">
              <span className="text-[color:var(--aipify-text-secondary)]">{label}</span>
              {key === "intro" || key === "benefitsText" ? (
                <textarea
                  value={String(draft[key] ?? "")}
                  onChange={(e) => patch(key, e.target.value)}
                  rows={key === "intro" ? 4 : 3}
                  className="w-full rounded-xl border px-3 py-2"
                />
              ) : (
                <input
                  value={String(draft[key] ?? "")}
                  onChange={(e) => patch(key, e.target.value)}
                  className="w-full rounded-xl border px-3 py-2"
                />
              )}
            </label>
          ))}
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              disabled={saving || !RECRUITMENT_LANDING_WRITES_ACTIVATED}
              onClick={() => void onSave()}
              className="rounded-xl bg-[color:var(--aipify-companion-purple)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
            >
              {labels.save}
            </button>
            <button
              type="button"
              disabled={!RECRUITMENT_LANDING_PUBLISH_ACTIVATED}
              className="rounded-xl border border-[color:var(--aipify-border)] px-4 py-2 text-sm font-semibold disabled:opacity-50"
              title={labels.recruitmentPublishBlocked}
            >
              {labels.recruitmentPublish}
            </button>
          </div>
          {notice ? (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]" role="status">
              {notice}
            </p>
          ) : (
            <p className="text-sm text-[color:var(--aipify-text-secondary)]">
              {labels.recruitmentSaveBlocked}
            </p>
          )}
        </section>

        <aside className={`${AppLayoutClasses.card} xl:col-span-5 space-y-3`}>
          <h2 className="font-semibold">{labels.recruitmentPreviewTitle}</h2>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.recruitmentFixedHeroNote}
          </p>
          <div className="overflow-hidden rounded-xl border border-[color:var(--aipify-border)]">
            <div className="relative bg-[color:var(--aipify-companion-purple)] px-4 pb-10 pt-6 text-center text-white">
              <p className="text-xs uppercase tracking-wide opacity-90">Aipify</p>
              <div className="mx-auto mt-4 flex h-14 w-14 items-center justify-center rounded-full border-2 border-white/70 bg-white/15 text-xs font-semibold">
                {(draft.companyDisplayName || "SP").trim().slice(0, 2).toUpperCase()}
              </div>
              <p className="mt-3 text-lg font-semibold">
                {draft.headline || labels.recruitmentPreviewHeadlineFallback}
              </p>
              <p className="mt-1 text-sm opacity-90">
                {draft.programDisplayName || labels.fieldProgram}
              </p>
            </div>
            <div className="space-y-2 bg-white px-4 py-4 text-sm">
              <p className="font-semibold">{draft.companyDisplayName || labels.fieldCompany}</p>
              <p className="text-[color:var(--aipify-text-secondary)]">
                {draft.intro || labels.recruitmentPreviewIntroFallback}
              </p>
              {draft.benefitsText ? (
                <p className="whitespace-pre-wrap text-[color:var(--aipify-text-secondary)]">
                  {draft.benefitsText}
                </p>
              ) : null}
              <div className="rounded-xl border border-dashed border-[color:var(--aipify-border)] px-3 py-6 text-center text-[color:var(--aipify-text-muted)]">
                {labels.recruitmentFormPreview}
              </div>
            </div>
          </div>
          <p className="text-xs text-[color:var(--aipify-text-muted)]">
            {labels.recruitmentNoIncomePromise}
          </p>
        </aside>
      </div>

      <ProductOfAipifyFooter module="sales_partner" contentKey="recruitment_settings" />
    </div>
  );
}
