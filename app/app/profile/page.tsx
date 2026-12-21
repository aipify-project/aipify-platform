import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { AppCustomerProfilePanel } from "@/components/app/account-profile/AppCustomerProfilePanel";
import { MerchantSellerWorkspaceNavLoader } from "@/components/app/sales-partner-commercial/MerchantSellerWorkspaceNavLoader";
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
import { preparePublicSellerSalesJourney } from "@/lib/platform/public-seller-canonical-csp";
import { sellerApplicationDisplayStatusLabel } from "@/lib/sales-partner-commercial-product/pending-seller-route-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function CustomerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const locale = await getLocale();
  const [customerDict, shellDict] = await Promise.all([
    getCustomerAppDictionaryForSplits(locale, ["portalStructure"]),
    getDictionary(locale, ["shell"]),
  ]);
  const dict = { ...customerDict, ...shellDict };
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const labels = buildAccountProfileLabels(t);
  const supabase = await createClient();
  const sessionUser = await getAuthenticatedUserFromSession(supabase);
  if (sessionUser) {
    try {
      await preparePublicSellerSalesJourney({ supabase, authUserId: sessionUser.id });
    } catch {
      // Profile view still loads; payout stays fail-closed until Core identity is readable.
    }
  }
  const view = await loadAccountProfileView();
  const params = await searchParams;
  const activeTab = parseAccountProfileTab(params.tab);

  if (!view) {
    redirect(`/login?next=${FOUNDATION_NAV_BINDINGS.accountProfile}`);
  }
  if (view.relationship.sellerStatus.value) {
    const statusKey = view.relationship.sellerStatus.value;
    view.relationship.sellerStatus.value = sellerApplicationDisplayStatusLabel(statusKey, t);
  }
  if (view.relationship.sellerCertification.value) {
    const certKey = view.relationship.sellerCertification.value.trim().toLowerCase();
    const remaining = ["pending", "not_started", "in_progress", ""].includes(certKey) ||
      !["passed", "certified", "verified"].includes(certKey);
    view.relationship.sellerCertification.value = remaining
      ? t("shell.appGrowth.certificationRemaining")
      : t("shell.appGrowth.certificationComplete");
  }

  const partnersDict = await getDictionary(locale, ["partnersPortal"]);
  const bankLabels = buildCspBankPanelLabels(createTranslator(partnersDict));
  const shellT = t;
  const countryChoiceLabels = {
    chooseCountry: shellT("shell.appGrowth.chooseCountry"),
    countryLabel: shellT("shell.appGrowth.countryLabel"),
    saveCountry: shellT("shell.appGrowth.saveCountry"),
    saved: shellT("shell.appGrowth.saved"),
    saveFailed: shellT("shell.appGrowth.saveFailed"),
    legalCountryNote: shellT("shell.appGrowth.legalCountryNote"),
    disclaimer: shellT("shell.appGrowth.disclaimer"),
    norwayHint: shellT("shell.appGrowth.norwayHint"),
  };

  return (
    // Match Kundeservice (`/app/support/requests`): pagePaddingX around pageWidth content.
    <div className={`${AppLayoutClasses.pagePaddingX} pb-10 pt-0`}>
      <div className={AppLayoutClasses.pageWidth}>
        <MerchantSellerWorkspaceNavLoader />
        <AppHubShell
          breadcrumbLabel={common.breadcrumb}
          breadcrumb={[
            { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
            { label: view.sellerApplicant ? labels.sellerTitle : labels.title },
          ]}
          eyebrow=""
          title={view.sellerApplicant ? labels.sellerTitle : labels.title}
          description={view.sellerApplicant ? labels.sellerDescription : labels.description}
        >
          <div className="mb-4 flex justify-end">
            <HomeKompisHelpButton
              label={t("customerApp.portalStructure.knowledge.askCompanion")}
              query={`${t("customerApp.portalStructure.knowledge.askCompanion")}: ${
                view.sellerApplicant ? labels.sellerTitle : labels.title
              }`}
            />
          </div>
          <AppCustomerProfilePanel
            view={view}
            labels={labels}
            locale={locale}
            activeTab={activeTab}
            bankLabels={bankLabels}
            countryChoiceLabels={countryChoiceLabels}
          />
        </AppHubShell>
      </div>
    </div>
  );
}
