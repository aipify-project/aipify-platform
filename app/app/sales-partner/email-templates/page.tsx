import { redirect } from "next/navigation";
import { CertifiedSalesPartnerEmailTemplatesPanel } from "@/components/partners-portal/CertifiedSalesPartnerEmailTemplatesPanel";
import { resolveCommercialPanelAccess } from "@/lib/app-commerce/commercial-panel-access";
import { publicEmailAvatarUrl } from "@/lib/certified-sales-partner/email-crm/signature";
import { cspProductDisplayName } from "@/lib/certified-sales-partner/product-catalog-display";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import {
  isMerchantSellerAccess,
  MERCHANT_SELLER_HOME_PATH,
  shouldUseTenantCommercialOwnerSurface,
} from "@/lib/sales-partner-commercial-product/is-tenant-commercial-access";
import { createClient } from "@/lib/supabase/server";
import { getAuthenticatedUserFromSession } from "@/lib/supabase/session-auth";

/** Marketing email templates — native APP host for Aipify sellers. */
export default async function SalesPartnerEmailTemplatesPage() {
  const access = await resolveCommercialPanelAccess();
  if (access.kind === "unauthorized") {
    redirect("/login?next=/app/sales-partner/email-templates");
  }
  if (access.kind === "unavailable" || access.kind === "denied") {
    const { hasApprovedPersonalSellerHost, renderSellerPageUnavailable } = await import(
      "@/lib/app/approved-seller-native-host"
    );
    if (!(await hasApprovedPersonalSellerHost())) {
      return renderSellerPageUnavailable();
    }
  }

  if (shouldUseTenantCommercialOwnerSurface(access)) {
    redirect("/app/sales-partner/settings?tab=communication");
  }
  if (isMerchantSellerAccess(access)) {
    redirect(MERCHANT_SELLER_HOME_PATH);
  }

  const supabase = await createClient();
  const user = await getAuthenticatedUserFromSession(supabase);
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const companyName =
    typeof meta.company_name === "string"
      ? meta.company_name
      : typeof meta.company === "string"
        ? meta.company
        : "";
  const contactEmail = user?.email ?? "";
  const rawAvatar = [meta.avatar_url, meta.profile_image_url, meta.picture].find(
    (value) => typeof value === "string",
  ) as string | undefined;
  const avatarUrl = publicEmailAvatarUrl(rawAvatar) || null;

  return renderAppSellerSection({
    titleKey: "templatesTitle",
    subtitleKey: "templatesIntro",
    children: ({ locale, t, tApp }) => {
      const p = "partnersPortal.certifiedSalesPartner.emailTemplates";
      return (
        <CertifiedSalesPartnerEmailTemplatesPanel
          hideHeader
          labels={{
            title: t(`${p}.title`),
            intro: tApp("customerApp.salesPartnerCommercial.approvedSeller.templatesIntro"),
            productLabel: t(`${p}.productLabel`),
            templateTypeLabel: t(`${p}.templateTypeLabel`),
            localeLabel: t(`${p}.localeLabel`),
            localeNote: tApp("customerApp.salesPartnerCommercial.approvedSeller.templatesLocaleNote"),
            localeUnavailable: t(`${p}.localeUnavailable`),
            recipientLabel: t(`${p}.recipientLabel`),
            recipientHint: tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.templatesRecipientHint",
            ),
            previewTitle: t(`${p}.previewTitle`),
            sendCta: t(`${p}.sendCta`),
            sendLockedTitle: t(`${p}.sendLockedTitle`),
            sendLockedBody: tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.templatesSendLockedBody",
            ),
            consentLabel: t(`${p}.consentLabel`),
            certRequired: tApp(
              "customerApp.salesPartnerCommercial.approvedSeller.templatesCertRequired",
            ),
            noTemplates: t(`${p}.noTemplates`),
            previewSubject: t(`${p}.previewSubject`),
            inboxLink: t(`${p}.inboxLink`),
            copySubject: t(`${p}.copySubject`),
            copyBody: t(`${p}.copyBody`),
            copyWithLink: t(`${p}.copyWithLink`),
            copied: t(`${p}.copied`),
            copyFailed: t(`${p}.copyFailed`),
            linkUnavailable: t(`${p}.linkUnavailable`),
            personalLinkLabel: t(`${p}.personalLinkLabel`),
            types: {
              product_introduction: t(`${p}.types.product_introduction`),
              follow_up: t(`${p}.types.follow_up`),
              meeting_request: t(`${p}.types.meeting_request`),
              product_information: t(`${p}.types.product_information`),
            },
            products: {
              kompis_web:
                cspProductDisplayName("kompis_web", locale) ??
                tApp("customerApp.salesPartnerCommercial.approvedSeller.materialsProductUnknown"),
              kompis_bedrift:
                cspProductDisplayName("kompis_bedrift", locale) ??
                tApp("customerApp.salesPartnerCommercial.approvedSeller.materialsProductUnknown"),
              sales_partner:
                cspProductDisplayName("sales_partner", locale) ??
                tApp("customerApp.salesPartnerCommercial.approvedSeller.materialsProductUnknown"),
            },
          }}
          portalLocale={locale}
          companyName={companyName}
          contactEmail={contactEmail}
          avatarUrl={avatarUrl}
        />
      );
    },
  });
}
