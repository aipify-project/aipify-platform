import type { Translator } from "@/lib/i18n/translate";
import type { HumanVerificationLabels, SystemNoticeLabels, SystemNoticeStatus } from "./types";

export function buildSystemNoticeLabels(t: Translator): SystemNoticeLabels {
  const p = "common.systemNotice";
  const preset = (status: SystemNoticeStatus) => ({
    title: t(`${p}.presets.${status}.title`),
    message: t(`${p}.presets.${status}.message`),
    primaryLabel: t(`${p}.presets.${status}.primaryLabel`),
    secondaryLabel: t(`${p}.presets.${status}.secondaryLabel`),
  });

  return {
    backToAipify: t(`${p}.backToAipify`),
    goToLogin: t(`${p}.goToLogin`),
    goToHome: t(`${p}.goToHome`),
    knowledgeCenter: t(`${p}.knowledgeCenter`),
    contactSupport: t(`${p}.contactSupport`),
    becomeGrowthPartner: t(`${p}.becomeGrowthPartner`),
    registerGrowthPartnerAccount: t(`${p}.registerGrowthPartnerAccount`),
    applyCertifiedSalesPartner: t(`${p}.applyCertifiedSalesPartner`),
    returnToDashboard: t(`${p}.returnToDashboard`),
    viewBusinessPacks: t(`${p}.viewBusinessPacks`),
    upgradePlan: t(`${p}.upgradePlan`),
    upgradeToEnterprise: t(`${p}.upgradeToEnterprise`),
    renewSubscription: t(`${p}.renewSubscription`),
    billing: t(`${p}.billing`),
    invoices: t(`${p}.invoices`),
    verificationRequired: t(`${p}.verificationRequired`),
    presets: {
      forbidden: preset("forbidden"),
      not_found: preset("not_found"),
      unauthorized_panel: preset("unauthorized_panel"),
      growth_partner_required: preset("growth_partner_required"),
      csp_partner_required: preset("csp_partner_required"),
      commercial_license_required: preset("commercial_license_required"),
      business_pack_required: preset("business_pack_required"),
      professional_plan_required: preset("professional_plan_required"),
      enterprise_access_required: preset("enterprise_access_required"),
      administrator_access_required: preset("administrator_access_required"),
      executive_access_required: preset("executive_access_required"),
      platform_required: preset("platform_required"),
      super_admin_required: preset("super_admin_required"),
      app_required: preset("app_required"),
      subscription_required: preset("subscription_required"),
      suspended_account: preset("suspended_account"),
      cancelled_account: preset("cancelled_account"),
    },
  };
}

export function buildHumanVerificationLabels(t: Translator): HumanVerificationLabels {
  const p = "common.humanVerification";
  const shapeKeys = ["diamond", "circle", "triangle", "square", "star"] as const;
  return {
    title: t(`${p}.title`),
    description: t(`${p}.description`),
    prompt: t(`${p}.prompt`),
    selectMatching: t(`${p}.selectMatching`),
    verified: t(`${p}.verified`),
    failed: t(`${p}.failed`),
    required: t(`${p}.required`),
    refresh: t(`${p}.refresh`),
    shapes: Object.fromEntries(shapeKeys.map((key) => [key, t(`${p}.shapes.${key}`)])) as HumanVerificationLabels["shapes"],
  };
}
