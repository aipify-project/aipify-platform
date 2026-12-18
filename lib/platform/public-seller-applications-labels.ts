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
  colReference: string;
  colApplicant: string;
  colCompany: string;
  colCountry: string;
  colStatus: string;
  colCertification: string;
  colSubmitted: string;
  unnamedApplicant: string;
  notReported: string;
  dateEmpty: string;
  dateInvalid: string;
  privacyFallback: string;
  highlighted: string;
  partnerStatus: Record<string, string>;
  certificationStatus: Record<string, string>;
};

const PARTNER_STATUS_KEYS = [
  "certification_required",
  "pending",
  "approved",
  "certified",
  "active",
  "suspended",
  "rejected",
  "unknown",
] as const;

const CERTIFICATION_STATUS_KEYS = ["pending", "in_progress", "certified", "failed", "unknown"] as const;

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
    colReference: k("colReference"),
    colApplicant: k("colApplicant"),
    colCompany: k("colCompany"),
    colCountry: k("colCountry"),
    colStatus: k("colStatus"),
    colCertification: k("colCertification"),
    colSubmitted: k("colSubmitted"),
    unnamedApplicant: k("unnamedApplicant"),
    notReported: k("notReported"),
    dateEmpty: k("dateEmpty"),
    dateInvalid: k("dateInvalid"),
    privacyFallback: k("privacyFallback"),
    highlighted: k("highlighted"),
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
