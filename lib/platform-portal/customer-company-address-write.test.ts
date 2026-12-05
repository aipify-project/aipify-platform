import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  COMPANY_ADDRESS_WRITE_CORE_LIVE,
  COMPANY_ADDRESS_WRITE_RPC,
  COMPANY_ADDRESS_WRITE_STAGING_E2E_FIXTURE_CUSTOMER_ID,
  isCompanyAddressWriteGateOpen,
  parsePlatformCompanyAddressWriteInput,
  writePlatformCustomerCompanyAddress,
} from "./customer-company-address-write";

const CUSTOMER = "11111111-1111-4111-8111-111111111111";
const FIXTURE = COMPANY_ADDRESS_WRITE_STAGING_E2E_FIXTURE_CUSTOMER_ID;

const SQL_REL =
  "docs/sql-candidates/20261130_update_platform_portal_customer_company_address_v2.sql";
const SHA_REL =
  "docs/sql-candidates/20261130_update_platform_portal_customer_company_address_v2.sha256.txt";
const V1_SUPERSEDED =
  "docs/sql-candidates/20261127_update_platform_portal_customer_company_address_v1.SUPERSEDED.text";

{
  const sql = readFileSync(resolve(process.cwd(), SQL_REL), "utf8");
  const sha = createHash("sha256").update(sql).digest("hex");
  const ledger = readFileSync(resolve(process.cwd(), SHA_REL), "utf8").trim();
  assert.match(ledger, new RegExp(`^${sha}\\s+`));
  assert.match(sql, /APPLY_BLOCKED_UNTIL_OWNER_YES/i);
  assert.match(sql, new RegExp(COMPANY_ADDRESS_WRITE_RPC));
  assert.match(sql, /is_platform_admin\(\)/);
  assert.match(sql, /record_platform_admin_audit_event/);
  assert.match(sql, /customer_company_address_update/);
  assert.match(sql, /organization_registration_profiles/);
  assert.match(sql, /payment_profiles/);
  assert.match(sql, /companies/);
  assert.match(sql, /company_link_missing/);
  assert.doesNotMatch(sql, /customers\.name/);
  assert.doesNotMatch(sql, /c\.name/);
  assert.doesNotMatch(sql, /update public\.customers[\s\S]*company_name\s*=/);
  assert.doesNotMatch(sql, /organization_number\s*=/);
  assert.doesNotMatch(sql, /full_name\s*=/);
  assert.doesNotMatch(sql, /update_platform_portal_customer_primary_contact/);
  assert.match(readFileSync(resolve(process.cwd(), V1_SUPERSEDED), "utf8"), /SUPERSEDED/);
  assert.equal(COMPANY_ADDRESS_WRITE_CORE_LIVE, true);

  const ensureFix = readFileSync(
    resolve(
      process.cwd(),
      "docs/platform/sql-candidates/20261205203000_platform_company_address_ensure_registration_profile_constraint_fix_v2.sql",
    ),
    "utf8",
  );
  assert.match(ensureFix, /APPLY_BLOCKED_UNTIL_OWNER_YES/i);
  assert.match(ensureFix, /'1-5'/);
  assert.match(ensureFix, /'company'/);
  assert.doesNotMatch(ensureFix, /'unspecified',\s*'unspecified',\s*'customer'/);
  assert.match(
    readFileSync(
      resolve(
        process.cwd(),
        "docs/platform/sql-candidates/20261205203000_platform_customer_create_registration_profile_v1.sql",
      ),
      "utf8",
    ),
    /registration_profile_on_customer_onboarding/,
  );
}

{
  const bad = parsePlatformCompanyAddressWriteInput("not-a-uuid", {
    confirmation: true,
    internalReason: "fix address",
    updateCompany: true,
    street: "Gate 1",
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.code, "invalid_customer");
}

{
  const missingConfirm = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    internalReason: "Fix address",
    updateCompany: true,
    street: "Gate 1",
  });
  assert.equal(missingConfirm.ok, false);
  if (!missingConfirm.ok) assert.equal(missingConfirm.code, "confirmation_required");
}

{
  const missingReason = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "ab",
    updateCompany: true,
    street: "Gate 1",
  });
  assert.equal(missingReason.ok, false);
  if (!missingReason.ok) assert.equal(missingReason.code, "invalid_internal_reason");
}

{
  const placeholderPostal = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Fix invoice",
    updateInvoice: true,
    invoicePostalCode: "0000",
    invoiceStreet: "Gate 1",
    invoiceCity: "Oslo",
    invoiceCountry: "NO",
  });
  assert.equal(placeholderPostal.ok, false);
  if (!placeholderPostal.ok) assert.equal(placeholderPostal.code, "invalid_invoice_postal_code");
}

{
  const pendingStreet = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Fix invoice",
    updateInvoice: true,
    invoiceStreet: "Billing address pending",
    invoicePostalCode: "0155",
    invoiceCity: "Oslo",
    invoiceCountry: "NO",
  });
  assert.equal(pendingStreet.ok, false);
  if (!pendingStreet.ok) assert.equal(pendingStreet.code, "invalid_invoice_street");
}

{
  const badSite = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Fix website",
    updateCompany: true,
    website: "javascript:alert(1)",
  });
  assert.equal(badSite.ok, false);
  if (!badSite.ok) assert.equal(badSite.code, "invalid_website");
}

{
  const ok = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Correct company address after support request",
    updateCompany: true,
    updateInvoice: true,
    copyCompanyToInvoice: true,
    displayName: "North Studio",
    website: "https://customer.example",
    companyPhone: "+4711223344",
    street: "Storgata 1",
    postalCode: "0155",
    city: "Oslo",
    country: "no",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.country, "NO");
    assert.equal(ok.value.invoiceCountry, "NO");
    assert.equal(ok.value.copyCompanyToInvoice, true);
  }
}

{
  // Owner regression: company country "No", stale billing "Norge", same-as-company.
  const sameAs = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Repair ordinary company address save",
    updateCompany: true,
    updateInvoice: true,
    copyCompanyToInvoice: true,
    displayName: "Example Customer AS",
    website: "https://customer.example",
    companyPhone: "91234567",
    street: "Karl Johans gate 1",
    postalCode: "0154",
    city: "Oslo",
    country: "No",
    invoiceStreet: "Old Billing Street",
    invoicePostalCode: "0001",
    invoiceCity: "Bergen",
    invoiceCountry: "Norge",
    supportTicketReference: null,
  });
  assert.equal(sameAs.ok, true);
  if (sameAs.ok) {
    assert.equal(sameAs.value.country, "NO");
    assert.equal(sameAs.value.invoiceCountry, "NO");
    assert.equal(sameAs.value.invoiceStreet, "Karl Johans gate 1");
    assert.equal(sameAs.value.invoicePostalCode, "0154");
    assert.equal(sameAs.value.invoiceCity, "Oslo");
    assert.equal(sameAs.value.companyPhone, "+4791234567");
    assert.equal(sameAs.value.supportTicketReference, null);
  }
}

{
  const legacyName = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Independent invoice country by localized name",
    updateCompany: true,
    updateInvoice: true,
    copyCompanyToInvoice: false,
    street: "Main 1",
    postalCode: "0155",
    city: "Oslo",
    country: "Norge",
    invoiceStreet: "Billing 2",
    invoicePostalCode: "11122",
    invoiceCity: "Stockholm",
    invoiceCountry: "Sweden",
  });
  assert.equal(legacyName.ok, true);
  if (legacyName.ok) {
    assert.equal(legacyName.value.country, "NO");
    assert.equal(legacyName.value.invoiceCountry, "SE");
  }
}

{
  const unknownCountry = parsePlatformCompanyAddressWriteInput(CUSTOMER, {
    confirmation: true,
    internalReason: "Reject unknown country labels",
    updateCompany: true,
    country: "Narnia",
  });
  assert.equal(unknownCountry.ok, false);
  if (!unknownCountry.ok) assert.equal(unknownCountry.code, "invalid_country");
}

void (async () => {
  assert.equal(COMPANY_ADDRESS_WRITE_CORE_LIVE, true);
  assert.equal(isCompanyAddressWriteGateOpen(FIXTURE), true);
  assert.equal(isCompanyAddressWriteGateOpen(CUSTOMER), true);

  let rpcCalled = false;
  const opened = await writePlatformCustomerCompanyAddress(
    {
      userClient: {
        rpc: async () => {
          rpcCalled = true;
          return {
            data: {
              ok: true,
              customer_id: CUSTOMER,
              previous: {},
              next: { street: "Storgata 1" },
              audit_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            },
            error: null,
          };
        },
      },
    },
    {
      customerId: CUSTOMER,
      updateCompany: true,
      updateInvoice: false,
      copyCompanyToInvoice: false,
      confirmation: true,
      internalReason: "Permanent LIVE gate open after owner YES",
      street: "Storgata 1",
    },
  );
  assert.equal(rpcCalled, true);
  assert.equal(opened.ok, true);

  const forbiddenRpc = await writePlatformCustomerCompanyAddress(
    {
      userClient: {
        rpc: async () => ({
          data: null,
          error: { message: "forbidden: platform_admin required" },
        }),
      },
    },
    {
      customerId: CUSTOMER,
      updateCompany: true,
      updateInvoice: false,
      copyCompanyToInvoice: false,
      confirmation: true,
      internalReason: "Unauthorized caller must map to forbidden",
      street: "Should not persist",
    },
  );
  assert.equal(forbiddenRpc.ok, false);
  if (!forbiddenRpc.ok) assert.equal(forbiddenRpc.code, "forbidden");

  const checkViolation = await writePlatformCustomerCompanyAddress(
    {
      userClient: {
        rpc: async () => ({
          data: null,
          error: {
            message:
              'new row for relation "organization_registration_profiles" violates check constraint "organization_registration_profiles_employee_range_check"',
            code: "23514",
          },
        }),
      },
    },
    {
      customerId: CUSTOMER,
      updateCompany: true,
      updateInvoice: false,
      copyCompanyToInvoice: false,
      confirmation: true,
      internalReason: "Map Postgres check_violation to ensure_failed",
      street: "Storgata 1",
      postalCode: "0155",
      city: "Oslo",
      country: "NO",
    },
  );
  assert.equal(checkViolation.ok, false);
  if (!checkViolation.ok) {
    assert.equal(checkViolation.code, "registration_profile_ensure_failed");
  }

  // Staging E2E env remains a valid fail-closed override path when LIVE is ever re-gated;
  // with LIVE=true the permanent gate already opens all customer IDs.
  const prevE2e = process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E;
  const prevCust = process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E_CUSTOMER_ID;
  try {
    process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E = "1";
    process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E_CUSTOMER_ID = FIXTURE;
    assert.equal(isCompanyAddressWriteGateOpen(FIXTURE), true);
    assert.equal(isCompanyAddressWriteGateOpen(CUSTOMER), true);
  } finally {
    if (prevE2e === undefined) delete process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E;
    else process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E = prevE2e;
    if (prevCust === undefined) delete process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E_CUSTOMER_ID;
    else process.env.AIPIFY_STAGING_COMPANY_ADDRESS_E2E_CUSTOMER_ID = prevCust;
  }

  console.log("customer-company-address-write.test.ts: ok");
})();
