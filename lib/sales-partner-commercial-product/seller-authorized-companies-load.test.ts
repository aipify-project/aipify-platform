import assert from "node:assert/strict";
import { mapSellerAuthorizedCompaniesPayload } from "./seller-authorized-companies-load";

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
});
assert.deepEqual(mapped[1], {
  companyId: "org-2",
  displayName: "org-2",
  logoUrl: null,
  referralToken: null,
  referralChannel: null,
});

console.log("seller-authorized-companies-load.test.ts: ok");
