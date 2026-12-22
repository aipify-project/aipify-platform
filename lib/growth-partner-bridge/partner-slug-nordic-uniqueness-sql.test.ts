import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";

const candidate = "docs/platform/sql-candidates/gp_partner_slug_nordic_uniqueness_v1.sql";
const rollback = "docs/platform/sql-candidates/gp_partner_slug_nordic_uniqueness_v1_rollback.sql";

test("nordic slug SQL candidate stays PREPARED_ONLY and does not rewrite stored slugs", () => {
  const sql = readFileSync(candidate, "utf8");
  assert.match(sql, /PREPARED_ONLY/);
  assert.match(sql, /NO backfill/);
  assert.match(sql, /replace\(v_slug, 'ø', 'o'\)/);
  assert.match(sql, /_gp455a_partner_slug_taken/);
  assert.match(sql, /growth_partner_tracking_link_aliases/);
  assert.doesNotMatch(sql, /update public\.growth_partner_tracking_links\s+set slug/i);
  assert.doesNotMatch(sql, /delete from public\.growth_partner_tracking_links/i);
});

test("nordic slug rollback restores the live ASCII-only slugify contract", () => {
  const sql = readFileSync(rollback, "utf8");
  assert.match(sql, /regexp_replace\(v_slug, '\[\^a-z0-9\]\+', '-', 'g'\)/);
  assert.doesNotMatch(sql, /replace\(v_slug, 'ø', 'o'\)/);
  assert.match(sql, /drop function if exists public\._gp455a_partner_slug_taken/);
});

test("nordic slug SQL sidecars match candidate bytes", () => {
  for (const file of [candidate, rollback]) {
    const digest = createHash("sha256").update(readFileSync(file)).digest("hex");
    const sidecar = readFileSync(`${file}.sha256`, "utf8").trim().split(/\s+/)[0];
    assert.equal(sidecar, digest);
  }
});
