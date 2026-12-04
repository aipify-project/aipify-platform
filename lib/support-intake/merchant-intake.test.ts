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
  assert.equal(MERCHANT_SUPPORT_INTAKE_RPC_CONNECTED, true);
  assert.equal(MERCHANT_SUPPORT_INTAKE_FEATURE_GATE, true);
  assert.equal(MERCHANT_SUPPORT_INTAKE_RPC, "platform_support_intake_merchant_create");
  assert.match(MERCHANT_SUPPORT_INTAKE_SQL_PATH, /platform_support_intake_merchant_create_v1\.sql$/);

  const gate = getMerchantSupportIntakeGateState();
  assert.equal(gate.live, true);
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

  let rpcCalls = 0;
  const live = await submitMerchantSupportIntake({
    payload: { subject: "Need help with billing", message: "Long enough merchant support body." },
    actor: {
      userId: "u1",
      programId: "p1",
      membershipStatus: "active",
      role: "seller",
    },
    idempotencyKey: "test-idem-1",
    rpc: {
      rpc: async (fn, args) => {
        rpcCalls += 1;
        assert.equal(fn, MERCHANT_SUPPORT_INTAKE_RPC);
        assert.equal(args?.p_program_id, "p1");
        assert.equal(args?.p_idempotency_key, "test-idem-1");
        return {
          data: {
            ok: true,
            ticket_id: "00000000-0000-4000-8000-00000000t001",
            ticket_number: "AIP-TEST-1",
            channel: "merchant",
            program_kind: "tenant_commercial",
          },
          error: null,
        };
      },
    },
  });
  assert.equal(rpcCalls, 1);
  assert.equal(live.ok, true);
  if (live.ok) {
    assert.equal(live.live, true);
    assert.equal(live.channel, "merchant");
    assert.equal(live.ticketNumber, "AIP-TEST-1");
  }

  const denied = await submitMerchantSupportIntake({
    payload: { subject: "Need help with billing", message: "Long enough merchant support body." },
    actor: {
      userId: "u1",
      programId: "p1",
      membershipStatus: "suspended",
      role: "seller",
    },
    rpc: {
      rpc: async () => {
        throw new Error("must not call RPC for inactive membership");
      },
    },
  });
  assert.equal(denied.ok, false);
  if (!denied.ok) {
    assert.equal(denied.code, "membership_inactive");
    assert.equal(denied.live, false);
  }

  console.log("merchant-intake.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
