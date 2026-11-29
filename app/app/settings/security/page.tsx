import Link from "next/link";
import { Activity, ChevronRight, KeyRound, ShieldCheck } from "lucide-react";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { resolveAppHref } from "@/lib/app/route-aliases";
import { AppLayoutClasses } from "@/lib/design/app-layout";

/**
 * Security overview — only operative destinations (V9).
 * Passkeys / device history stay hidden until Core contracts are live.
 */
export default async function SecuritySettingsPage() {
  const dict = await getCustomerAppDictionaryForModule(await getLocale(), "securityHub");
  const t = createTranslator(dict);
  const p = "customerApp.securityHub";

  const items = [
    {
      href: resolveAppHref("/app/settings/two-factor"),
      title: t(`${p}.items.signInVerification.title`),
      description: t(`${p}.items.signInVerification.description`),
      status: t(`${p}.items.signInVerification.status`),
      icon: <ShieldCheck className="h-5 w-5" aria-hidden />,
    },
    {
      href: resolveAppHref("/app/settings/two-factor"),
      title: t(`${p}.items.recoveryMethods.title`),
      description: t(`${p}.items.recoveryMethods.description`),
      status: t(`${p}.items.recoveryMethods.status`),
      icon: <KeyRound className="h-5 w-5" aria-hidden />,
    },
    {
      href: resolveAppHref("/app/security"),
      title: t(`${p}.items.loginActivity.title`),
      description: t(`${p}.items.loginActivity.description`),
      status: t(`${p}.items.loginActivity.status`),
      icon: <Activity className="h-5 w-5" aria-hidden />,
    },
  ];

  return (
    <div className={`${AppLayoutClasses.page} space-y-8`}>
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
              <span className="mt-3 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900 ring-1 ring-inset ring-emerald-200">
                <ShieldCheck className="h-3 w-3" aria-hidden />
                {item.status}
              </span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
