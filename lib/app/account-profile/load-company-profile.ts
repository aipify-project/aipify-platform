import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { buildCustomerCompanyProfile } from "@/lib/platform-portal/customer-company-address";
import { firstCompanyProfileText, mergeAccountCompanyIdentity } from "./company-profile-identity";
import type { AccountCompanyProfileRead } from "./types";

export type { AccountCompanyProfileRead };

function text(value: unknown): string | null {
  return firstCompanyProfileText(value);
}

/**
 * Tenant-scoped company registration/payment profile read for APP Kundeforhold.
 * Reuses the shared Platform company-profile contract (single Core source).
 * Caller must pass only the signed-in workspace `customer_id` from Core context.
 * Never accepts client-supplied organization or customer identifiers.
 * Missing registration values are filled from the same customer's Core identity
 * so Academy and Company profile read one company record.
 */
export async function loadAccountCompanyProfile(
  admin: SupabaseClient,
  customerId: string,
): Promise<AccountCompanyProfileRead> {
  const id = customerId.trim();
  if (!id) {
    return emptyRead("unavailable");
  }

  const [registrationByCustomer, registrationByOrg, payment, customer] = await Promise.all([
    admin
      .from("organization_registration_profiles")
      .select(
        "business_address, postal_code, city, organization_country, owner_country, website, owner_phone, organization_number, company_name",
      )
      .eq("customer_id", id)
      .maybeSingle(),
    admin
      .from("organization_registration_profiles")
      .select(
        "business_address, postal_code, city, organization_country, owner_country, website, owner_phone, organization_number, company_name",
      )
      .eq("organization_id", id)
      .maybeSingle(),
    admin
      .from("payment_profiles")
      .select("billing_address, postal_code, city, country")
      .eq("customer_id", id)
      .maybeSingle(),
    admin
      .from("customers")
      .select("company_name, organization_number, country")
      .eq("id", id)
      .maybeSingle(),
  ]);

  if (registrationByCustomer.error && registrationByOrg.error) {
    return emptyRead("unavailable");
  }

  const registration = registrationByCustomer.data ?? registrationByOrg.data;
  const identity = mergeAccountCompanyIdentity({
    registrationCompanyName: registration?.company_name,
    registrationOrganizationNumber: registration?.organization_number,
    registrationCountry: registration?.organization_country,
    registrationOwnerCountry: registration?.owner_country,
    customerCompanyName: customer.data?.company_name,
    customerOrganizationNumber: customer.data?.organization_number,
    customerCountry: customer.data?.country,
  });

  const profile = buildCustomerCompanyProfile(
    {
      readState: "ready",
      street: text(registration?.business_address),
      postalCode: text(registration?.postal_code),
      city: text(registration?.city),
      country: identity.country,
      website: text(registration?.website),
      phone: text(registration?.owner_phone),
      organizationNumber: identity.organizationNumber,
      legalName: identity.legalName,
    },
    {
      readState: payment.error ? "unavailable" : "ready",
      rowPresent: Boolean(payment.data),
      street: text(payment.data?.billing_address),
      postalCode: text(payment.data?.postal_code),
      city: text(payment.data?.city),
      country: text(payment.data?.country),
    },
  );

  if (profile.readState !== "ready") {
    return emptyRead("unavailable");
  }

  return {
    readState: "ready",
    legalName: profile.legalName,
    organizationNumber: profile.organizationNumber,
    website: profile.website,
    phone: profile.phone,
    street: profile.street,
    postalCode: profile.postalCode,
    city: profile.city,
    country: profile.country,
    invoiceStreet: profile.invoiceAddress.street,
    invoicePostalCode: profile.invoiceAddress.postalCode,
    invoiceCity: profile.invoiceAddress.city,
    invoiceCountry: profile.invoiceAddress.country,
    invoiceSameAsCompany: profile.invoiceAddress.sameAsCompany,
  };
}

function emptyRead(readState: "ready" | "unavailable"): AccountCompanyProfileRead {
  return {
    readState,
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
