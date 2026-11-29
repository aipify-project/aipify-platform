import type { Locale } from "@/lib/i18n/config";
import { getCustomerAppDictionaryForSplits } from "@/lib/i18n/get-dictionary";
import type { Translator } from "@/lib/i18n/translate";
import { createTranslator } from "@/lib/i18n/translate";

const NS = "customerApp.salesPartnerCommercial";

export type SalesPartnerCommercialLabels = {
  salesTitle: string;
  salesSubtitle: string;
  howTitle: string;
  howBody: string;
  adminVsSellerTitle: string;
  adminTitle: string;
  sellerTitle: string;
  adminRole: string;
  sellerRole: string;
  fieldCompany: string;
  fieldProgram: string;
  fieldPrimary: string;
  fieldSecondary: string;
  fieldWebsite: string;
  fieldSupport: string;
  fieldReplyTo: string;
  save: string;
  pricingTitle: string;
  pricingUnavailable: string;
  pricingExVat: string;
  pricingMonthly: string;
  pricingContact: string;
  pricingCheckoutClosed: string;
  featuresTitle: string;
  faqTitle: string;
  faq: Array<{ q: string; a: string }>;
  ctaContact: string;
  ctaViewBranding: string;
  ctaViewEmails: string;
  ctaOnboarding: string;
  termsTitle: string;
  termsBody: string;
  statusAvailable: string;
  statusComingSoon: string;
  statusDepends: string;
  seatsLabel: string;
  brandingTitle: string;
  brandingSubtitle: string;
  brandingSaveBlocked: string;
  brandingPersisted: string;
  brandingNotPersisted: string;
  brandingIssues: Record<string, string>;
  fieldTerms: string;
  fieldPrivacy: string;
  onboardingTitle: string;
  onboardingSubtitle: string;
  onboardingLicenseActive: string;
  onboardingLicenseInactive: string;
  onboardingBlocked: string;
  onboardingOpen: string;
  onboardingNoFalseComplete: string;
  onboardingSteps: Record<string, string>;
  emailAdminTitle: string;
  emailAdminSubtitle: string;
  emailPreview: string;
  emailSendBlocked: string;
  emailRequired: string;
  emailOptional: string;
  emailEvent: string;
  emailCategory: string;
  emailStatus: string;
  emailDeliveryPreviewOnly: string;
  emailStagingSendBlocked: string;
  emailCommissionPaidRule: string;
  emailInvoiceRule: string;
  emailCategoryLabels: Record<string, string>;
  emailAudienceLabels: Record<string, string>;
  emptyCatalog: string;
  capacityDiffersNote: string;
  marketplaceLink: string;
  licenseTitle: string;
  licenseActive: string;
  licenseUnavailable: string;
  featureLabels: Record<string, string>;
  productsTitle: string;
  productsSubtitle: string;
  productsListTitle: string;
  productsSidebarTitle: string;
  productsSidebarBody: string;
  productsEmptyTitle: string;
  productsEmptyBody: string;
  productsEmptyAction: string;
  productsEmptyCatalog: string;
  productsLicenseInactive: string;
  productsSaveBlocked: string;
  productsStatusActive: string;
  productsStatusDraft: string;
  productsStatusUnlisted: string;
  productsStatusUnavailable: string;
  productsChannelSellers: string;
  productsChannelSellersHint: string;
  productsSearch: string;
  productsFilterAll: string;
  productsDetailTitle: string;
  productsMediaTitle: string;
  productsMediaEmpty: string;
  productsPricingTitle: string;
  productsOrganizationTitle: string;
  productsOrganizationBody: string;
  productsStickySave: string;
  ctaViewMaterials: string;
  retry: string;
  opsDashboardTitle: string;
  opsDashboardSubtitle: string;
  opsPlanLabel: string;
  opsCapacityLabel: string;
  opsAwaitingFulfillment: string;
  opsOpen: string;
  opsCoreSourceNote: string;
  opsEmptyTitle: string;
  opsEmptyBody: string;
  opsEmptyAction: string;
  opsEmptyWaitingCore: string;
  opsItemsReady: string;
  opsSurfaces: Record<string, string>;
  opsSurfaceBodies: Record<string, string>;
  sellersTitle: string;
  sellersSubtitle: string;
  sellersActiveLabel: string;
  sellersAvailableLabel: string;
  sellersPendingLabel: string;
  sellersStatusEmpty: string;
  sellersStatusActive: string;
  sellersEmptyTitle: string;
  sellersEmptyBody: string;
  sellersListTitle: string;
  sellersInviteCta: string;
  sellersInviteBlocked: string;
  sellersInviteEmailLabel: string;
  sellersInviteEmailPlaceholder: string;
  sellersInviteInvalidEmail: string;
  sellersInviteAtCapacity: string;
  sellersInviteSent: string;
  sellersInviteRecordedNotSent: string;
  sellersOwnerNotSeatNote: string;
  productsCreateCta: string;
  opsNextActionsTitle: string;
  opsSalesUnavailable: string;
  opsCommissionUnavailable: string;
  commissionPolicyTitle: string;
  commissionNoHardcodedRates: string;
  commissionLedgerWaiting: string;
  commissionPolicyRules: Record<string, string>;
};

export function buildSalesPartnerCommercialLabels(t: Translator): SalesPartnerCommercialLabels {
  return {
    salesTitle: t(`${NS}.sales.title`),
    salesSubtitle: t(`${NS}.sales.subtitle`),
    howTitle: t(`${NS}.sales.howTitle`),
    howBody: t(`${NS}.sales.howBody`),
    adminVsSellerTitle: t(`${NS}.sales.adminVsSellerTitle`),
    adminTitle: t(`${NS}.sales.adminTitle`),
    sellerTitle: t(`${NS}.sales.sellerTitle`),
    adminRole: t(`${NS}.sales.adminRole`),
    sellerRole: t(`${NS}.sales.sellerRole`),
    fieldCompany: t(`${NS}.fields.company`),
    fieldProgram: t(`${NS}.fields.program`),
    fieldPrimary: t(`${NS}.fields.primary`),
    fieldSecondary: t(`${NS}.fields.secondary`),
    fieldWebsite: t(`${NS}.fields.website`),
    fieldSupport: t(`${NS}.fields.support`),
    fieldReplyTo: t(`${NS}.fields.replyTo`),
    save: t(`${NS}.save`),
    pricingTitle: t(`${NS}.sales.pricingTitle`),
    pricingUnavailable: t(`${NS}.sales.pricingUnavailable`),
    pricingExVat: t(`${NS}.sales.pricingExVat`),
    pricingMonthly: t(`${NS}.sales.pricingMonthly`),
    pricingContact: t(`${NS}.sales.pricingContact`),
    pricingCheckoutClosed: t(`${NS}.sales.pricingCheckoutClosed`),
    featuresTitle: t(`${NS}.sales.featuresTitle`),
    faqTitle: t(`${NS}.sales.faqTitle`),
    faq: [1, 2, 3].map((n) => ({
      q: t(`${NS}.sales.faq${n}q`),
      a: t(`${NS}.sales.faq${n}a`),
    })),
    ctaContact: t(`${NS}.sales.ctaContact`),
    ctaViewBranding: t(`${NS}.sales.ctaViewBranding`),
    ctaViewEmails: t(`${NS}.sales.ctaViewEmails`),
    ctaOnboarding: t(`${NS}.sales.ctaOnboarding`),
    termsTitle: t(`${NS}.sales.termsTitle`),
    termsBody: t(`${NS}.sales.termsBody`),
    statusAvailable: t(`${NS}.status.available`),
    statusComingSoon: t(`${NS}.status.comingSoon`),
    statusDepends: t(`${NS}.status.depends`),
    seatsLabel: t(`${NS}.sales.seatsLabel`),
    brandingTitle: t(`${NS}.branding.title`),
    brandingSubtitle: t(`${NS}.branding.subtitle`),
    brandingSaveBlocked: t(`${NS}.branding.saveBlocked`),
    brandingPersisted: t(`${NS}.branding.persisted`),
    brandingNotPersisted: t(`${NS}.branding.notPersisted`),
    brandingIssues: {
      company_name_required: t(`${NS}.branding.issues.company_name_required`),
      program_name_required: t(`${NS}.branding.issues.program_name_required`),
      invalid_primary_color: t(`${NS}.branding.issues.invalid_primary_color`),
      invalid_secondary_color: t(`${NS}.branding.issues.invalid_secondary_color`),
      invalid_https_url: t(`${NS}.branding.issues.invalid_https_url`),
      invalid_reply_to: t(`${NS}.branding.issues.invalid_reply_to`),
      custom_from_without_verified_domain: t(
        `${NS}.branding.issues.custom_from_without_verified_domain`,
      ),
      logo_too_large: t(`${NS}.branding.issues.logo_too_large`),
      logo_mime_rejected: t(`${NS}.branding.issues.logo_mime_rejected`),
      logo_svg_rejected: t(`${NS}.branding.issues.logo_svg_rejected`),
      logo_magic_mismatch: t(`${NS}.branding.issues.logo_magic_mismatch`),
      default_locale_not_in_program: t(`${NS}.branding.issues.default_locale_not_in_program`),
      vendor_attribution_locked: t(`${NS}.branding.issues.vendor_attribution_locked`),
    },
    fieldTerms: t(`${NS}.fields.terms`),
    fieldPrivacy: t(`${NS}.fields.privacy`),
    onboardingTitle: t(`${NS}.onboarding.title`),
    onboardingSubtitle: t(`${NS}.onboarding.subtitle`),
    onboardingLicenseActive: t(`${NS}.onboarding.licenseActive`),
    onboardingLicenseInactive: t(`${NS}.onboarding.licenseInactive`),
    onboardingBlocked: t(`${NS}.onboarding.blocked`),
    onboardingOpen: t(`${NS}.onboarding.open`),
    onboardingNoFalseComplete: t(`${NS}.onboarding.noFalseComplete`),
    onboardingSteps: {
      company_profile: t(`${NS}.onboarding.steps.company_profile`),
      logo: t(`${NS}.onboarding.steps.logo`),
      program_name: t(`${NS}.onboarding.steps.program_name`),
      support: t(`${NS}.onboarding.steps.support`),
      locales: t(`${NS}.onboarding.steps.locales`),
      products: t(`${NS}.onboarding.steps.products`),
      commission: t(`${NS}.onboarding.steps.commission`),
      invite_sellers: t(`${NS}.onboarding.steps.invite_sellers`),
      marketing_materials: t(`${NS}.onboarding.steps.marketing_materials`),
      email_templates: t(`${NS}.onboarding.steps.email_templates`),
    },
    emailAdminTitle: t(`${NS}.emailAdmin.title`),
    emailAdminSubtitle: t(`${NS}.emailAdmin.subtitle`),
    emailPreview: t(`${NS}.emailAdmin.preview`),
    emailSendBlocked: t(`${NS}.emailAdmin.sendBlocked`),
    emailRequired: t(`${NS}.emailAdmin.required`),
    emailOptional: t(`${NS}.emailAdmin.optional`),
    emailEvent: t(`${NS}.emailAdmin.event`),
    emailCategory: t(`${NS}.emailAdmin.category`),
    emailStatus: t(`${NS}.emailAdmin.status`),
    emailDeliveryPreviewOnly: t(`${NS}.emailAdmin.deliveryPreviewOnly`),
    emailStagingSendBlocked: t(`${NS}.emailAdmin.stagingSendBlocked`),
    emailCommissionPaidRule: t(`${NS}.emailAdmin.commissionPaidRule`),
    emailInvoiceRule: t(`${NS}.emailAdmin.invoiceRule`),
    emailCategoryLabels: {
      lifecycle: t(`${NS}.emailAdmin.categories.lifecycle`),
      academy: t(`${NS}.emailAdmin.categories.academy`),
      commission: t(`${NS}.emailAdmin.categories.commission`),
      payment: t(`${NS}.emailAdmin.categories.payment`),
      capacity: t(`${NS}.emailAdmin.categories.capacity`),
      communication: t(`${NS}.emailAdmin.categories.communication`),
      subscription: t(`${NS}.emailAdmin.categories.subscription`),
      optional: t(`${NS}.emailAdmin.categories.optional`),
    },
    emailAudienceLabels: {
      seller: t(`${NS}.emailAdmin.audiences.seller`),
      tenant_admin: t(`${NS}.emailAdmin.audiences.tenant_admin`),
      buyer: t(`${NS}.emailAdmin.audiences.buyer`),
      employee: t(`${NS}.emailAdmin.audiences.employee`),
    },
    emptyCatalog: t(`${NS}.sales.emptyCatalog`),
    capacityDiffersNote: t(`${NS}.sales.capacityDiffersNote`),
    marketplaceLink: t(`${NS}.sales.marketplaceLink`),
    licenseTitle: t(`${NS}.sales.licenseTitle`),
    licenseActive: t(`${NS}.sales.licenseActive`),
    licenseUnavailable: t(`${NS}.sales.licenseUnavailable`),
    featureLabels: {
      seller_portal: t(`${NS}.sales.features.seller_portal`),
      admin_capacity: t(`${NS}.sales.features.admin_capacity`),
      white_label_branding: t(`${NS}.sales.features.white_label_branding`),
      standard_email_library: t(`${NS}.sales.features.standard_email_library`),
      marketing_materials: t(`${NS}.sales.features.marketing_materials`),
      checkout_purchase: t(`${NS}.sales.features.checkout_purchase`),
      live_email_send: t(`${NS}.sales.features.live_email_send`),
      seller_broadcast: t(`${NS}.sales.features.seller_broadcast`),
    },
    productsTitle: t(`${NS}.products.title`),
    productsSubtitle: t(`${NS}.products.subtitle`),
    productsListTitle: t(`${NS}.products.listTitle`),
    productsSidebarTitle: t(`${NS}.products.sidebarTitle`),
    productsSidebarBody: t(`${NS}.products.sidebarBody`),
    productsEmptyTitle: t(`${NS}.products.emptyTitle`),
    productsEmptyBody: t(`${NS}.products.emptyBody`),
    productsEmptyAction: t(`${NS}.products.emptyAction`),
    productsEmptyCatalog: t(`${NS}.products.emptyCatalog`),
    productsLicenseInactive: t(`${NS}.products.licenseInactive`),
    productsSaveBlocked: t(`${NS}.products.saveBlocked`),
    productsStatusActive: t(`${NS}.products.statusActive`),
    productsStatusDraft: t(`${NS}.products.statusDraft`),
    productsStatusUnlisted: t(`${NS}.products.statusUnlisted`),
    productsStatusUnavailable: t(`${NS}.products.statusUnavailable`),
    productsChannelSellers: t(`${NS}.products.channelSellers`),
    productsChannelSellersHint: t(`${NS}.products.channelSellersHint`),
    productsSearch: t(`${NS}.products.search`),
    productsFilterAll: t(`${NS}.products.filterAll`),
    productsDetailTitle: t(`${NS}.products.detailTitle`),
    productsMediaTitle: t(`${NS}.products.mediaTitle`),
    productsMediaEmpty: t(`${NS}.products.mediaEmpty`),
    productsPricingTitle: t(`${NS}.products.pricingTitle`),
    productsOrganizationTitle: t(`${NS}.products.organizationTitle`),
    productsOrganizationBody: t(`${NS}.products.organizationBody`),
    productsStickySave: t(`${NS}.products.stickySave`),
    ctaViewMaterials: t(`${NS}.products.ctaMaterials`),
    retry: t(`${NS}.retry`),
    opsDashboardTitle: t(`${NS}.ops.dashboardTitle`),
    opsDashboardSubtitle: t(`${NS}.ops.dashboardSubtitle`),
    opsPlanLabel: t(`${NS}.ops.planLabel`),
    opsCapacityLabel: t(`${NS}.ops.capacityLabel`),
    opsAwaitingFulfillment: t(`${NS}.ops.awaitingFulfillment`),
    opsOpen: t(`${NS}.ops.open`),
    opsCoreSourceNote: t(`${NS}.ops.coreSourceNote`),
    opsEmptyTitle: t(`${NS}.ops.emptyTitle`),
    opsEmptyBody: t(`${NS}.ops.emptyBody`),
    opsEmptyAction: t(`${NS}.ops.emptyAction`),
    opsEmptyWaitingCore: t(`${NS}.ops.emptyWaitingCore`),
    opsItemsReady: t(`${NS}.ops.itemsReady`),
    opsSurfaces: {
      onboarding: t(`${NS}.ops.surfaces.onboarding`),
      branding: t(`${NS}.ops.surfaces.branding`),
      products: t(`${NS}.ops.surfaces.products`),
      sellers: t(`${NS}.ops.surfaces.sellers`),
      customers: t(`${NS}.ops.surfaces.customers`),
      links: t(`${NS}.ops.surfaces.links`),
      commissions: t(`${NS}.ops.surfaces.commissions`),
      materials: t(`${NS}.ops.surfaces.materials`),
      messages: t(`${NS}.ops.surfaces.messages`),
      academy: t(`${NS}.ops.surfaces.academy`),
      email_templates: t(`${NS}.ops.surfaces.email_templates`),
    },
    opsSurfaceBodies: {
      onboarding: t(`${NS}.ops.surfaceBodies.onboarding`),
      branding: t(`${NS}.ops.surfaceBodies.branding`),
      products: t(`${NS}.ops.surfaceBodies.products`),
      sellers: t(`${NS}.ops.surfaceBodies.sellers`),
      customers: t(`${NS}.ops.surfaceBodies.customers`),
      links: t(`${NS}.ops.surfaceBodies.links`),
      commissions: t(`${NS}.ops.surfaceBodies.commissions`),
      materials: t(`${NS}.ops.surfaceBodies.materials`),
      messages: t(`${NS}.ops.surfaceBodies.messages`),
      academy: t(`${NS}.ops.surfaceBodies.academy`),
      email_templates: t(`${NS}.ops.surfaceBodies.email_templates`),
    },
    sellersTitle: t(`${NS}.sellers.title`),
    sellersSubtitle: t(`${NS}.sellers.subtitle`),
    sellersActiveLabel: t(`${NS}.sellers.activeLabel`),
    sellersAvailableLabel: t(`${NS}.sellers.availableLabel`),
    sellersPendingLabel: t(`${NS}.sellers.pendingLabel`),
    sellersStatusEmpty: t(`${NS}.sellers.statusEmpty`),
    sellersStatusActive: t(`${NS}.sellers.statusActive`),
    sellersEmptyTitle: t(`${NS}.sellers.emptyTitle`),
    sellersEmptyBody: t(`${NS}.sellers.emptyBody`),
    sellersListTitle: t(`${NS}.sellers.listTitle`),
    sellersInviteCta: t(`${NS}.sellers.inviteCta`),
    sellersInviteBlocked: t(`${NS}.sellers.inviteBlocked`),
    sellersInviteEmailLabel: t(`${NS}.sellers.inviteEmailLabel`),
    sellersInviteEmailPlaceholder: t(`${NS}.sellers.inviteEmailPlaceholder`),
    sellersInviteInvalidEmail: t(`${NS}.sellers.inviteInvalidEmail`),
    sellersInviteAtCapacity: t(`${NS}.sellers.inviteAtCapacity`),
    sellersInviteSent: t(`${NS}.sellers.inviteSent`),
    sellersInviteRecordedNotSent: t(`${NS}.sellers.inviteRecordedNotSent`),
    sellersOwnerNotSeatNote: t(`${NS}.sellers.ownerNotSeatNote`),
    productsCreateCta: t(`${NS}.products.createCta`),
    opsNextActionsTitle: t(`${NS}.ops.nextActionsTitle`),
    opsSalesUnavailable: t(`${NS}.ops.salesUnavailable`),
    opsCommissionUnavailable: t(`${NS}.ops.commissionUnavailable`),
    commissionPolicyTitle: t(`${NS}.commission.policyTitle`),
    commissionNoHardcodedRates: t(`${NS}.commission.noHardcodedRates`),
    commissionLedgerWaiting: t(`${NS}.commission.ledgerWaiting`),
    commissionPolicyRules: {
      monthly_first: t(`${NS}.commission.rules.monthly_first`),
      monthly_second: t(`${NS}.commission.rules.monthly_second`),
      annual_first: t(`${NS}.commission.rules.annual_first`),
      no_renewal: t(`${NS}.commission.rules.no_renewal`),
      refund_reversal: t(`${NS}.commission.rules.refund_reversal`),
      percent_blocked: t(`${NS}.commission.rules.percent_blocked`),
      payout_manual: t(`${NS}.commission.rules.payout_manual`),
    },
  };
}

export async function getSalesPartnerCommercialLabels(
  locale: Locale,
): Promise<SalesPartnerCommercialLabels> {
  const dict = await getCustomerAppDictionaryForSplits(locale, ["growthPartners"]);
  return buildSalesPartnerCommercialLabels(createTranslator(dict));
}
