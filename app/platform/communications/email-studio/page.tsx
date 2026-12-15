import Link from "next/link";
import { Languages, Mail } from "lucide-react";
import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { PlatformLayoutClasses } from "@/lib/design";
import { COMMERCIAL_READINESS_EMAIL_EVENT_MATRIX } from "@/lib/email-studio/commercial-readiness-event-matrix";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Platform Email Studio hub — inventory of existing system events/templates.
 * Does not create a parallel mailer. Merchant overrides remain in Sales Partner.
 * Delivery stays fail-closed; no send from this page.
 */
export default async function PlatformEmailStudioPage() {
  const locale = await getLocale();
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
