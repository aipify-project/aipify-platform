import type { Translator } from "@/lib/i18n/translate";

export type PublicSellerApplicationsLabels = {
  title: string;
  subtitle: string;
  loading: string;
  retry: string;
  countLabel: string;
  emptyTitle: string;
  emptyBody: string;
  emptyAction: string;
  errorTitle: string;
  errorBody: string;
  forbiddenTitle: string;
  forbiddenBody: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchEmpty: string;
  colReference: string;
  colApplicant: string;
  colCompany: string;
  colCountry: string;
  colStatus: string;
  colCertification: string;
  colSubmitted: string;
  unnamedApplicant: string;
  notReported: string;
  notProvided: string;
  dateEmpty: string;
  dateInvalid: string;
  privacyFallback: string;
  highlighted: string;
  openApplication: string;
  backToApplications: string;
  detailTitle: string;
  detailSubtitle: string;
  sectionApplicant: string;
  sectionCompany: string;
  sectionApplication: string;
  sectionSeller: string;
  labelEmail: string;
  labelPhone: string;
  labelEmailVerified: string;
  labelEmailUnverified: string;
  labelRegistrationNumber: string;
  labelAddress: string;
  labelSalesBackground: string;
  labelGender: string;
  genderFemale: string;
  genderMale: string;
  genderOther: string;
  genderPreferNot: string;
  labelApplicationRef: string;
  labelCustomerNumber: string;
  labelSignupSource: string;
  labelLastDecision: string;
  labelRegistryStatus: string;
  applicantProvided: string;
  registryCancelled: string;
  registryUnavailable: string;
  salesRightsClosed: string;
  salesRightsOpen: string;
  approve: string;
  requestInfo: string;
  reject: string;
  suspend: string;
  reactivate: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  reasonRequired: string;
  approveBlockedRegistry: string;
  registryStatusCancelled: string;
  registryStatusArchived: string;
  registryStatusSuspended: string;
  registryStatusActive: string;
  confirmApproveTitle: string;
  confirmApproveBody: string;
  confirmRejectTitle: string;
  confirmRejectBody: string;
  confirmInfoTitle: string;
  confirmInfoBody: string;
  confirmSuspendTitle: string;
  confirmSuspendBody: string;
  confirmReactivateTitle: string;
  confirmReactivateBody: string;
  confirm: string;
  cancel: string;
  decisionSaved: string;
  decisionSavedStatusMismatch: string;
  decisionUnavailable: string;
  decisionFailed: string;
  confirmOrganization: string;
  confirmEnvironment: string;
  confirmCurrentState: string;
  confirmExpectedState: string;
  confirmConsequences: string;
  confirmRequiredPermissions: string;
  confirmWorking: string;
  recruitingOrganization: string;
  environmentProduction: string;
  environmentPreview: string;
  confirmApproveExpected: string;
  confirmApproveConsequence: string;
  confirmRejectExpected: string;
  confirmInfoExpected: string;
  confirmSuspendExpected: string;
  confirmReactivateExpected: string;
  confirmRequiredPermissionsValue: string;
  partnerStatus: Record<string, string>;
  certificationStatus: Record<string, string>;
};

const PARTNER_STATUS_KEYS = [
  "certification_required",
  "pending",
  "registered",
  "under_review",
  "needs_information",
  "approved",
  "certified",
  "active",
  "suspended",
  "rejected",
  "unknown",
] as const;

const CERTIFICATION_STATUS_KEYS = [
  "pending",
  "in_progress",
  "passed",
  "certified",
  "verified",
  "failed",
  "expired",
  "revoked",
  "unknown",
] as const;

export function buildPublicSellerApplicationsLabels(t: Translator): PublicSellerApplicationsLabels {
  const k = (key: string) => t(`platform.sellers.publicApplications.${key}`);
  return {
    title: k("title"),
    subtitle: k("subtitle"),
    loading: k("loading"),
    retry: k("retry"),
    countLabel: k("countLabel"),
    emptyTitle: k("emptyTitle"),
    emptyBody: k("emptyBody"),
    emptyAction: k("emptyAction"),
    errorTitle: k("errorTitle"),
    errorBody: k("errorBody"),
    forbiddenTitle: k("forbiddenTitle"),
    forbiddenBody: k("forbiddenBody"),
    searchLabel: k("searchLabel"),
    searchPlaceholder: k("searchPlaceholder"),
    searchEmpty: k("searchEmpty"),
    colReference: k("colReference"),
    colApplicant: k("colApplicant"),
    colCompany: k("colCompany"),
    colCountry: k("colCountry"),
    colStatus: k("colStatus"),
    colCertification: k("colCertification"),
    colSubmitted: k("colSubmitted"),
    unnamedApplicant: k("unnamedApplicant"),
    notReported: k("notReported"),
    notProvided: k("notProvided"),
    dateEmpty: k("dateEmpty"),
    dateInvalid: k("dateInvalid"),
    privacyFallback: k("privacyFallback"),
    highlighted: k("highlighted"),
    openApplication: k("openApplication"),
    backToApplications: k("backToApplications"),
    detailTitle: k("detailTitle"),
    detailSubtitle: k("detailSubtitle"),
    sectionApplicant: k("sectionApplicant"),
    sectionCompany: k("sectionCompany"),
    sectionApplication: k("sectionApplication"),
    sectionSeller: k("sectionSeller"),
    labelEmail: k("labelEmail"),
    labelPhone: k("labelPhone"),
    labelEmailVerified: k("labelEmailVerified"),
    labelEmailUnverified: k("labelEmailUnverified"),
    labelRegistrationNumber: k("labelRegistrationNumber"),
    labelAddress: k("labelAddress"),
    labelSalesBackground: k("labelSalesBackground"),
    labelGender: k("labelGender"),
    genderFemale: k("genderFemale"),
    genderMale: k("genderMale"),
    genderOther: k("genderOther"),
    genderPreferNot: k("genderPreferNot"),
    labelApplicationRef: k("labelApplicationRef"),
    labelCustomerNumber: k("labelCustomerNumber"),
    labelSignupSource: k("labelSignupSource"),
    labelLastDecision: k("labelLastDecision"),
    labelRegistryStatus: k("labelRegistryStatus"),
    applicantProvided: k("applicantProvided"),
    registryCancelled: k("registryCancelled"),
    registryUnavailable: k("registryUnavailable"),
    salesRightsClosed: k("salesRightsClosed"),
    salesRightsOpen: k("salesRightsOpen"),
    approve: k("approve"),
    requestInfo: k("requestInfo"),
    reject: k("reject"),
    suspend: k("suspend"),
    reactivate: k("reactivate"),
    reasonLabel: k("reasonLabel"),
    reasonPlaceholder: k("reasonPlaceholder"),
    reasonRequired: k("reasonRequired"),
    approveBlockedRegistry: k("approveBlockedRegistry"),
    registryStatusCancelled: k("registryStatusCancelled"),
    registryStatusArchived: k("registryStatusArchived"),
    registryStatusSuspended: k("registryStatusSuspended"),
    registryStatusActive: k("registryStatusActive"),
    confirmApproveTitle: k("confirmApproveTitle"),
    confirmApproveBody: k("confirmApproveBody"),
    confirmRejectTitle: k("confirmRejectTitle"),
    confirmRejectBody: k("confirmRejectBody"),
    confirmInfoTitle: k("confirmInfoTitle"),
    confirmInfoBody: k("confirmInfoBody"),
    confirmSuspendTitle: k("confirmSuspendTitle"),
    confirmSuspendBody: k("confirmSuspendBody"),
    confirmReactivateTitle: k("confirmReactivateTitle"),
    confirmReactivateBody: k("confirmReactivateBody"),
    confirm: k("confirm"),
    cancel: k("cancel"),
    decisionSaved: k("decisionSaved"),
    decisionSavedStatusMismatch: k("decisionSavedStatusMismatch"),
    decisionUnavailable: k("decisionUnavailable"),
    decisionFailed: k("decisionFailed"),
    confirmOrganization: k("confirmOrganization"),
    confirmEnvironment: k("confirmEnvironment"),
    confirmCurrentState: k("confirmCurrentState"),
    confirmExpectedState: k("confirmExpectedState"),
    confirmConsequences: k("confirmConsequences"),
    confirmRequiredPermissions: k("confirmRequiredPermissions"),
    confirmWorking: k("confirmWorking"),
    recruitingOrganization: k("recruitingOrganization"),
    environmentProduction: k("environmentProduction"),
    environmentPreview: k("environmentPreview"),
    confirmApproveExpected: k("confirmApproveExpected"),
    confirmApproveConsequence: k("confirmApproveConsequence"),
    confirmRejectExpected: k("confirmRejectExpected"),
    confirmInfoExpected: k("confirmInfoExpected"),
    confirmSuspendExpected: k("confirmSuspendExpected"),
    confirmReactivateExpected: k("confirmReactivateExpected"),
    confirmRequiredPermissionsValue: k("confirmRequiredPermissionsValue"),
    partnerStatus: Object.fromEntries(PARTNER_STATUS_KEYS.map((key) => [key, k(`partnerStatus.${key}`)])),
    certificationStatus: Object.fromEntries(
      CERTIFICATION_STATUS_KEYS.map((key) => [key, k(`certificationStatus.${key}`)]),
    ),
  };
}

export function labelPublicSellerPartnerStatus(
  labels: PublicSellerApplicationsLabels,
  status: string | null,
): string {
  const key = (status ?? "").trim();
  return labels.partnerStatus[key] ?? labels.partnerStatus.unknown;
}

export function labelPublicSellerCertificationStatus(
  labels: PublicSellerApplicationsLabels,
  status: string | null,
): string {
  const key = (status ?? "").trim();
  return labels.certificationStatus[key] ?? labels.certificationStatus.unknown;
}
