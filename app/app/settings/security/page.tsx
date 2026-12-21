import Link from "next/link";
import { Activity, ChevronRight, KeyRound, ShieldCheck } from "lucide-react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { resolveAppHref } from "@/lib/app/route-aliases";
import { AppLayoutClasses } from "@/lib/design/app-layout";

/**
 * Security overview — only operative destinations (V9).
 * Passkeys / device history stay hidden until Core contracts are live.
 * No invented status badges — only real Core-backed surfaces.
 */
export default async function SecuritySettingsPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "securityHub", ["portalStructure"]);
  const t = createTranslator(dict);
  const p = "customerApp.securityHub";
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  const items = [
    {
      href: resolveAppHref("/app/settings/two-factor"),
      title: t(`${p}.items.signInVerification.title`),
      description: t(`${p}.items.signInVerification.description`),
      icon: <ShieldCheck className="h-5 w-5" aria-hidden />,
    },
    {
      href: resolveAppHref("/app/settings/two-factor"),
      title: t(`${p}.items.recoveryMethods.title`),
      description: t(`${p}.items.recoveryMethods.description`),
      icon: <KeyRound className="h-5 w-5" aria-hidden />,
    },
    {
      href: resolveAppHref("/app/security"),
      title: t(`${p}.items.loginActivity.title`),
      description: t(`${p}.items.loginActivity.description`),
      icon: <Activity className="h-5 w-5" aria-hidden />,
    },
  ];

  return (
    <div className={`${AppLayoutClasses.page} space-y-8`}>
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${t(`${p}.title`)}`}
        />
      </div>
      <div>
        <p className="text-sm font-medium text-aipify-text-secondary">
          <Link href="/app/settings" className="hover:text-violet-700">
            {t(`${p}.breadcrumbSettings`)}
          </Link>
          <span className="mx-1.5 text-aipify-border">/</span>
          <span>{t(`${p}.title`)}</span>
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-aipify-text">{t(`${p}.title`)}</h1>
        <p className="mt-2 max-w-2xl text-aipify-text-secondary">{t(`${p}.subtitle`)}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="group flex items-start gap-4 rounded-2xl border border-aipify-border bg-white p-5 shadow-sm transition hover:border-violet-200 hover:shadow-md"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-100">
              {item.icon}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start justify-between gap-2">
                <span className="text-sm font-semibold text-aipify-text group-hover:text-violet-800">
                  {item.title}
                </span>
                <ChevronRight
                  className="mt-0.5 h-5 w-5 shrink-0 text-slate-300 group-hover:text-violet-600"
                  aria-hidden
                />
              </span>
              <span className="mt-1 block text-sm leading-relaxed text-aipify-text-secondary">
                {item.description}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
