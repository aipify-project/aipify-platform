/**
 * Platform company address edit form gates — UI helpers only.
 * Security gates (confirmations + internal reason) stay mandatory.
 */

import { normalizePlatformCountryInput } from "@/lib/platform-portal/countries";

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
  if (!dirty) blockers.push("nothingChanged");
  return blockers;
}

export function canSaveCompanyAddressEdit(input: {
  initial: CompanyAddressEditInitialValues;
  values: CompanyAddressEditFormValues;
  busy: boolean;
}): boolean {
  return listCompanyAddressSaveBlockers(input).length === 0;
}
