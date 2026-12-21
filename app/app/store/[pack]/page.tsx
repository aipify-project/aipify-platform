import { Suspense } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AppStorePackDetailPanel } from "@/components/app/app-store";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { buildAppStoreLabels } from "@/lib/app-store/labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

type PageProps = { params: Promise<{ pack: string }> };

export default async function AppStorePackPage({ params }: PageProps) {
  const { pack } = await params;
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["marketplace", "portalStructure"]);
  const t = createTranslator(dict);
  const labels = buildAppStoreLabels(t);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${labels.title}`}
        />
      </div>
    <Suspense
      fallback={
        <div className="flex min-h-[320px] items-center justify-center">
          <AipifyLoader centered />
        </div>
      }
    >
      <AppStorePackDetailPanel packKey={pack} labels={labels} />
    </Suspense>
    </div>
  );
}
