import assert from "node:assert/strict";
import {
  listBlockedSupportChannelActivations,
  listSupportChannelActivationGates,
  supportOutboundEmailSendConfigured,
} from "./channel-activation-gates";
import { websiteKompisPanelsMustNotShareUncheckedGreen } from "@/lib/platform-portal/website-kompis-status-matrix";
import {
  ADMIN_COMMERCIAL_PROVISION_PRODUCTS,
  resolvePlaneAction,
} from "@/lib/app-commerce/admin-commercial-provisioning";

{
  const gates = listSupportChannelActivationGates();
  assert.equal(gates.length, 5);
  assert.ok(gates.every((g) => typeof g.businessLabel === "string" && g.businessLabel.length > 0));
  const blocked = listBlockedSupportChannelActivations();
  assert.ok(blocked.some((g) => g.channelId === "module"));
  assert.ok(blocked.some((g) => g.channelId === "kompis"));
  assert.equal(supportOutboundEmailSendConfigured(), false);
}

assert.equal(websiteKompisPanelsMustNotShareUncheckedGreen(), true);

assert.ok(ADMIN_COMMERCIAL_PROVISION_PRODUCTS.includes("design_pack"));
assert.equal(ADMIN_COMMERCIAL_PROVISION_PRODUCTS.includes("kompis_design" as never), false);

{
  const design = resolvePlaneAction("design_pack", "admin_manual");
  assert.equal(design.plane, "tenant_modules_or_product_access");
  if (design.plane === "tenant_modules_or_product_access") {
    assert.equal(design.rpc, "admin_provision_commercial_entitlement");
    assert.equal(design.ready, false);
  }
}

console.log("channel-activation-gates + status matrix + design_pack plane: ok");
