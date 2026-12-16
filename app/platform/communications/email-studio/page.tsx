import Link from "next/link";
import { Languages, Mail } from "lucide-react";
import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { PlatformEmailStudioWorkspace } from "@/components/platform/communications/PlatformEmailStudioWorkspace";
import { PlatformMarketingCenterPanel } from "@/components/platform/communications/PlatformMarketingCenterPanel";
import { PlatformNewsletterPanel } from "@/components/platform/communications/PlatformNewsletterPanel";
import { PlatformLayoutClasses } from "@/lib/design";
import { COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX } from "@/lib/email-studio/commercial-readiness-event-matrix";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";

/**
 * Platform Email Studio hub — functional workspace + newsletter management.
 * Merchant overrides remain in Sales Partner. Delivery stays fail-closed.
 */
export default async function PlatformEmailStudioPage() {
  const locale = (await getLocale()) as Locale;
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <PlatformPageFrame>
      <div className={PlatformLayoutClasses.pageHeader}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED] ring-1 ring-[#E4D9FD]">
            <Mail className="h-5 w-5" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <div>
            <h1 className={PlatformLayoutClasses.pageTitle}>{t("platform.emailStudio.title")}</h1>
            <p className={PlatformLayoutClasses.pageSubtitle}>
              {t("platform.emailStudio.subtitle")}
            </p>
          </div>
        </div>
        <p className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-5 py-4 text-sm text-slate-800">
          {t("platform.emailStudio.kompisHint")}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/platform/language-center"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:border-[#7C3AED]/40"
          >
            <Languages className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
            {t("platform.emailStudio.languageCenterCta")}
          </Link>
        </div>
      </div>

      <PlatformEmailStudioWorkspace
        labels={{
          workspaceTitle: t("platform.emailStudio.workspace.title"),
          workspaceHint: t("platform.emailStudio.workspace.hint"),
          libraryTitle: t("platform.emailStudio.workspace.library"),
          editorTitle: t("platform.emailStudio.workspace.editor"),
          previewTitle: t("platform.emailStudio.workspace.preview"),
          localeLabel: t("platform.emailStudio.workspace.locale"),
          subjectLabel: t("platform.emailStudio.workspace.subject"),
          headingLabel: t("platform.emailStudio.workspace.heading"),
          bodyLabel: t("platform.emailStudio.workspace.body"),
          kompisTitle: t("platform.emailStudio.workspace.kompis"),
          applyKompis: t("platform.emailStudio.workspace.applyKompis"),
          markReviewed: t("platform.emailStudio.workspace.markReviewed"),
          markApproved: t("platform.emailStudio.workspace.markApproved"),
          resetOriginal: t("platform.emailStudio.workspace.resetOriginal"),
          sendDisarmed: t("platform.emailStudio.workspace.sendDisarmed"),
          merchantStudioCta: t("platform.emailStudio.workspace.merchantStudio"),
          languageCenterCta: t("platform.emailStudio.languageCenterCta"),
          translationsTitle: t("platform.emailStudio.workspace.translations"),
          generateTranslations: t("platform.emailStudio.workspace.generateTranslations"),
          noSelection: t("platform.emailStudio.workspace.noSelection"),
          approvalLabel: t("platform.emailStudio.workspace.approval"),
          sectionsTitle: t("platform.emailStudio.workspace.sections"),
          historyTitle: t("platform.emailStudio.workspace.history"),
          saveDraft: t("platform.emailStudio.workspace.saveDraft"),
          reloadDraft: t("platform.emailStudio.workspace.reloadDraft"),
          persistenceCore: t("platform.emailStudio.workspace.persistenceCore"),
          persistenceSession: t("platform.emailStudio.workspace.persistenceSession"),
          persistenceNotPublished: t("platform.emailStudio.workspace.persistenceNotPublished"),
          blockerPlatformCompany: t("platform.emailStudio.workspace.blockerPlatformCompany"),
          blockerCoreRelation: t("platform.emailStudio.workspace.blockerCoreRelation"),
          blockerPersistenceClosed: t("platform.emailStudio.workspace.blockerPersistenceClosed"),
          blockerUnknownTemplate: t("platform.emailStudio.workspace.blockerUnknownTemplate"),
          blockerServiceRole: t("platform.emailStudio.workspace.blockerServiceRole"),
          saveFailed: t("platform.emailStudio.workspace.saveFailed"),
        }}
      />

      <PlatformNewsletterPanel
        locale={locale}
        labels={{
          title: t("platform.emailStudio.newsletter.title"),
          hint: t("platform.emailStudio.newsletter.hint"),
          scheduleTitle: t("platform.emailStudio.newsletter.schedule"),
          audienceTitle: t("platform.emailStudio.newsletter.audience"),
          productsTitle: t("platform.emailStudio.newsletter.products"),
          introLabel: t("platform.emailStudio.newsletter.intro"),
          previewTitle: t("platform.emailStudio.newsletter.preview"),
          markReviewed: t("platform.emailStudio.newsletter.markReviewed"),
          markApproved: t("platform.emailStudio.newsletter.markApproved"),
          pause: t("platform.emailStudio.newsletter.pause"),
          disarmed: t("platform.emailStudio.newsletter.disarmed"),
          unverifiedCount: t("platform.emailStudio.newsletter.unverifiedCount"),
          nextOccurrence: t("platform.emailStudio.newsletter.nextOccurrence"),
        }}
      />

      <PlatformMarketingCenterPanel
        locale={locale}
        labels={{
          title: t("platform.emailStudio.marketing.title"),
          hint: t("platform.emailStudio.marketing.hint"),
          disarmed: t("platform.emailStudio.marketing.disarmed"),
          create: t("platform.emailStudio.marketing.create"),
          audience: t("platform.emailStudio.marketing.audience"),
          evidence: t("platform.emailStudio.marketing.evidence"),
          markReviewed: t("platform.emailStudio.marketing.markReviewed"),
          markApproved: t("platform.emailStudio.marketing.markApproved"),
          pause: t("platform.emailStudio.marketing.pause"),
          kindLabel: t("platform.emailStudio.marketing.kindLabel"),
          introLabel: t("platform.emailStudio.marketing.introLabel"),
          eligibleSample: t("platform.emailStudio.marketing.eligibleSample"),
          audienceBreakdown: t("platform.emailStudio.marketing.audienceBreakdown"),
          localeBreakdown: t("platform.emailStudio.marketing.localeBreakdown"),
          lifecycleLabel: t("platform.emailStudio.marketing.lifecycleLabel"),
          attributionLabel: t("platform.emailStudio.marketing.attributionLabel"),
          productsLabel: t("platform.emailStudio.marketing.productsLabel"),
          productsNone: t("platform.emailStudio.marketing.productsNone"),
          kinds: {
            newsletter: t("platform.emailStudio.marketing.kinds.newsletter"),
            product_recommendation: t(
              "platform.emailStudio.marketing.kinds.product_recommendation",
            ),
            upgrade: t("platform.emailStudio.marketing.kinds.upgrade"),
            cross_sell: t("platform.emailStudio.marketing.kinds.cross_sell"),
            seller_announcement: t(
              "platform.emailStudio.marketing.kinds.seller_announcement",
            ),
            onboarding_nurture: t(
              "platform.emailStudio.marketing.kinds.onboarding_nurture",
            ),
          },
        }}
      />

      <section className={`${PlatformLayoutClasses.card} mt-8`}>
        <h2 className="text-lg font-semibold text-slate-900">
          {t("platform.emailStudio.matrixTitle")}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{t("platform.emailStudio.matrixHint")}</p>
        <p className="mt-2 text-sm text-slate-600">{t("platform.emailStudio.merchantHint")}</p>

        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2 pr-4 font-medium">{t("platform.emailStudio.columns.event")}</th>
                <th className="py-2 pr-4 font-medium">
                  {t("platform.emailStudio.columns.template")}
                </th>
                <th className="py-2 pr-4 font-medium">
                  {t("platform.emailStudio.columns.status")}
                </th>
                <th className="py-2 pr-4 font-medium">{t("platform.emailStudio.columns.gate")}</th>
                <th className="py-2 font-medium">{t("platform.emailStudio.columns.notes")}</th>
              </tr>
            </thead>
            <tbody>
              {COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX.map((row) => (
                <tr key={row.eventId} className="border-b border-slate-100 align-top">
                  <td className="py-3 pr-4 font-medium text-slate-900">{row.briefLabel}</td>
                  <td className="py-3 pr-4 text-slate-700">
                    {row.templateKey ?? t("platform.emailStudio.templateUnavailable")}
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{row.templateStatus}</td>
                  <td className="py-3 pr-4 text-slate-700">{row.sendGate}</td>
                  <td className="py-3 text-slate-600">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </PlatformPageFrame>
  );
}
