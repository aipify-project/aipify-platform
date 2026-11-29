import assert from "node:assert/strict";
import {
  restoreTenantSellerMessageFolder,
  sendTenantSellerMessage,
  setTenantSellerMessageFolder,
} from "./core-client";

const rpc = {
  rpc: async () => ({ data: null, error: { message: "fixture_rpc_denied" } }),
};

async function run(): Promise<void> {
  const send = await sendTenantSellerMessage(rpc, {
    programId: "p1",
    sellerUserId: "s1",
    direction: "seller_to_admin",
    body: "hello",
  });
  assert.equal(send.ok, false);
  if (!send.ok) assert.equal(send.error, "rpc_error");

  const folder = await setTenantSellerMessageFolder(rpc, {
    messageIds: ["m1"],
    folder: "archive",
  });
  assert.equal(folder.ok, false);
  if (!folder.ok) assert.equal(folder.error, "rpc_error");

  const restored = await restoreTenantSellerMessageFolder(rpc, {
    messageIds: ["m1"],
    folder: "inbox",
  });
  assert.equal(restored.ok, false);
  if (!restored.ok) assert.equal(restored.error, "rpc_error");
}

run()
  .then(() => {
    console.log("tenant-seller-messages/core-client.test.ts: ok");
  })
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
