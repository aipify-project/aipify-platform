import assert from "node:assert/strict";
import {
  isInventedSupportProductLabel,
  parseProvenSupportIdentity,
} from "./support-identity-proof";

assert.deepEqual(
  parseProvenSupportIdentity({
    ok: true,
    found: true,
    customer_id: "c1",
    organization_name: "Acme",
    product_label: null,
    avatar_url: null,
  }),
  {
    customer_id: "c1",
    organization_name: "Acme",
    product_label: null,
    avatar_url: null,
  },
);
assert.equal(parseProvenSupportIdentity({ ok: false }).customer_id, null);
assert.equal(isInventedSupportProductLabel("starter"), true);
assert.equal(isInventedSupportProductLabel("Website Kompis"), false);

console.log("support-identity-proof.test.ts: ok");
