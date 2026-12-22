import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const candidate = "docs/platform/sql-candidates/csp_attribution_link_product_scope_v1.sql";
const rollback = "docs/platform/sql-candidates/csp_attribution_link_product_scope_v1_rollback.sql";

test("product-scope SQL candidate stays PREPARED_ONLY and does not backfill", () => {
  const sql = readFileSync(candidate, "utf8");
  assert.match(sql, /PREPARED_ONLY/);
  assert.match(sql, /NO backfill/);
  assert.match(sql, /product_id uuid references public\.csp_sales_products/);
  assert.match(sql, /'product_key', p\.product_key/);
  assert.doesNotMatch(sql, /update public\.csp_attribution_links/i);
  assert.doesNotMatch(sql, /delete from public\.csp_attribution_links/i);
});

test("product-scope rollback restores the previous overview link payload", () => {
  const sql = readFileSync(rollback, "utf8");
  assert.match(sql, /drop column if exists product_id/);
  assert.doesNotMatch(sql, /left join public\.csp_sales_products p on p\.id = l\.product_id/);
});

test("product-scope SQL sidecars match candidate bytes", () => {
  for (const file of [candidate, rollback]) {
    const digest = createHash("sha256").update(readFileSync(file)).digest("hex");
    const sidecar = readFileSync(`${file}.sha256`, "utf8").trim().split(/\s+/)[0];
    assert.equal(sidecar, digest);
  }
});
