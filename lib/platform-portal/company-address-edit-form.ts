/**
 * Platform company address edit form gates — UI helpers only.
 * Security gates (confirmations + internal reason) stay mandatory.
 */

import { normalizePlatformCountryInput } from "@/lib/platform-portal/countries";
import {
  isInvoiceAddressPlaceholder,
  type CustomerCompanyProfile,
} from "@/lib/platform-portal/customer-company-address";

export type CompanyAddressEditFormValues = {
  displayName: string;
  website: string;
  companyPhone: string;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  invoiceStreet: string;
  invoicePostalCode: string;
  invoiceCity: string;
  invoiceCountry: string;
  copyInvoice: boolean;
  reason: string;
  confirmed: boolean;
  confirmInvoice: boolean;
};

function asFormText(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Normalize legacy country display values for select value=ISO. */
export function normalizeCompanyAddressCountryForForm(value: string): string {
  const normalized = normalizePlatformCountryInput(value);
  if (normalized === null || normalized === "invalid") return "";
  return normalized;
}

/**
 * When same-as-company is checked, invoice payload must come from company fields
 * (never stale hidden invoice inputs).
 */
export function deriveCompanyAddressInvoiceFields(input: {
  copyInvoice: boolean;
  street: string;
  postalCode: string;
  city: string;
  country: string;
  invoiceStreet: string;
  invoicePostalCode: string;
  invoiceCity: string;
  invoiceCountry: string;
}): {
  invoiceStreet: string;
  invoicePostalCode: string;
  invoiceCity: string;
  invoiceCountry: string;
} {
  if (input.copyInvoice) {
    return {
      invoiceStreet: input.street,
      invoicePostalCode: input.postalCode,
      invoiceCity: input.city,
      invoiceCountry: input.country,
    };
  }
  return {
    invoiceStreet: input.invoiceStreet,
    invoicePostalCode: input.invoicePostalCode,
    invoiceCity: input.invoiceCity,
    invoiceCountry: input.invoiceCountry,
  };
}

export type CompanyAddressEditInitialValues = Omit<
  CompanyAddressEditFormValues,
  "copyInvoice" | "reason" | "confirmed" | "confirmInvoice"
>;

export type CompanyAddressSaveBlocker =
  | "reason"
  | "confirm"
  | "confirmInvoice"
  | "nothingChanged"
  | "busy";

const MIN_REASON = 3;

export function isCompanyAddressInternalReasonOk(reason: string): boolean {
  const trimmed = reason.trim();
  return trimmed.length >= MIN_REASON && trimmed.length <= 500;
}

export function isCompanyAddressFormDirty(
  initial: CompanyAddressEditInitialValues,
  current: CompanyAddressEditInitialValues,
): boolean {
  const keys: (keyof CompanyAddressEditInitialValues)[] = [
    "displayName",
    "website",
    "companyPhone",
    "street",
    "postalCode",
    "city",
    "country",
    "invoiceStreet",
    "invoicePostalCode",
    "invoiceCity",
    "invoiceCountry",
  ];
  return keys.some(
    (key) => String(initial[key] ?? "").trim() !== String(current[key] ?? "").trim(),
  );
}

export function listCompanyAddressSaveBlockers(input: {
  initial: CompanyAddressEditInitialValues;
  values: CompanyAddressEditFormValues;
  busy: boolean;
  /** True when Core invoice quality is needs_verification and same-as-company will repair it. */
  allowSameAsCompanyRepair?: boolean;
}): CompanyAddressSaveBlocker[] {
  const blockers: CompanyAddressSaveBlocker[] = [];
  if (input.busy) blockers.push("busy");
  if (!isCompanyAddressInternalReasonOk(input.values.reason)) blockers.push("reason");
  if (!input.values.confirmed) blockers.push("confirm");
  if (!input.values.confirmInvoice) blockers.push("confirmInvoice");
  const dirty = isCompanyAddressFormDirty(input.initial, {
    displayName: input.values.displayName,
    website: input.values.website,
    companyPhone: input.values.companyPhone,
    street: input.values.street,
    postalCode: input.values.postalCode,
    city: input.values.city,
    country: input.values.country,
    invoiceStreet: input.values.invoiceStreet,
    invoicePostalCode: input.values.invoicePostalCode,
    invoiceCity: input.values.invoiceCity,
    invoiceCountry: input.values.invoiceCountry,
  });
  const repairingInvoice =
    input.allowSameAsCompanyRepair === true && input.values.copyInvoice === true;
  if (!dirty && !repairingInvoice) blockers.push("nothingChanged");
  return blockers;
}

export function canSaveCompanyAddressEdit(input: {
  initial: CompanyAddressEditInitialValues;
  values: CompanyAddressEditFormValues;
  busy: boolean;
  allowSameAsCompanyRepair?: boolean;
}): boolean {
  return listCompanyAddressSaveBlockers(input).length === 0;
}

/**
 * Build edit-form initial values from the authoritative company profile contract.
 * Never prefill invoice fields with known Core placeholders.
 * Prefer same-as-company when invoice matches, is empty, or needs verification
 * while company address fields are present.
 */
export function buildCompanyAddressEditInitialFromProfile(input: {
  displayName: string;
  profile: CustomerCompanyProfile | undefined;
}): {
  values: CompanyAddressEditInitialValues;
  copyInvoice: boolean;
} {
  const profile = input.profile;
  const companyReady = profile?.readState === "ready";
  const street = companyReady ? asFormText(profile?.street) : "";
  const postalCode = companyReady ? asFormText(profile?.postalCode) : "";
  const city = companyReady ? asFormText(profile?.city) : "";
  const country = companyReady
    ? normalizeCompanyAddressCountryForForm(asFormText(profile?.country))
    : "";
  const website = companyReady ? asFormText(profile?.website) : "";
  const companyPhone = companyReady ? asFormText(profile?.phone) : "";

  const invoice = profile?.invoiceAddress;
  const rawInvoice = {
    street: asFormText(invoice?.street),
    postalCode: asFormText(invoice?.postalCode),
    city: asFormText(invoice?.city),
    country: normalizeCompanyAddressCountryForForm(asFormText(invoice?.country)),
  };
  const invoiceIsPlaceholder = isInvoiceAddressPlaceholder({
    street: rawInvoice.street || null,
    postalCode: rawInvoice.postalCode || null,
    city: rawInvoice.city || null,
    country: rawInvoice.country || null,
  });
  const companyHasAddress = Boolean(street || postalCode || city || country);
  const preferSameAsCompany =
    Boolean(invoice?.sameAsCompany) ||
    invoice?.quality === "not_registered" ||
    (invoice?.quality === "needs_verification" && companyHasAddress) ||
    invoiceIsPlaceholder ||
    (!rawInvoice.street && !rawInvoice.postalCode && !rawInvoice.city && !rawInvoice.country);

  const invoiceStreet = preferSameAsCompany ? street : rawInvoice.street;
  const invoicePostalCode = preferSameAsCompany ? postalCode : rawInvoice.postalCode;
  const invoiceCity = preferSameAsCompany ? city : rawInvoice.city;
  const invoiceCountry = preferSameAsCompany ? country : rawInvoice.country;

  return {
    values: {
      displayName: asFormText(input.displayName),
      website,
      companyPhone,
      street,
      postalCode,
      city,
      country,
      invoiceStreet,
      invoicePostalCode,
      invoiceCity,
      invoiceCountry,
    },
    copyInvoice: preferSameAsCompany,
  };
}
