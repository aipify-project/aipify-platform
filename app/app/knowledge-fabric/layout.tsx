import type { ReactNode } from "react";
import { KnowledgeFabricCenterNav } from "@/components/app/knowledge-fabric-center";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { buildKnowledgeFabricCenterLabels } from "@/lib/knowledge-fabric-center-engine/labels";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function KnowledgeFabricCenterLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "knowledgeFabricCenter", [
    "portalStructure",
  ]);
  const t = createTranslator(dict);
  const labels = buildKnowledgeFabricCenterLabels(t);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">{labels.title}</h1>
          <p className="mt-2 text-gray-600">{labels.subtitle}</p>
        </div>
        <HomeKompisHelpButton
          label={labels.askKompis}
          query={`${labels.askKompis}: ${labels.title}`}
        />
      </div>
      <KnowledgeFabricCenterNav labels={labels.sections} ariaLabel={labels.title} />
      {children}
    </div>
  );
}
