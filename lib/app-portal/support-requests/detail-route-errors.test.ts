import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const detailRoute = readFileSync(
  join(process.cwd(), "app/api/aipify/support-requests/[id]/route.ts"),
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

console.log("detail-route-errors.test.ts: ok");
