import Link from "next/link";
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
    },
    {
      href: "/platform/billing/customer-identity",
      title: t(`${s}.invoiceIdentityTitle`),
      body: t(`${s}.invoiceIdentityBody`),
    },
    {
      href: "/platform/billing/accounting-integration",
      title: t(`${s}.accountingTitle`),
      body: t(`${s}.accountingBody`),
    },
    {
      href: "/platform/billing/tax-rules",
      title: t(`${s}.taxDisplayTitle`),
      body: t(`${s}.taxDisplayBody`),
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
              className="block rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_1px_2px_rgba(32,35,54,0.04)] transition hover:border-violet-200 hover:shadow-md sm:p-5"
            >
              <h2 className="font-medium text-slate-900">{link.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{link.body}</p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
