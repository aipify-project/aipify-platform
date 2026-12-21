import Link from "next/link";
import { DesktopCompanionFoundationShell } from "@/components/app/desktop";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { getDesktopCompanionPageLabels } from "@/lib/desktop-companion-foundation/page-labels";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function DesktopKnowledgePage() {
  const locale = await getLocale();
  const labels = await getDesktopCompanionPageLabels();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const knowledgeCenter = t("customerApp.portalStructure.nav.knowledgeCenter");
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  return (
    <DesktopCompanionFoundationShell labels={labels}>
      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <h1 className="text-xl font-semibold">{labels["nav.knowledge"]}</h1>
          <HomeKompisHelpButton
            label={askKompis}
            query={`${askKompis}: ${labels["nav.knowledge"]}`}
          />
        </div>
        <Link href="/app/knowledge-center" className="mt-4 inline-block text-sm text-indigo-700">
          {knowledgeCenter}
        </Link>
      </section>
    </DesktopCompanionFoundationShell>
  );
}
