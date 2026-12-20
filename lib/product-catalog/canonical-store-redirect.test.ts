import assert from "node:assert/strict";
import { canonicalCustomerStoreHref } from "./canonical-store-redirect";

assert.equal(canonicalCustomerStoreHref({}), "/app/explore");
assert.equal(
  canonicalCustomerStoreHref({ searchParams: { category: "kompis", interval: "year" } }),
  "/app/explore?category=kompis&interval=year",
);
assert.equal(
  canonicalCustomerStoreHref({ productKey: "Kompis_Web", searchParams: { interval: "month" } }),
  "/app/explore?interval=month&product=kompis_web",
);
assert.equal(
  canonicalCustomerStoreHref({ searchParams: { scope: "licensed" } }),
  "/app/account/subscription?tab=products",
);
assert.equal(
  canonicalCustomerStoreHref({
    searchParams: { product: "kompis_web", returnTo: "https://evil.example", lang: "no" },
  }),
  "/app/explore?product=kompis_web&lang=no",
);
assert.equal(
  canonicalCustomerStoreHref({ searchParams: { returnTo: "/app/profile?tab=company" } }),
  "/app/explore?returnTo=%2Fapp%2Fprofile%3Ftab%3Dcompany",
);
assert.doesNotMatch(canonicalCustomerStoreHref({ searchParams: { product: "../x" } }), /\.\./);

console.log("canonical-store-redirect.test.ts: ok");
