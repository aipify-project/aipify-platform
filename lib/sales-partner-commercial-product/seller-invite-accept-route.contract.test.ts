/**
 * Invite accept page + API route inventory — fail-closed until Core writer YES.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  SELLER_JOURNEY_ROUTES,
  SELLER_JOURNEY_SMOKE_STEPS,
} from "./seller-journey-routes";

assert.equal(
  SELLER_JOURNEY_ROUTES.sellersInviteAcceptPage,
  "/app/sales-partner/invite/accept",
);
assert.equal(
  SELLER_JOURNEY_ROUTES.sellersInviteAcceptApi,
  "/api/app/sales-partner/sellers/invite/accept",
);
assert.equal(
  SELLER_JOURNEY_ROUTES.sellersInvitationsTab,
  "/app/sales-partner/sellers?tab=invitations",
);

assert.ok(
  SELLER_JOURNEY_SMOKE_STEPS.some((s) => /invite accept|InviteAccept|sellersInviteAccept/i.test(s)),
);
assert.ok(
  SELLER_JOURNEY_SMOKE_STEPS.some((s) => /list_sales_partner_seller_invitations/i.test(s)),
);

const page = join(process.cwd(), "app/app/sales-partner/invite/accept/page.tsx");
const api = join(
  process.cwd(),
  "app/api/app/sales-partner/sellers/invite/accept/route.ts",
);
const panel = join(
  process.cwd(),
  "components/app/sales-partner-commercial/SalesPartnerInviteAcceptPanel.tsx",
);
assert.ok(existsSync(page));
assert.ok(existsSync(api));
assert.ok(existsSync(panel));

const apiSrc = readFileSync(api, "utf8");
assert.match(apiSrc, /createHash\(["']sha256["']\)|sha256/);
assert.match(apiSrc, /accept_sales_partner_seller_invitation/);
assert.match(apiSrc, /423/);
assert.doesNotMatch(apiSrc, /p_raw_token|plaintext.?token/i);

const panelSrc = readFileSync(panel, "utf8");
assert.match(panelSrc, /href="\/app\/sales-partner\/products"/);

const layout = readFileSync(
  join(process.cwd(), "app/app/sales-partner/layout.tsx"),
  "utf8",
);
assert.match(layout, /isSalesPartnerInviteAcceptSurface/);
assert.match(layout, /getAuthenticatedUserFromSession/);

const appLayout = readFileSync(join(process.cwd(), "app/app/layout.tsx"), "utf8");
assert.match(appLayout, /salesPartnerGuestSurface/);
assert.match(appLayout, /isSalesPartnerAppSurface/);
assert.match(appLayout, /isGrowthPartnerAppSurface/);

const sellersApi = readFileSync(
  join(process.cwd(), "app/api/app/sales-partner/sellers/route.ts"),
  "utf8",
);
assert.match(sellersApi, /list_sales_partner_seller_invitations/);
assert.match(sellersApi, /invitationId/);

console.log("seller-invite-accept-route.contract.test.ts: ok");
