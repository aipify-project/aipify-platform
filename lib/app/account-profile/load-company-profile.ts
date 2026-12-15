import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { buildCustomerCompanyProfile } from "@/lib/platform-portal/customer-company-address";
import type { AccountCompanyProfileRead } from "./types";

export type { AccountCompanyProfileRead };

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

/**
 * Tenant-scoped company registration/payment profile read for APP Kundeforhold.
 * Reuses the shared Platform company-profile contract (single Core source).
 * Caller must pass only the signed-in workspace `customer_id` from Core context.
 * Never accepts client-supplied organization or customer identifiers.
 */
export async function loadAccountCompanyProfile(
  admin: SupabaseClient,
  customerId: string,
): Promise<AccountCompanyProfileRead> {
  const id = customerId.trim();
  if (!id) {
    return emptyRead("unavailable");
  }

  const [registration, payment] = await Promise.all([
    admin
      .from("organization_registration_profiles")
      .select(
        "business_address, postal_code, city, organization_country, website, owner_phone, organization_number, company_name, verification_status, updated_at",
      )
      .eq("customer_id", id)
      .maybeSingle(),
    admin
      .from("payment_profiles")
      .select("billing_address, postal_code, city, country")
      .eq("customer_id", id)
      .maybeSingle(),
  ]);

  if (registration.error) {
    return emptyRead("unavailable");
  }

  const profile = buildCustomerCompanyProfile(
    {
      readState: "ready",
      street: text(registration.data?.business_address),
      postalCode: text(registration.data?.postal_code),
      city: text(registration.data?.city),
      country: text(registration.data?.organization_country),
      website: text(registration.data?.website),
      phone: text(registration.data?.owner_phone),
      organizationNumber: text(registration.data?.organization_number),
      legalName: text(registration.data?.company_name),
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

  const rawVerification = text(registration.data?.verification_status)?.toLowerCase() ?? null;
  const verificationStatus =
    rawVerification === "verified" || rawVerification === "rejected" || rawVerification === "pending"
      ? rawVerification
      : null;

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
    verificationStatus,
    updatedAt: text(registration.data?.updated_at),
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
    verificationStatus: null,
    updatedAt: null,
  };
}
