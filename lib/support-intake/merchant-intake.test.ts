import assert from "node:assert/strict";
import {
  MERCHANT_SUPPORT_INTAKE_FEATURE_GATE,
  MERCHANT_SUPPORT_INTAKE_RPC,
  MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED,
  MERCHANT_SUPPORT_INTAKE_SQL_PATH,
  assertMerchantMembershipAllowsIntake,
  getMerchantSupportIntakeGateState,
  submitMerchantSupportIntake,
} from "./merchant-intake";

async function main() {
  assert.equal(MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED, false);
  assert.equal(MERCHANT_SUPPORT_INTAKE_FEATURE_GATE, false);
  assert.equal(MERCHANT_SUPPORT_INTAKE_RPC, "platform_support_intake_merchant_create");
  assert.match(MERCHANT_SUPPORT_INTAKE_SQL_PATH, /platform_support_intake_merchant_create_v1\.sql$/);

  const gate = getMerchantSupportIntakeGateState();
  assert.equal(gate.live, false);
  assert.equal(gate.growthPartnerRpc, "platform_support_intake_partner_create");
  assert.equal(gate.programKind, "tenant_commercial");
  assert.equal(gate.emailTransportEnabled, false);

  const inactive = assertMerchantMembershipAllowsIntake({
    userId: "u1",
    programId: "p1",
    membershipStatus: "terminated",
    role: "seller",
  });
  assert.equal(inactive && !inactive.ok ? inactive.code : null, "membership_inactive");

  assert.equal(
    assertMerchantMembershipAllowsIntake({
      userId: "u1",
      programId: "p1",
      membershipStatus: "active",
      role: "seller",
    }),
    null,
  );

  const closed = await submitMerchantSupportIntake({
    payload: { subject: "Need help with billing", message: "Long enough merchant support body." },
    actor: {
      userId: "u1",
      programId: "p1",
      membershipStatus: "active",
      role: "seller",
    },
    rpc: {
      rpc: async () => {
        throw new Error("must not call RPC while gates are off");
      },
    },
  });
  assert.equal(closed.ok, false);
  if (!closed.ok) {
    assert.equal(closed.code, "rpc_not_applied");
    assert.equal(closed.live, false);
  }

  console.log("merchant-intake.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
