import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const detailRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/[id]/route.ts"),
  "utf8",
);
const reopenRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/[id]/reopen/route.ts"),
  "utf8",
);
const partnerSupportRoute = readFileSync(
  join(process.cwd(), "app/api/certified-sales-partner/support-requests/route.ts"),
  "utf8",
);
const assistantPanel = readFileSync(
  join(process.cwd(), "components/app/app-portal/SupportAssistantPanel.tsx"),
  "utf8",
);
const assistantSearchRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-assistant/search/route.ts"),
  "utf8",
);
const assistantContextRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-assistant/context/route.ts"),
  "utf8",
);
const companionPanel = readFileSync(
  join(process.cwd(), "components/app/companion-experience/CompanionPanel.tsx"),
  "utf8",
);
const replyRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/[id]/reply/route.ts"),
  "utf8",
);
const productsRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/eligible-products/route.ts"),
  "utf8",
);
const detailPanel = readFileSync(
  join(process.cwd(), "components/app/app-portal/SupportRequestDetailPanel.tsx"),
  "utf8",
);

assert.doesNotMatch(detailRoute, /Unauthorized|Not found|Failed to load support request|Failed to update support request/);
assert.match(detailRoute, /error_code: "unauthorized"/);
assert.match(detailRoute, /error_code: "not_found"/);
assert.match(detailRoute, /error_code: "read_failed"/);
assert.match(detailRoute, /supportRpcJsonError/);
assert.match(detailRoute, /update_failed/);
assert.doesNotMatch(detailRoute, /"create_failed"/);
assert.match(reopenRoute, /reopen_failed/);
assert.match(reopenRoute, /reopen_reason_required/);
assert.doesNotMatch(reopenRoute, /"create_failed"/);
assert.doesNotMatch(partnerSupportRoute, /Supportsaker er midlertidig utilgjengelige/);
assert.doesNotMatch(partnerSupportRoute, /Kunne ikke hente supportsaker/);
assert.match(partnerSupportRoute, /read_failed/);
assert.match(partnerSupportRoute, /core_not_applied/);

assert.doesNotMatch(replyRoute, /Unauthorized|Failed to post reply/);
assert.match(replyRoute, /error_code: "reply_failed"/);
assert.match(replyRoute, /error_code: "permission_denied"/);

assert.doesNotMatch(productsRoute, /Unauthorized|Failed to load eligible products/);
assert.match(productsRoute, /error_code: "unauthorized"/);

assert.match(detailPanel, /loadFailed/);
assert.match(detailPanel, /labels.loadErrorBody/);
assert.match(detailPanel, /labels.retry/);
assert.match(detailPanel, /HomeKompisHelpButton/);
assert.match(detailPanel, /query=\{`\$\{labels\.askKompis\}: \$\{labels\.title\}`\}/);
assert.match(detailPanel, /labels\.detail\.closeError/);
assert.match(detailPanel, /labels\.detail\.reopenError/);
assert.match(detailPanel, /if \(res\.ok\)/);
assert.match(assistantPanel, /labels\.searchError/);
assert.match(assistantPanel, /labels\.escalateError/);
assert.match(assistantPanel, /if \(!res\.ok\)/);
assert.doesNotMatch(assistantSearchRoute, /Unauthorized/);
assert.match(assistantSearchRoute, /error_code: "unauthorized"/);
assert.match(assistantSearchRoute, /error_code: "read_failed"/);
assert.doesNotMatch(assistantContextRoute, /Unauthorized/);
assert.match(assistantContextRoute, /error_code: "unauthorized"/);
assert.match(assistantContextRoute, /error_code: "read_failed"/);
assert.match(companionPanel, /labels\.supportEscalateError/);
assert.match(companionPanel, /if \(!res\.ok\)/);
assert.match(companionPanel, /setSupportEscalateError\(labels\.supportEscalateError\)/);

console.log("detail-route-errors.test.ts: ok");
