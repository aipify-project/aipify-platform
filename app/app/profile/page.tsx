import { AppCustomerProfilePanel } from "@/components/app/account-profile/AppCustomerProfilePanel";
import { AppHomeGrowthAndGuidance } from "@/components/app/home/AppHomeGrowthAndGuidance";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { buildAccountProfileLabels } from "@/lib/app/account-profile";
import { loadAccountProfileView } from "@/lib/app/account-profile/load";
import { parseAccountProfileTab } from "@/lib/app/account-profile/tabs";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon } from "@/lib/app-portal/hubs/hub-copy";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildCspBankPanelLabels } from "@/lib/partners-portal/csp-section-labels";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function CustomerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForSplits(locale, ["portalStructure"]);
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const labels = buildAccountProfileLabels(t);
  const view = await loadAccountProfileView();
  const params = await searchParams;
  const activeTab = parseAccountProfileTab(params.tab);

  if (!view) {
    redirect(`/login?next=${FOUNDATION_NAV_BINDINGS.accountProfile}`);
  }

  const partnersDict = await getDictionary(locale, ["partnersPortal"]);
  const bankLabels = buildCspBankPanelLabels(createTranslator(partnersDict));

  return (
    // Match Kundeservice (`/app/support/requests`): pagePaddingX around pageWidth content.
    <div className={`${AppLayoutClasses.pagePaddingX} pb-10 pt-0`}>
      <div className={AppLayoutClasses.pageWidth}>
        <AppHubShell
          breadcrumbLabel={common.breadcrumb}
          breadcrumb={[
            { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
            { label: labels.title },
          ]}
          eyebrow=""
          title={labels.title}
          description={labels.description}
        >
          <AppCustomerProfilePanel
            view={view}
            labels={labels}
            locale={locale}
            activeTab={activeTab}
            bankLabels={bankLabels}
          />
          {activeTab === "company" ? (
            <div className="mt-6">
              <AppHomeGrowthAndGuidance locale={locale} showCompanyGuidance showGrowth={false} />
            </div>
          ) : null}
        </AppHubShell>
      </div>
    </div>
  );
}
