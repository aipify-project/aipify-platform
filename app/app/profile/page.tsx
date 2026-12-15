import { AppCustomerProfilePanel } from "@/components/app/account-profile/AppCustomerProfilePanel";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { buildAccountProfileLabels } from "@/lib/app/account-profile";
import { buildAccountProfileCompletion } from "@/lib/app/account-profile/completion";
import { loadAccountProfileView } from "@/lib/app/account-profile/load";
import { loadAccountCompanyProfile } from "@/lib/app/account-profile/load-company-profile";
import { parseAccountProfileTab } from "@/lib/app/account-profile/tabs";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon } from "@/lib/app-portal/hubs/hub-copy";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import {
  getCustomerAppDictionaryForSplits,
  getDictionary,
} from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { buildCspBankPanelLabels } from "@/lib/partners-portal/csp-section-labels";
import { resolveSalesPartnerNavAccess } from "@/lib/sales-partner-commercial-product/license-nav-access";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Contact-only APP company write candidate is not LIVE — fail closed with gated messaging. */
const COMPANY_CONTACT_WRITE_LIVE = false;

export default async function CustomerProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const locale = await getLocale();
  const [customerDict, partnersDict] = await Promise.all([
    getCustomerAppDictionaryForSplits(locale, ["portalStructure"]),
    getDictionary(locale, ["partnersPortal"]),
  ]);
  const dict = { ...customerDict, ...partnersDict };
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const labels = buildAccountProfileLabels(t);
  const view = await loadAccountProfileView();
  const params = await searchParams;

  if (!view) {
    redirect(`/login?next=${FOUNDATION_NAV_BINDINGS.accountProfile}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const orgResult = await supabase.rpc("get_app_organization_context");
  const context = parseAppOrganizationContext(orgResult.data);
  const tenantId =
    context.state === "ready" ? context.customer_id ?? context.organization_id : null;
  const sellerNav =
    user != null
      ? await resolveSalesPartnerNavAccess(supabase, user.id, tenantId)
      : {
          authorized: false,
          growthAuthorized: false,
          commercialAuthorized: false,
          source: "none" as const,
        };
  const allowPayout = sellerNav.authorized === true;

  let company = null;
  if (context.state === "ready" && context.customer_id) {
    try {
      company = await loadAccountCompanyProfile(
        createServiceRoleClient(),
        context.customer_id,
      );
    } catch {
      company = null;
    }
  }

  const completion = buildAccountProfileCompletion({
    view,
    company,
    sellerAuthorized: sellerNav.authorized,
    verificationStatus: company?.verificationStatus ?? null,
    companyWriteGatePending: !COMPANY_CONTACT_WRITE_LIVE,
  });

  const activeTab = parseAccountProfileTab(params.tab, { allowPayout });
  const bankLabels = allowPayout ? buildCspBankPanelLabels(t) : null;

  return (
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
            completion={completion}
            allowPayout={allowPayout}
            bankLabels={bankLabels}
          />
        </AppHubShell>
      </div>
    </div>
  );
}
