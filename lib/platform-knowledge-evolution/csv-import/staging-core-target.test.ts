import assert from "node:assert/strict";
import test from "node:test";
import { isAipifyStagingCoreTarget } from "./staging-core-target";
import {
  isBulkKnowledgePublicationEnabled,
  resolveAuthenticatedActorE2eGate,
} from "./distribution";

test("Staging Core URL detection is explicit and Production default stays fail-closed", () => {
  assert.equal(isAipifyStagingCoreTarget("https://auedugihkduoaikfusqe.supabase.co"), true);
  assert.equal(isAipifyStagingCoreTarget("https://qbcqoixhrvhnuwphefvw.supabase.co"), false);
  // Default test process has no Staging URL / PASS env — Production-safe.
  assert.equal(resolveAuthenticatedActorE2eGate(), "MISSING");
  assert.equal(isBulkKnowledgePublicationEnabled(), false);
});