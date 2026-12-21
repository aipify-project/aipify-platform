import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { NotificationInboxPanel } from "@/components/app/notifications/NotificationInboxPanel";
import { buildNotificationInboxPageLabels } from "@/lib/app/notifications/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function NotificationsInboxPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure", "settings"]);
  const t = createTranslator(dict);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const title = t("customerApp.portalStructure.pages.notificationInbox.title");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${title}`}
        />
      </div>
      <NotificationInboxPanel labels={buildNotificationInboxPageLabels(t)} locale={locale} />
    </div>
  );
}
