import Link from "next/link";
import { Store } from "lucide-react";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon } from "@/lib/app-portal/hubs/hub-copy";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";

/**
 * APP Partner Marketplace entry — reuses published recruitment listings when Core
 * listing is available. Never invents companies or commission promises.
 */
export default async function PartnerMarketplacePage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const title = t("customerApp.portalStructure.partnerMarketplace.title");
  const description = t("customerApp.portalStructure.partnerMarketplace.description");
  const empty = t("customerApp.portalStructure.partnerMarketplace.empty");
  const kompisHint = t("customerApp.portalStructure.partnerMarketplace.kompisHint");
  const openSell = t("customerApp.portalStructure.partnerMarketplace.openSellAipify");

  return (
    <div className={`${AppLayoutClasses.pagePaddingX} pb-10 pt-0`}>
      <div className={AppLayoutClasses.pageWidth}>
        <AppHubShell
          breadcrumbLabel={common.breadcrumb}
          breadcrumb={[
            { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
            { label: title },
          ]}
          eyebrow=""
          title={title}
          description={description}
        >
          <section className={`${AppLayoutClasses.card} space-y-4 p-6`}>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                <Store aria-hidden className="h-5 w-5" />
              </span>
              <div className="min-w-0 space-y-2">
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{empty}</p>
                <p className="text-sm text-[color:var(--aipify-text-secondary)]">{kompisHint}</p>
                <Link
                  href="/app/sell-aipify"
                  className="inline-flex min-h-10 items-center rounded-[10px] bg-[var(--app-primary,#7C3AED)] px-4 text-sm font-medium text-white"
                >
                  {openSell}
                </Link>
              </div>
            </div>
          </section>
        </AppHubShell>
      </div>
    </div>
  );
}
