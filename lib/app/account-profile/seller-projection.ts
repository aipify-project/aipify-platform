import type { PublicSellerCanonicalProfile } from "@/lib/platform/public-seller-canonical-csp";
import { cleanCompanyAddressPart } from "./company-profile-format";
import type { AccountCompanyProfileRead } from "./types";

function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim() || "";
  return trimmed ? trimmed : null;
}

function emptyCompany(): AccountCompanyProfileRead {
  return {
    readState: "ready",
    legalName: null,
    organizationNumber: null,
    website: null,
    phone: null,
    street: null,
    postalCode: null,
    city: null,
    country: null,
    invoiceStreet: null,
    invoicePostalCode: null,
    invoiceCity: null,
    invoiceCountry: null,
    invoiceSameAsCompany: false,
  };
}

/**
 * Fill missing company fields from the seller application snapshot.
 * Submitted company data is not treated as verified legal identity.
 * Company address is never copied into the personal address.
 */
export function mergeSellerCompanyProjection(
  company: AccountCompanyProfileRead | null,
  seller: PublicSellerCanonicalProfile | null,
): { company: AccountCompanyProfileRead | null; submittedNotVerified: boolean } {
  if (!seller) return { company, submittedNotVerified: false };

  const submitted = {
    legalName: text(seller.companyName),
    organizationNumber: text(seller.registrationNumber),
    website: text(seller.website),
    phone: text(seller.phone),
    street: cleanCompanyAddressPart(seller.address),
    country: text(seller.country),
  };
  const hasSubmitted = Boolean(
    submitted.legalName ||
      submitted.organizationNumber ||
      submitted.website ||
      submitted.phone ||
      submitted.street ||
      submitted.country,
  );
  if (!hasSubmitted) return { company, submittedNotVerified: false };

  const base = company?.readState === "ready" ? company : emptyCompany();
  const next: AccountCompanyProfileRead = {
    ...base,
    readState: "ready",
    legalName: base.legalName ?? submitted.legalName,
    organizationNumber: base.organizationNumber ?? submitted.organizationNumber,
    website: base.website ?? submitted.website,
    phone: base.phone ?? submitted.phone,
    street: base.street ?? submitted.street,
    country: base.country ?? submitted.country,
  };
  const filledFromApplication =
    (!company?.legalName && Boolean(next.legalName)) ||
    (!company?.organizationNumber && Boolean(next.organizationNumber)) ||
    (!company?.street && Boolean(next.street)) ||
    (!company?.website && Boolean(next.website)) ||
    (!company?.phone && Boolean(next.phone)) ||
    (!company?.country && Boolean(next.country)) ||
    company?.readState !== "ready";

  return { company: next, submittedNotVerified: filledFromApplication };
}
