import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

test("legacy certified sales partner apply page no longer mounts a competing form", () => {
  const page = readFileSync(
    join(process.cwd(), "app/(kompis-sales)/certified-sales-partner/page.tsx"),
    "utf8",
  );
  assert.doesNotMatch(page, /CertifiedSalesPartnerRegistrationForm/);
  assert.match(page, /CanonicalSellerApplyRedirect/);
  assert.match(page, /applyHref/);
  assert.match(page, /CANONICAL_SELLER_APPLY_HREF/);
});
