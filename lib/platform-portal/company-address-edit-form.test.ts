import assert from "node:assert/strict";
import {
  buildCompanyAddressEditInitialFromProfile,
  canSaveCompanyAddressEdit,
  deriveCompanyAddressInvoiceFields,
  isCompanyAddressFormDirty,
  isCompanyAddressInternalReasonOk,
  listCompanyAddressSaveBlockers,
  normalizeCompanyAddressCountryForForm,
} from "./company-address-edit-form";
import { buildCustomerCompanyProfile } from "./customer-company-address";
import {
  COMPANY_PROFILE_UNSUPPORTED_PRESENTATION_FIELDS,
  CUSTOMER_IDENTITY_PROFILE_CONTRACT,
} from "@/lib/customer-identity-profile";

const initial = {
  displayName: "Acme",
  website: "https://example.com",
  companyPhone: "+4712345678",
  street: "Main 1",
  postalCode: "0150",
  city: "Oslo",
  country: "NO",
  invoiceStreet: "Main 1",
  invoicePostalCode: "0150",
  invoiceCity: "Oslo",
  invoiceCountry: "NO",
};

assert.equal(isCompanyAddressInternalReasonOk(""), false);
assert.equal(isCompanyAddressInternalReasonOk("ab"), false);
assert.equal(isCompanyAddressInternalReasonOk("  ab "), false);
assert.equal(isCompanyAddressInternalReasonOk("abc"), true);
assert.equal(isCompanyAddressInternalReasonOk(" Correct company street "), true);

assert.equal(isCompanyAddressFormDirty(initial, initial), false);
assert.equal(
  isCompanyAddressFormDirty(initial, { ...initial, street: "Main 2" }),
  true,
);

const ready = {
  ...initial,
  copyInvoice: false,
  reason: "Correct company street after support request",
  confirmed: true,
  confirmInvoice: true,
};

assert.deepEqual(
  listCompanyAddressSaveBlockers({
    initial,
    values: { ...ready, street: "Main 2" },
    busy: false,
  }),
  [],
);
assert.equal(
  canSaveCompanyAddressEdit({
    initial,
    values: { ...ready, street: "Main 2" },
    busy: false,
  }),
  true,
);

assert.deepEqual(
  listCompanyAddressSaveBlockers({
    initial,
    values: { ...ready, reason: "", street: "Main 2" },
    busy: false,
  }),
  ["reason"],
);

assert.deepEqual(
  listCompanyAddressSaveBlockers({
    initial,
    values: { ...ready, confirmed: false, confirmInvoice: true, street: "Main 2" },
    busy: false,
  }),
  ["confirm"],
);

assert.deepEqual(
  listCompanyAddressSaveBlockers({
    initial,
    values: ready,
    busy: false,
  }),
  ["nothingChanged"],
);

assert.ok(
  listCompanyAddressSaveBlockers({
    initial,
    values: {
      ...ready,
      reason: "",
      confirmed: false,
      confirmInvoice: false,
    },
    busy: true,
  }).includes("busy"),
);

assert.equal(normalizeCompanyAddressCountryForForm("No"), "NO");
assert.equal(normalizeCompanyAddressCountryForForm("Norge"), "NO");
assert.equal(normalizeCompanyAddressCountryForForm("Narnia"), "");

assert.deepEqual(
  deriveCompanyAddressInvoiceFields({
    copyInvoice: true,
    street: "A",
    postalCode: "1",
    city: "Oslo",
    country: "NO",
    invoiceStreet: "Stale",
    invoicePostalCode: "9999",
    invoiceCity: "Bergen",
    invoiceCountry: "Norge",
  }),
  {
    invoiceStreet: "A",
    invoicePostalCode: "1",
    invoiceCity: "Oslo",
    invoiceCountry: "NO",
  },
);

const placeholderProfile = buildCustomerCompanyProfile(
  {
    readState: "ready",
    street: "Storgata 1",
    postalCode: "0155",
    city: "Oslo",
    country: "NO",
    website: "https://customer.example",
    phone: "+4712345678",
    organizationNumber: "999999999",
    legalName: "Example AS",
  },
  {
    readState: "ready",
    rowPresent: true,
    street: "Billing address pending",
    postalCode: "0000",
    city: "Oslo",
    country: "NO",
  },
);
assert.equal(placeholderProfile.invoiceAddress.quality, "needs_verification");

const editSeed = buildCompanyAddressEditInitialFromProfile({
  displayName: "Example",
  profile: placeholderProfile,
});
assert.equal(editSeed.copyInvoice, true);
assert.equal(editSeed.values.street, "Storgata 1");
assert.equal(editSeed.values.invoiceStreet, "Storgata 1");
assert.equal(editSeed.values.invoiceStreet.toLowerCase().includes("pending"), false);
assert.equal(editSeed.values.website, "https://customer.example");
assert.equal(editSeed.values.companyPhone, "+4712345678");

assert.deepEqual(
  listCompanyAddressSaveBlockers({
    initial: editSeed.values,
    values: {
      ...editSeed.values,
      copyInvoice: true,
      reason: "Replace placeholder invoice with company address",
      confirmed: true,
      confirmInvoice: true,
    },
    busy: false,
    allowSameAsCompanyRepair: true,
  }),
  [],
);

assert.equal(CUSTOMER_IDENTITY_PROFILE_CONTRACT, "customer_identity_profile_v1_20261205");
assert.ok(COMPANY_PROFILE_UNSUPPORTED_PRESENTATION_FIELDS.includes("line2"));
assert.ok(COMPANY_PROFILE_UNSUPPORTED_PRESENTATION_FIELDS.includes("region"));

console.log("company-address-edit-form.test.ts: ok");
