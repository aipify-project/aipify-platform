import assert from "node:assert/strict";
import {
  activeSellerAuthorizedCompanies,
  mapSellerAuthorizedCompaniesPayload,
  readSellerAuthorizedCompaniesPayload,
  resolveMerchantSellerCompanyId,
} from "./seller-authorized-companies-load";

assert.deepEqual(mapSellerAuthorizedCompaniesPayload(null), []);
assert.deepEqual(
  mapSellerAuthorizedCompaniesPayload({ ok: false, companies: [{ company_id: "x" }] }),
  [],
);
assert.deepEqual(mapSellerAuthorizedCompaniesPayload({ ok: true, companies: "bad" }), []);

const mapped = mapSellerAuthorizedCompaniesPayload({
  ok: true,
  companies: [
    {
      company_id: " org-1 ",
      display_name: " Acme AS ",
      logo_url: " https://cdn.example/logo.png ",
      referral_token: " tok_abc ",
      referral_channel: "merchant_referral",
      program_id: " prog-1 ",
      membership_id: " mem-1 ",
      membership_status: " active ",
    },
    { company_id: "", display_name: "skip" },
    { company_id: "org-2" },
  ],
});

assert.equal(mapped.length, 2);
assert.deepEqual(mapped[0], {
  companyId: "org-1",
  displayName: "Acme AS",
  logoUrl: "https://cdn.example/logo.png",
  referralToken: "tok_abc",
  referralChannel: "merchant_referral",
  programId: "prog-1",
  membershipId: "mem-1",
  membershipStatus: "active",
});
assert.deepEqual(mapped[1], {
  companyId: "org-2",
  displayName: "org-2",
  logoUrl: null,
  referralToken: null,
  referralChannel: null,
  programId: null,
  membershipId: null,
  membershipStatus: null,
});

assert.equal(resolveMerchantSellerCompanyId([], "org-1"), null);
assert.equal(
  resolveMerchantSellerCompanyId([{ companyId: "org-1" }], null),
  "org-1",
);
assert.equal(
  resolveMerchantSellerCompanyId(
    [{ companyId: "org-1" }, { companyId: "org-2" }],
    "org-2",
  ),
  "org-2",
);
assert.equal(
  resolveMerchantSellerCompanyId(
    [{ companyId: "org-1" }, { companyId: "org-2" }],
    null,
  ),
  null,
);
assert.equal(
  resolveMerchantSellerCompanyId(
    [{ companyId: "org-1" }, { companyId: "org-2" }],
    "org-9",
  ),
  null,
);

const verifiedEmpty = readSellerAuthorizedCompaniesPayload({
  ok: true,
  companies: [],
});
assert.equal(verifiedEmpty.ok, true);
if (verifiedEmpty.ok) {
  assert.deepEqual(verifiedEmpty.companies, []);
}

assert.deepEqual(readSellerAuthorizedCompaniesPayload(null), {
  ok: false,
  reason: "unavailable",
  companies: [],
  relatedCompanies: [],
});
assert.deepEqual(
  readSellerAuthorizedCompaniesPayload({
    ok: false,
    error: "unauthorized",
    companies: [{ company_id: "org-leak" }],
  }),
  {
    ok: false,
    reason: "unauthorized",
    companies: [],
    relatedCompanies: [],
  },
);
assert.equal(
  readSellerAuthorizedCompaniesPayload({
    ok: true,
    companies: [],
    note: "merchant_membership_tables_unavailable",
  }).ok,
  false,
);
const partialRead = readSellerAuthorizedCompaniesPayload({
  ok: true,
  companies: [],
  note: "authorized_companies_projection_partial",
});
assert.equal(partialRead.ok, false);
if (!partialRead.ok) {
  assert.equal(partialRead.reason, "partial");
}

const mixed = readSellerAuthorizedCompaniesPayload({
  ok: true,
  companies: [
    {
      company_id: "org-a",
      display_name: "Firm A",
      program_id: "prog-a",
      membership_id: "mem-a",
      membership_status: "active",
    },
    {
      company_id: "org-b",
      display_name: "Firm B",
      program_id: "prog-b",
      membership_id: "mem-b",
      membership_status: "pending",
    },
    {
      company_id: "org-c",
      display_name: "Firm C",
      program_id: "prog-c",
      membership_id: "mem-c",
      membership_status: "suspended",
    },
    {
      company_id: "org-d",
      display_name: "Firm D",
      program_id: "prog-d",
      membership_id: "mem-d",
      membership_status: "revoked",
    },
    {
      company_id: "org-e",
      display_name: "Firm E",
      program_id: "prog-e",
      membership_id: "mem-e",
      membership_status: "active",
    },
    {
      company_id: "org-f",
      display_name: "Firm F",
      program_id: "prog-f",
      membership_id: "mem-f",
      membership_status: "invited",
    },
    {
      company_id: "org-g",
      display_name: "Firm G",
      program_id: "prog-g",
      membership_id: "mem-g",
      membership_status: "waitlist",
    },
    {
      company_id: "org-h",
      display_name: "Firm H",
      program_id: "prog-h",
      membership_id: "mem-h",
      membership_status: "inactive",
    },
    {
      company_id: "org-i",
      display_name: "Firm I",
      program_id: "prog-i",
      membership_id: "mem-i",
      membership_status: "removed",
    },
  ],
});
assert.equal(mixed.ok, true);
if (mixed.ok) {
  assert.deepEqual(
    mixed.companies.map((company) => company.companyId),
    ["org-a", "org-e"],
  );
  assert.deepEqual(
    mixed.relatedCompanies.map((company) => company.membershipStatus),
    [
      "active",
      "pending",
      "suspended",
      "revoked",
      "active",
      "invited",
      "waitlist",
      "inactive",
      "removed",
    ],
  );
  assert.equal(resolveMerchantSellerCompanyId(mixed.companies, "org-b"), null);
  assert.equal(resolveMerchantSellerCompanyId(mixed.companies, "org-f"), null);
  assert.equal(resolveMerchantSellerCompanyId(mixed.companies, "org-e"), "org-e");
  assert.equal(resolveMerchantSellerCompanyId(mixed.companies, null), null);
}

assert.deepEqual(
  activeSellerAuthorizedCompanies(mapped).map((company) => company.companyId),
  ["org-1", "org-2"],
);

console.log("seller-authorized-companies-load.test.ts: ok");
