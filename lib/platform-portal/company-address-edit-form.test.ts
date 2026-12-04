import assert from "node:assert/strict";
import {
  canSaveCompanyAddressEdit,
  isCompanyAddressFormDirty,
  isCompanyAddressInternalReasonOk,
  listCompanyAddressSaveBlockers,
} from "./company-address-edit-form";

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

console.log("company-address-edit-form.test.ts: ok");
