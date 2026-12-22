import { CertifiedSalesPartnerContactPanel } from "@/components/partners-portal/CertifiedSalesPartnerContactPanel";
import { renderAppSellerSection } from "@/lib/app/render-app-seller-section";
import { redirectMerchantSellerFromAipifyHost } from "@/lib/sales-partner-commercial-product/redirect-merchant-seller-from-aipify-host";
import { getSupportIntakeGateState } from "@/lib/support-intake";
import { createClient } from "@/lib/supabase/server";

/**
 * Personal Aipify seller contact — native APP host.
 * Reuses the existing partner support form without a partners-page bounce.
 * Merchant sellers are redirected off this Aipify-program surface.
 */
export default async function SalesPartnerHelpContactPage() {
  await redirectMerchantSellerFromAipifyHost("/app/sales-partner/help/contact");
  const gate = getSupportIntakeGateState();

  let contactEmail: string | null = null;
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    contactEmail = user?.email?.trim() || null;
  } catch {
    contactEmail = null;
  }

  return renderAppSellerSection({
    titleKey: "helpContactTitle",
    subtitleKey: gate.live ? "helpContactIntro" : "helpContactIntroClosed",
    children: ({ t, tApp }) => {
      const p = "partnersPortal.certifiedSalesPartner.guides.contact";
      return (
        <CertifiedSalesPartnerContactPanel
          hideHeader
          ticketLive={gate.live}
          contactEmail={contactEmail}
          labels={{
            title: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpContactTitle"),
            intro: tApp(
              gate.live
                ? "customerApp.salesPartnerCommercial.approvedSeller.helpContactIntro"
                : "customerApp.salesPartnerCommercial.approvedSeller.helpContactIntroClosed",
            ),
            category: t(`${p}.category`),
            priority: t(`${p}.priority`),
            subject: t(`${p}.subject`),
            description: t(`${p}.description`),
            submit: t(`${p}.submit`),
            submitting: t(`${p}.submitting`),
            blockedTitle: t(`${p}.blockedTitle`),
            blockedBody: t(`${p}.blockedBody`),
            mailtoCta: t(`${p}.mailtoCta`),
            messagesCta: t(`${p}.messagesCta`),
            appSupportCta: t(`${p}.appSupportCta`),
            success: t(`${p}.success`),
            error: t(`${p}.error`),
            senderTitle: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpContactSenderTitle"),
            senderName: t(`${p}.senderName`),
            senderEmail: t(`${p}.senderEmail`),
            categories: {
              billing: t(`${p}.categories.billing`),
              product: t(`${p}.categories.product`),
              account: tApp("customerApp.salesPartnerCommercial.approvedSeller.helpContactAccountCategory"),
              technical: t(`${p}.categories.technical`),
              other: t(`${p}.categories.other`),
              partner_commission: tApp(
                "customerApp.salesPartnerCommercial.approvedSeller.helpContactCommissionCategory",
              ),
            },
            priorities: {
              normal: t(`${p}.priorities.normal`),
              urgent: t(`${p}.priorities.urgent`),
              critical: t(`${p}.priorities.critical`),
            },
          }}
        />
      );
    },
  });
}
