import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  PUBLIC_RECRUITMENT_APPLY_ACTIVATED,
  PUBLIC_RECRUITMENT_CORE_RPCS,
} from "./public-recruitment-core";
import { normalizeRecruitmentSlug, resolvePublicRecruitmentPage } from "./public-recruitment-page";

assert.equal(PUBLIC_RECRUITMENT_APPLY_ACTIVATED, false);
assert.equal(
  PUBLIC_RECRUITMENT_CORE_RPCS.getPublishedLanding,
  "get_public_sales_partner_recruitment_landing",
);
assert.equal(
  PUBLIC_RECRUITMENT_CORE_RPCS.submitApplication,
  "submit_public_sales_partner_seller_application",
);

const sql = readFileSync(
  join(process.cwd(), PUBLIC_RECRUITMENT_CORE_RPCS.sqlCandidate),
  "utf8",
);
assert.match(sql, /get_public_sales_partner_recruitment_landing/);
assert.match(sql, /submit_public_sales_partner_seller_application/);
assert.match(sql, /grant execute[\s\S]*to anon, authenticated/i);
assert.doesNotMatch(sql, /grant (select|all) on table/i);

assert.equal(normalizeRecruitmentSlug("  Demo-Slug  "), "demo-slug");
assert.equal(normalizeRecruitmentSlug("Bad Slug!"), null);

const unpublished = resolvePublicRecruitmentPage({
  slug: "demo",
  published: false,
  snapshot: {
    companyDisplayName: "Acme",
    programDisplayName: "Partners",
    headline: "Join",
    intro: "Hello",
    benefitsText: "",
    supportContact: "",
    termsUrl: null,
    privacyUrl: null,
    logoPath: null,
    commissionSummary: null,
  },
});
assert.equal(unpublished.ok, false);
if (!unpublished.ok) assert.equal(unpublished.reason, "unpublished");

console.log("public-recruitment-core.contract.test.ts: PASS");
