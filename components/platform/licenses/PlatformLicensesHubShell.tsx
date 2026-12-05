import { Suspense, type ReactNode } from "react";
import { PlatformLicensesHubTabs } from "@/components/platform/licenses/PlatformLicensesHubTabs";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PlatformLicensesHubShellProps = {
  children: ReactNode;
};

export async function PlatformLicensesHubShell({
  children,
}: PlatformLicensesHubShellProps) {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <div className="space-y-4" data-license-center="v1">
      <Suspense fallback={null}>
        <PlatformLicensesHubTabs
          ariaLabel={t("platform.licensesHub.tabsAria")}
          title={t("platform.licensesHub.title")}
          subtitle={t("platform.licensesHub.subtitle")}
          labels={{
            overview: t("platform.licensesHub.tabs.overview"),
            register: t("platform.licensesHub.tabs.register"),
            entitlements: t("platform.licensesHub.tabs.entitlements"),
            installations: t("platform.licensesHub.tabs.installations"),
            domains: t("platform.licensesHub.tabs.domains"),
            history: t("platform.licensesHub.tabs.history"),
            openCustomers: t("platform.licensesHub.openCustomers"),
          }}
        />
      </Suspense>
      {children}
    </div>
  );
}
