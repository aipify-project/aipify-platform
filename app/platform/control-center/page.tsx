import Link from "next/link";
import { Activity, Bot, Languages, Lock, Mail, Shield } from "lucide-react";
import { PlatformPageFrame } from "@/components/platform/PlatformPageFrame";
import { PlatformLayoutClasses } from "@/lib/design";
import { buildPlatformControlCenterViewModel } from "@/lib/platform/control-center/view-model";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * PKG-M1 Platform Control Center — read-only (Agent 3).
 * Engine inventory from sealed master registry. Communication gates visible.
 * Robot health and privileged controls are design-only — never start robots.
 * Kompis tone: calm, helpful, no overclaim.
 */
export default async function PlatformControlCenterPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const vm = buildPlatformControlCenterViewModel();
  const rh = vm.robotHealth;

  return (
    <PlatformPageFrame>
      <div className={PlatformLayoutClasses.pageHeader}>
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED] ring-1 ring-[#E4D9FD]">
            <Activity className="h-5 w-5" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <div>
            <h1 className={PlatformLayoutClasses.pageTitle}>{t("platform.controlCenter.title")}</h1>
            <p className={PlatformLayoutClasses.pageSubtitle}>
              {t("platform.controlCenter.subtitle")}
            </p>
          </div>
        </div>
        <p className="mt-4 rounded-2xl border border-slate-200/80 bg-slate-50/80 px-5 py-4 text-sm text-slate-800">
          {t("platform.controlCenter.kompisHint")}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {t("platform.controlCenter.contractVersionLabel")}: {vm.contractVersion}
        </p>
      </div>

      <section className={`${PlatformLayoutClasses.card} mt-8`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <Shield className="h-5 w-5 text-[#7C3AED]" aria-hidden="true" />
          {t("platform.controlCenter.gatesTitle")}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{t("platform.controlCenter.gatesHint")}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {vm.communicationGates.map((gate) => (
            <li
              key={gate.id}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm"
            >
              <span className="font-medium text-slate-800">{t(gate.labelKey)}</span>
              <span className="inline-flex items-center gap-1.5 text-slate-700">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {gate.armed
                  ? t("platform.controlCenter.gateArmed")
                  : t("platform.controlCenter.gateDisarmed")}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${PlatformLayoutClasses.card} mt-8`}>
        <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
          <Bot className="h-5 w-5 text-[#7C3AED]" aria-hidden="true" />
          {t("platform.controlCenter.robotHealth.title")}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{t("platform.controlCenter.robotHealth.hint")}</p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <div className="font-medium text-slate-800">
              {t("platform.controlCenter.robotHealth.statusLabel")}
            </div>
            <div className="mt-1 text-slate-700">
              {rh.healthClass === "inactive"
                ? t("platform.controlCenter.robotHealth.statusInactive")
                : t("platform.controlCenter.robotHealth.statusUnknown")}
            </div>
          </li>
          <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <div className="font-medium text-slate-800">
              {t("platform.controlCenter.robotHealth.lastRunLabel")}
            </div>
            <div className="mt-1 text-slate-700">
              {t("platform.controlCenter.robotHealth.unverified")}
            </div>
          </li>
          <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <div className="font-medium text-slate-800">
              {t("platform.controlCenter.robotHealth.jobCountsLabel")}
            </div>
            <div className="mt-1 text-slate-700">
              {t("platform.controlCenter.robotHealth.unverified")}
            </div>
          </li>
          <li className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
            <div className="font-medium text-slate-800">
              {t("platform.controlCenter.robotHealth.deadLetterLabel")}
            </div>
            <div className="mt-1 text-slate-700">
              {rh.deadLetterSupportedInContract
                ? t("platform.controlCenter.robotHealth.deadLetterContractOnly")
                : t("platform.controlCenter.robotHealth.unverified")}
            </div>
          </li>
        </ul>
        <p className="mt-4 text-sm text-slate-600">{t(rh.physicalRoutingNoteKey)}</p>
        <p className="mt-2 text-sm text-slate-600">
          {rh.durablePersistenceVerified
            ? t("platform.controlCenter.robotHealth.durableVerified")
            : t("platform.controlCenter.robotHealth.durableUnverified")}
        </p>
      </section>

      <section className={`${PlatformLayoutClasses.card} mt-8`}>
        <h2 className="text-lg font-semibold text-slate-900">
          {t("platform.controlCenter.privileged.title")}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{t("platform.controlCenter.privileged.hint")}</p>
        <ul className="mt-4 space-y-2 text-sm text-slate-700">
          <li>{t("platform.controlCenter.privileged.confirmation")}</li>
          <li>{t("platform.controlCenter.privileged.audit")}</li>
          <li>{t("platform.controlCenter.privileged.roleGate")}</li>
          <li>{t("platform.controlCenter.privileged.unavailable")}</li>
        </ul>
      </section>

      <section className={`${PlatformLayoutClasses.card} mt-8`}>
        <h2 className="text-lg font-semibold text-slate-900">
          {t("platform.controlCenter.linksTitle")}
        </h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {vm.quickLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:border-[#7C3AED]/40"
            >
              {link.href.includes("language") ? (
                <Languages className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              ) : (
                <Mail className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
              )}
              {t(link.labelKey)}
            </Link>
          ))}
        </div>
        <h3 className="mt-6 text-sm font-semibold text-slate-900">
          {t("platform.controlCenter.opsLinksTitle")}
        </h3>
        <div className="mt-3 flex flex-wrap gap-3">
          {vm.opsHubLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 hover:border-[#7C3AED]/40"
            >
              {t(link.labelKey)}
            </Link>
          ))}
        </div>
      </section>

      <section className={`${PlatformLayoutClasses.card} mt-8`}>
        <h2 className="text-lg font-semibold text-slate-900">
          {t("platform.controlCenter.inventoryTitle")}
        </h2>
        <p className="mt-2 text-sm text-slate-600">{t("platform.controlCenter.inventoryHint")}</p>
        <div className="mt-6 overflow-x-auto">
          <table className="min-w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="py-2 pr-4 font-medium">{t("platform.controlCenter.columns.engine")}</th>
                <th className="py-2 pr-4 font-medium">{t("platform.controlCenter.columns.readiness")}</th>
                <th className="py-2 pr-4 font-medium">{t("platform.controlCenter.columns.evidence")}</th>
                <th className="py-2 pr-4 font-medium">{t("platform.controlCenter.columns.health")}</th>
                <th className="py-2 font-medium">{t("platform.controlCenter.columns.layer")}</th>
              </tr>
            </thead>
            <tbody>
              {vm.engines.map((engine) => (
                <tr key={engine.id} className="border-b border-slate-100 align-top">
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-900">{engine.title}</div>
                    <div className="text-xs text-slate-500">{engine.id}</div>
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{engine.catalogReadiness}</td>
                  <td className="py-3 pr-4 text-slate-700">{engine.runtimeEvidence}</td>
                  <td className="py-3 pr-4 text-slate-700">{engine.healthClass}</td>
                  <td className="py-3 text-slate-700">{engine.ownerLayer}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </PlatformPageFrame>
  );
}
