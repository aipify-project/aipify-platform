import { PlatformKompisAssistantMount } from "@/components/platform/platform-kompis/PlatformKompisAssistantMount";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { createTranslator } from "@/lib/i18n/translate";
import type { Locale } from "@/lib/i18n/config";
import { buildPlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";

/**
 * Canonical public aipify.ai Kompis — Platform Kompis Core with workspace=public
 * (public_aipify audience). Replaces the legacy WebsiteCompanionAssistant mount
 * on marketing / kompis-sales layouts. Does not touch Website Kompis Public Chain.
 */
export default async function PublicAipifyKompisMount({ locale }: { locale: Locale | string }) {
  const dict = await getDictionary(locale as Locale, ["platform"]);
  const t = createTranslator(dict);
  const labels = buildPlatformKompisAssistantLabels(t, locale, "public");

  return (
    <PlatformKompisAssistantMount
      labels={labels}
      workspace="public"
      locale={locale}
      experience="platform_premium"
    />
  );
}
