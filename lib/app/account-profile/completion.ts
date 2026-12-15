/**
 * Dynamic profile completion lifecycle for APP Kundeforhold.
 * Incomplete stays editable; verified/submitted legal identity locks.
 * Never fabricates company details. Seller-only accounts are not Business failures.
 */

import type { AccountCompanyProfileRead, AccountProfileView } from "./types";

export type AccountProfileCompletionStatus =
  | "incomplete"
  | "draft"
  | "complete"
  | "locked";

export type AccountRelationshipKind =
  | "seller_only"
  | "customer_organization"
  | "combined"
  | "unknown";

export type AccountProfileRequiredField =
  | "fullName"
  | "phone"
  | "legalName"
  | "organizationNumber"
  | "street"
  | "postalCode"
  | "city"
  | "country"
  | "businessEmail"
  | "billingEmail"
  | "vatNumber";

export type AccountProfileCompletionModel = {
  status: AccountProfileCompletionStatus;
  relationshipKind: AccountRelationshipKind;
  /** Company legal fields may be edited only while incomplete/draft. */
  companyEditable: boolean;
  /** Ordinary personal preferences remain editable. */
  personalEditable: boolean;
  missingRequired: AccountProfileRequiredField[];
  verificationStatus: "pending" | "verified" | "rejected" | "unknown";
  /** True when Core write for company contact is not yet activated. */
  companyWriteGatePending: boolean;
};

function hasText(value: string | null | undefined): boolean {
  return Boolean(value && value.trim());
}

/** Norway and similar jurisdictions require organization number for company accounts. */
export function organizationNumberRequired(country: string | null | undefined): boolean {
  const c = (country ?? "").trim().toUpperCase();
  return c === "NO" || c === "SE" || c === "DK" || c === "FI";
}

export function resolveAccountRelationshipKind(input: {
  sellerAuthorized: boolean;
  hasCompanyDetails: boolean;
  license: AccountProfileView["relationship"]["license"];
}): AccountRelationshipKind {
  const hasBusinessLicense =
    input.license === "active" ||
    input.license === "trialing" ||
    input.license === "grace" ||
    input.license === "paused";
  if (input.sellerAuthorized && !hasBusinessLicense && !input.hasCompanyDetails) {
    return "seller_only";
  }
  if (input.sellerAuthorized && (hasBusinessLicense || input.hasCompanyDetails)) {
    return "combined";
  }
  if (hasBusinessLicense || input.hasCompanyDetails) return "customer_organization";
  return "unknown";
}

export function requiredFieldsForProfile(input: {
  relationshipKind: AccountRelationshipKind;
  country: string | null | undefined;
  includeCompany: boolean;
}): AccountProfileRequiredField[] {
  const required: AccountProfileRequiredField[] = ["fullName"];
  if (!input.includeCompany || input.relationshipKind === "seller_only") {
    return required;
  }
  required.push("legalName", "street", "postalCode", "city", "country");
  if (organizationNumberRequired(input.country)) {
    required.push("organizationNumber");
  }
  return required;
}

export function buildAccountProfileCompletion(input: {
  view: Pick<
    AccountProfileView,
    "fullName" | "phone" | "hasCompanyDetails" | "companyReadUnavailable" | "relationship"
  >;
  company: AccountCompanyProfileRead | null | undefined;
  sellerAuthorized: boolean;
  verificationStatus?: "pending" | "verified" | "rejected" | null;
  /** Set true when APP company write RPC is not LIVE. */
  companyWriteGatePending?: boolean;
}): AccountProfileCompletionModel {
  const verificationStatus = input.verificationStatus ?? "unknown";
  const relationshipKind = resolveAccountRelationshipKind({
    sellerAuthorized: input.sellerAuthorized,
    hasCompanyDetails: input.view.hasCompanyDetails,
    license: input.view.relationship.license,
  });
  const includeCompany = relationshipKind !== "seller_only";
  const country = input.company?.country ?? null;
  const required = requiredFieldsForProfile({
    relationshipKind,
    country,
    includeCompany,
  });

  const values: Record<AccountProfileRequiredField, string | null> = {
    fullName: input.view.fullName.value,
    phone: input.view.phone.value,
    legalName: input.company?.legalName ?? null,
    organizationNumber: input.company?.organizationNumber ?? null,
    street: input.company?.street ?? null,
    postalCode: input.company?.postalCode ?? null,
    city: input.company?.city ?? null,
    country,
    businessEmail: null,
    billingEmail: null,
    vatNumber: null,
  };

  const missingRequired = required.filter((field) => !hasText(values[field]));
  const hasAnyCompanyDraft =
    hasText(input.company?.legalName) ||
    hasText(input.company?.street) ||
    hasText(input.company?.website) ||
    hasText(input.company?.phone);

  let status: AccountProfileCompletionStatus;
  if (verificationStatus === "verified" && missingRequired.length === 0) {
    status = "locked";
  } else if (missingRequired.length === 0 && includeCompany) {
    status = "complete";
  } else if (hasAnyCompanyDraft || hasText(input.view.fullName.value)) {
    status = missingRequired.length === 0 ? "complete" : "draft";
  } else {
    status = "incomplete";
  }

  const companyEditable =
    includeCompany &&
    status !== "locked" &&
    verificationStatus !== "verified" &&
    !input.view.companyReadUnavailable;

  return {
    status,
    relationshipKind,
    companyEditable,
    personalEditable: true,
    missingRequired,
    verificationStatus,
    companyWriteGatePending: input.companyWriteGatePending === true,
  };
}
