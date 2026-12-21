import assert from "node:assert/strict";
import {
  looksLikeUpstreamGatewayFailure,
  sanitizeCustomerErrorDetail,
} from "./sanitize-customer-error-detail";
import { classifyCspPortalResponse } from "./portal-gate";

assert.equal(sanitizeCustomerErrorDetail("<html>521</html>"), null);
assert.equal(sanitizeCustomerErrorDetail("521"), null);
assert.equal(sanitizeCustomerErrorDetail("portal_load_failed"), "portal_load_failed");
assert.equal(looksLikeUpstreamGatewayFailure({ status: 521 }), true);
assert.equal(
  classifyCspPortalResponse(521, {}).kind,
  "error",
);
{
  const classified = classifyCspPortalResponse(521, { detail: "<html>cloudflare</html>" });
  assert.equal(classified.kind, "error");
  if (classified.kind === "error") assert.equal(classified.detail, null);
}
assert.equal(
  classifyCspPortalResponse(503, { backend_ready: false, found: false }).kind,
  "backend_closed",
);
assert.equal(
  classifyCspPortalResponse(503, { backend_ready: false, found: false, detail: "<html>nope</html>" })
    .kind,
  "error",
);

console.log("sanitize-customer-error-detail.test.ts: all assertions passed");
