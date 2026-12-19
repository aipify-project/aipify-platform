export function firstCompanyProfileText(...values: unknown[]): string | null {
  for (const value of values) {
    if (typeof value !== "string") continue;
    const trimmed = value.trim();
    if (trimmed.length > 0) return trimmed;
  }
  return null;
}

export function mergeAccountCompanyIdentity(input: {
  registrationCompanyName?: unknown;
  registrationOrganizationNumber?: unknown;
  registrationCountry?: unknown;
  registrationOwnerCountry?: unknown;
  customerCompanyName?: unknown;
  customerOrganizationNumber?: unknown;
  customerCountry?: unknown;
}): {
  legalName: string | null;
  organizationNumber: string | null;
  country: string | null;
} {
  return {
    legalName: firstCompanyProfileText(input.registrationCompanyName, input.customerCompanyName),
    organizationNumber: firstCompanyProfileText(
      input.registrationOrganizationNumber,
      input.customerOrganizationNumber,
    ),
    country: firstCompanyProfileText(
      input.registrationCountry,
      input.registrationOwnerCountry,
      input.customerCountry,
    ),
  };
}
