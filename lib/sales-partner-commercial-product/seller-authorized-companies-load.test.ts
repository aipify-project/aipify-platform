import assert from "node:assert/strict";
import {
  mapSellerAuthorizedCompaniesPayload,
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
});
assert.deepEqual(mapped[1], {
  companyId: "org-2",
  displayName: "org-2",
  logoUrl: null,
  referralToken: null,
  referralChannel: null,
  programId: null,
  membershipId: null,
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

console.log("seller-authorized-companies-load.test.ts: ok");
