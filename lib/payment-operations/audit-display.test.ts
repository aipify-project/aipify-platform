import assert from "node:assert/strict";
import { formatAuditChangeLines, summarizeAuditChange } from "./audit-display";

{
  const lines = formatAuditChangeLines({
    mode: "test",
    enabled: false,
    api_key: "sk_live_should_mask",
  });
  assert.ok(lines.some((line) => line.includes("mode: test")));
  assert.ok(lines.some((line) => line.includes("api_key: [masked]")));
  assert.equal(summarizeAuditChange({}, "none"), "none");
  console.log("audit-display.test.ts: ok");
}
