import { PlatformCustomersHubShell } from "@/components/platform/customers/PlatformCustomersHubShell";
import { PlatformUserRegistryPanel } from "@/components/platform/platform-portal/PlatformUserRegistryPanel";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function PlatformCustomersUsersPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);
  const prefix = "platform.customersHub.userRegistry";

  return (
    <PlatformCustomersHubShell>
      <PlatformUserRegistryPanel
        locale={locale}
        labels={{
          title: t(`${prefix}.title`),
          subtitle: t(`${prefix}.subtitle`),
          searchPlaceholder: t(`${prefix}.searchPlaceholder`),
          search: t(`${prefix}.search`),
          loading: t(`${prefix}.loading`),
          error: t(`${prefix}.error`),
          retry: t(`${prefix}.retry`),
          empty: t(`${prefix}.empty`),
          total: t(`${prefix}.total`),
          unavailable: t(`${prefix}.unavailable`),
          truncated: t(`${prefix}.truncated`),
          email: t(`${prefix}.email`),
          name: t(`${prefix}.name`),
          created: t(`${prefix}.created`),
          lastSignIn: t(`${prefix}.lastSignIn`),
          confirmed: t(`${prefix}.confirmed`),
          unconfirmed: t(`${prefix}.unconfirmed`),
          memberships: t(`${prefix}.memberships`),
          noMembership: t(`${prefix}.noMembership`),
          seller: t(`${prefix}.seller`),
          previous: t(`${prefix}.previous`),
          next: t(`${prefix}.next`),
        }}
      />
    </PlatformCustomersHubShell>
  );
}
