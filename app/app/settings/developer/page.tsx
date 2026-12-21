import Link from "next/link";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { DeveloperSettingsPanel } from "@/components/app/install-engine";
import { PlatformEmptyState } from "@/components/platform/PlatformEmptyState";
import { requireAppSettingsOwnerAdminAccess } from "@/lib/app/settings/require-settings-owner-admin";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { lookupDictionaryString } from "@/lib/i18n/lookup-dictionary-string";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AppDeveloperSettingsPage() {
  const locale = await getLocale();
  const dict = {
    ...(await getCustomerAppDictionaryForSplits(locale, ["settings", "portalStructure"])),
    ...(await getDictionary(locale, ["install", "settings", "branding"])),
  };
  const t = createTranslator(dict);
  const p = "customerApp.settings";
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const developerTitle = t("install.modern.developer.title");
  const settingsLabel =
    lookupDictionaryString(dict, `${p}.title`) ?? t("install.modern.developer.nav");

  const supabase = await createClient();
  const access = await requireAppSettingsOwnerAdminAccess(supabase);
  if (!access.ok) {
    if (access.reason === "unauthenticated") {
      redirect("/login?next=/app/settings/developer");
    }
    return (
      <div className={AppLayoutClasses.page}>
        <PlatformEmptyState
          title={t(`${p}.organizationSettingsAccess.deniedTitle`)}
          message={t(`${p}.organizationSettingsAccess.deniedBody`)}
          primaryAction={{
            label: t(`${p}.organizationSettingsAccess.backToApp`),
            href: "/app",
          }}
        />
      </div>
    );
  }

  return (
    <div className={`${AppLayoutClasses.page} space-y-6`}>
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${developerTitle}`}
        />
      </div>
      <div>
        <p className="text-sm font-medium text-aipify-text-secondary">
          <Link href="/app/settings" className="hover:text-violet-700">
            {settingsLabel}
          </Link>
          <span className="mx-1.5">/</span>
          <span>{t("install.modern.developer.title")}</span>
        </p>
      </div>
      <DeveloperSettingsPanel
        labels={{
          title: t("install.modern.developer.title"),
          subtitle: t("install.modern.developer.subtitle"),
          loading: t("install.loading"),
          empty: t("install.modern.developer.empty"),
          pulseLabel: t("branding.pulseLabel"),
          advancedNotice: t("install.modern.developer.advancedNotice"),
          tokens: t("install.modern.developer.tokens"),
          tokensHint: t("install.modern.developer.tokensHint"),
          rotate: t("install.modern.developer.rotate"),
          rotating: t("install.modern.developer.rotating"),
          rotated: t("install.modern.developer.rotated"),
          rotateError: t("install.modern.developer.rotateError"),
          rotateConfirm: t("install.modern.developer.rotateConfirm"),
          diagnostics: t("install.modern.developer.diagnostics"),
          diagnosticsHint: t("install.modern.developer.diagnosticsHint"),
          securityRules: t("install.modern.developer.securityRules"),
          installations: t("install.modern.developer.installations"),
          noInstallations: t("install.modern.developer.noInstallations"),
          tokenMasked: t("install.modern.developer.tokenMasked"),
        }}
      />
    </div>
  );
}
