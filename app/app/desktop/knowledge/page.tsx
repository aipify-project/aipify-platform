import Link from "next/link";
import { DesktopCompanionFoundationShell } from "@/components/app/desktop";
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
  return (
    <DesktopCompanionFoundationShell labels={labels}>
      <section className="rounded-xl border border-gray-200 bg-white p-6">
        <h1 className="text-xl font-semibold">{labels["nav.knowledge"]}</h1>
        <Link href="/app/knowledge-center" className="mt-4 inline-block text-sm text-indigo-700">
          {knowledgeCenter}
        </Link>
      </section>
    </DesktopCompanionFoundationShell>
  );
}
