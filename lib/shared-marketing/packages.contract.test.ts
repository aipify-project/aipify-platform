import assert from "node:assert/strict";
import {
  programKindDisplayKey,
  resolveSharedMarketingCustomerNotice,
} from "./packages";
import {
  buildEmptyChannelStats,
  formatChannelMetric,
  metricOrUnavailable,
} from "./channel-stats";
import { THEME_CORE_CONTRACT_ON_MAIN } from "@/lib/kompis-design-pack/theme-core-availability";
import { SHARED_MARKETING_CHANNELS } from "./channel-formats";

assert.equal(programKindDisplayKey("tenant_commercial"), "tenant");
assert.equal(programKindDisplayKey("growth_partners_csp"), "growth");
assert.equal(programKindDisplayKey("aipify_owned"), "aipify");
assert.equal(programKindDisplayKey("other"), "unknown");

assert.equal(
  resolveSharedMarketingCustomerNotice({
    notice: "shared_marketing_core_pending",
    persisted: false,
    writesActivated: false,
    storageActivated: false,
    publishActivated: false,
    packageCount: 0,
  }),
  "writer_closed",
);

assert.equal(
  resolveSharedMarketingCustomerNotice({
    notice: "shared_marketing_core_pending",
    persisted: false,
    writesActivated: true,
    storageActivated: true,
    publishActivated: true,
    packageCount: 0,
  }),
  "core_pending",
);

assert.equal(metricOrUnavailable(null).kind, "unavailable");
assert.equal(metricOrUnavailable(0).kind, "measured");
assert.equal(formatChannelMetric({ kind: "unavailable" }, "—"), "—");
assert.equal(formatChannelMetric({ kind: "measured", value: 3 }, "—"), "3");

const unknown = buildEmptyChannelStats(
  SHARED_MARKETING_CHANNELS.map((c) => c.key),
  false,
);
assert.equal(unknown[0]?.clicks.kind, "unavailable");
const measured = buildEmptyChannelStats(["website"], true);
assert.deepEqual(measured[0]?.clicks, { kind: "measured", value: 0 });

assert.equal(THEME_CORE_CONTRACT_ON_MAIN, false);

console.log("packages.contract.test.ts: ok");
