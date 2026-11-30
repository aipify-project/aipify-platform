/**
 * Local contract for the V11 Staging candidate. Does not apply SQL.
 * V10 bytes stay sealed and unapplied because they diverge from the canonical signature.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

const v10 = readFileSync(
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v10.sql",
  "utf8",
);
const v11 = readFileSync(
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v11.sql",
  "utf8",
);
const v11Hold = readFileSync(
  "docs/platform/sql-candidates/platform_support_core_security_final_closure_v11.HOLD.sql",
  "utf8",
);

assert.equal(
  sha(v10),
  "5a746c3e00e5bd6811c5c071a1b52d77929ce5d441c585e5975980c5e6625218",
);
assert.equal(
  sha(v11),
  "ca0f87966183f5a277914cd2a5429e8421a92e30d674beab4b15fb7c41c2289c",
);
assert.equal(sha(v11), sha(v11Hold));
assert.match(v11, /organizations o on o.id = c.id/);
assert.match(v11, /default_language/);
assert.match(v11, /platform_support_signatures/);
assert.match(v11, /logo_url/);
assert.match(v11, /PREPARED_ONLY_platform_support_core_security_final_closure_v11/);
assert.doesNotMatch(v11, /add column/i);
assert.doesNotMatch(v11, /insert into public\.platform_support_signatures/i);
