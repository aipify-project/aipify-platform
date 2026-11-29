import assert from "node:assert/strict";
import {
  restoreTenantSellerMessageFolder,
  sendTenantSellerMessage,
  setTenantSellerMessageFolder,
} from "./core-client";

const rpc = {
  rpc: async () => {
    throw new Error("rpc_must_not_run_when_core_not_applied");
  },
};

async function run(): Promise<void> {
  const send = await sendTenantSellerMessage(rpc, {
    programId: "p1",
    sellerUserId: "s1",
    direction: "seller_to_admin",
    body: "hello",
  });
  assert.equal(send.ok, false);
  if (!send.ok) assert.equal(send.error, "core_not_applied");

  const folder = await setTenantSellerMessageFolder(rpc, {
    messageIds: ["m1"],
    folder: "archive",
  });
  assert.equal(folder.ok, false);
  if (!folder.ok) assert.equal(folder.error, "core_not_applied");

  const restored = await restoreTenantSellerMessageFolder(rpc, {
    messageIds: ["m1"],
    folder: "inbox",
  });
  assert.equal(restored.ok, false);
  if (!restored.ok) assert.equal(restored.error, "core_not_applied");
}

run()
  .then(() => {
    console.log("tenant-seller-messages/core-client.test.ts: ok");
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
