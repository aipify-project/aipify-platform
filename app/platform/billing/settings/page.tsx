import Link from "next/link";
import { CreditCard, FileOutput, Landmark, Percent } from "lucide-react";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { PlatformLayoutClasses } from "@/lib/design";

/**
 * Finance Center — Settings hub.
 * Links only to existing approved capabilities. No new privilege grants.
 */
export default async function PlatformBillingSettingsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const s = "platform.billingCommerceCenter.settingsPage";

  const links = [
    {
      href: "/platform/billing/profiles",
      title: t(`${s}.paymentSettingsTitle`),
      body: t(`${s}.paymentSettingsBody`),
      Icon: CreditCard,
    },
    {
      href: "/platform/billing/customer-identity",
      title: t(`${s}.invoiceIdentityTitle`),
      body: t(`${s}.invoiceIdentityBody`),
      Icon: FileOutput,
    },
    {
      href: "/platform/billing/accounting-integration",
      title: t(`${s}.accountingTitle`),
      body: t(`${s}.accountingBody`),
      Icon: Landmark,
    },
    {
      href: "/platform/billing/tax-rules",
      title: t(`${s}.taxDisplayTitle`),
      body: t(`${s}.taxDisplayBody`),
      Icon: Percent,
    },
  ] as const;

  return (
    <div className="space-y-5 lg:space-y-6">
      <header className={PlatformLayoutClasses.pageHeader}>
        <h1 className={PlatformLayoutClasses.pageTitle}>{t(`${s}.title`)}</h1>
        <p className={PlatformLayoutClasses.pageSubtitle}>{t(`${s}.subtitle`)}</p>
      </header>

      <p className="text-sm text-slate-600">{t(`${s}.scopeNote`)}</p>

      <ul className="grid gap-3 sm:grid-cols-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="flex gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(32,35,54,0.04)] transition hover:border-violet-200 hover:shadow-md sm:p-5"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                <link.Icon className="h-5 w-5" aria-hidden="true" strokeWidth={1.75} />
              </span>
              <span>
                <h2 className="font-medium text-slate-900">{link.title}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{link.body}</p>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
