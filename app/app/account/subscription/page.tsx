import { SubscriptionWorkspace } from "@/components/app/settings/billing/SubscriptionWorkspace";
import { AppHubShell } from "@/components/app/hubs/AppHubShell";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";
import { hubCommon, hubT } from "@/lib/app-portal/hubs/hub-copy";
import {
  formatHubContextLine,
  resolveHubWorkspaceContext,
} from "@/lib/app-portal/hubs/resolve-workspace-context";
import { buildLicenseCenterLabels } from "@/lib/app/license-labels";
import {
  buildBillingPresentationMaps,
  buildBillingReferenceLabels,
} from "@/lib/commercial-packages";
import { loadSubscriptionProductReads } from "@/lib/commercial-packages/load-kompis-product-access";
import { buildModulesAdminPanelLabels } from "@/lib/commercial-packages/modules-panel-labels";
import { buildPortfolioLabels } from "@/lib/commercial-packages/portfolio-labels";
import { parseSubscriptionTab } from "@/lib/commercial-packages/subscription-tabs";
import { buildEnterpriseInvoicingLabels } from "@/lib/enterprise-invoicing";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { loadWebsiteKompisOwnedSites } from "@/lib/website-kompis-site-context";
import { loadAccountCompanyProfile } from "@/lib/app/account-profile/load-company-profile";
import {
  pickBestInvoiceAddress,
  readStripeCheckoutCustomerAddress,
} from "@/lib/app-commerce/invoice-address-from-payment-events";
import type { CommercialInvoiceProfileRead } from "@/lib/app-commerce/agent2-commercial-read-contract";
import { parseAppOrganizationContext } from "@/lib/tenant/resolve-app-organization-context";

type PageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

/** Authoritative subscription workspace — internal tabs, single sidebar entry. */
export default async function AccountSubscriptionPage({ searchParams }: PageProps) {
  const locale = await getLocale();
  const params = (await searchParams) ?? {};
  const rawTab = typeof params.tab === "string" ? params.tab : Array.isArray(params.tab) ? params.tab[0] : null;
  const initialTab = parseSubscriptionTab(rawTab);

  const dict = await getCustomerAppDictionaryForSplits(locale, [
    "portalStructure",
    "settings",
    "dashboard",
    "core",
    "companion",
  ]);
  const licenseDict = {
    ...dict,
    ...(await getDictionary(locale, ["license"])),
  };
  const t = createTranslator(dict);
  const common = hubCommon(t);
  const ctx = await resolveHubWorkspaceContext();
  const productReads = await loadSubscriptionProductReads();
  const supabase = await createClient();
  let canViewLicenseCenter: boolean | null = null;
  try {
    const permission = await supabase.rpc("has_organization_permission", {
      p_permission_key: "license_center.view",
    });
    if (!permission.error) canViewLicenseCenter = permission.data === true;
  } catch {
    canViewLicenseCenter = null;
  }
  const ownedSites = await loadWebsiteKompisOwnedSites(supabase).catch(() => ({
    sites: [] as Array<{ domain: string }>,
  }));
  const existingWebsiteHostnames = ownedSites.sites.map((site) => site.domain).filter(Boolean);
  const portfolio = buildPortfolioLabels(t);

  let paymentAddress: {
    street: string | null;
    postalCode: string | null;
    city: string | null;
    country: string | null;
  } | null = null;
  let invoiceProfile: CommercialInvoiceProfileRead = {
    quality: "unavailable",
    street: null,
    postalCode: null,
    city: null,
    country: null,
    source: "none",
    placeholderSuppressed: false,
    missingFields: ["street", "postalCode", "city", "country"],
    isCompleteLegalBillingProfile: false,
  };
  try {
    const orgResult = await supabase.rpc("get_app_organization_context");
    const org = parseAppOrganizationContext(orgResult.data);
    const customerId = org.customer_id;
    if (customerId) {
      const admin = createServiceRoleClient();
      const profile = await loadAccountCompanyProfile(admin, customerId);
      const stripeCheckout = await readStripeCheckoutCustomerAddress({
        supabase: admin,
        aipifyCustomerId: customerId,
      });
      const registration =
        profile.readState === "ready"
          ? {
              street: profile.street,
              postalCode: profile.postalCode,
              city: profile.city,
              country: profile.country,
            }
          : null;
      const paymentProfile =
        profile.readState === "ready"
          ? {
              street: profile.invoiceStreet,
              postalCode: profile.invoicePostalCode,
              city: profile.invoiceCity,
              country: profile.invoiceCountry,
            }
          : null;
      const best = pickBestInvoiceAddress({
        registration,
        paymentProfile,
        stripeCheckout,
      });
      invoiceProfile = {
        quality: best.quality,
        street: best.street,
        postalCode: best.postalCode,
        city: best.city,
        country: best.country,
        source: best.source,
        placeholderSuppressed: best.quality === "needs_verification",
        missingFields: best.missingFields,
        isCompleteLegalBillingProfile: best.isCompleteLegalBillingProfile,
      };
      // Only a complete legal billing profile is shown as the verified invoice address.
      // Partial Stripe checkout (e.g. postal+country) must not appear as verified.
      if (best.isCompleteLegalBillingProfile) {
        paymentAddress = {
          street: best.street,
          postalCode: best.postalCode,
          city: best.city,
          country: best.country,
        };
      } else {
        paymentAddress = null;
      }
    }
  } catch {
    paymentAddress = null;
    invoiceProfile = {
      quality: "unavailable",
      street: null,
      postalCode: null,
      city: null,
      country: null,
      source: "none",
      placeholderSuppressed: false,
      missingFields: ["street", "postalCode", "city", "country"],
      isCompleteLegalBillingProfile: false,
    };
  }

  const tabLabels = {
    overview: portfolio.tabOverview,
    products: portfolio.tabProducts,
    store: portfolio.tabStore,
    addons: portfolio.tabAddons,
    capacity: portfolio.tabCapacity,
    sites: portfolio.tabSites,
    license: portfolio.tabLicense,
    invoices: portfolio.tabInvoices,
    payment: portfolio.tabPayment,
  };

  return (
    <AppHubShell
      breadcrumbLabel={common.breadcrumb}
      breadcrumb={[
        { label: common.home, href: FOUNDATION_NAV_BINDINGS.appHome },
        { label: portfolio.centerTitle },
      ]}
      eyebrow={hubT(t, "account.subscriptionEyebrow")}
      title={portfolio.centerTitle}
      description={portfolio.centerSubtitle}
      contextLabel={formatHubContextLine(common, ctx)}
    >
      <Suspense fallback={<AipifyLoader centered />}>
        <SubscriptionWorkspace
          labels={buildBillingReferenceLabels(t)}
          portfolio={portfolio}
          tabLabels={tabLabels}
          license={productReads.license}
          access={productReads.access}
          locale={locale}
          presentation={buildBillingPresentationMaps(dict)}
          initialTab={initialTab}
          modulesLabels={buildModulesAdminPanelLabels(t)}
          licenseLabels={buildLicenseCenterLabels(licenseDict)}
          invoiceLabels={buildEnterpriseInvoicingLabels(t, "customerApp")}
          existingWebsiteHostnames={existingWebsiteHostnames}
          paymentAddress={paymentAddress}
          invoiceProfile={invoiceProfile}
          canViewLicenseCenter={canViewLicenseCenter}
        />
      </Suspense>
    </AppHubShell>
  );
}
