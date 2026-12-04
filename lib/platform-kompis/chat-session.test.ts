import assert from "node:assert/strict";
import test from "node:test";
import {
  clearPlatformKompisChatSession,
  readPlatformKompisChatSession,
  writePlatformKompisChatSession,
} from "./chat-session";

test("chat session retains messages within workspace and blocks cross-org", () => {
  if (typeof sessionStorage === "undefined") {
    console.log("chat session tests skipped — no sessionStorage");
    return;
  }
  clearPlatformKompisChatSession("app");
  writePlatformKompisChatSession({
    version: 1,
    workspace: "app",
    organizationKey: "org-a",
    programScopeId: null,
    messages: [{ id: "1", role: "user", content: "hello" }],
    updatedAt: Date.now(),
  });
  const same = readPlatformKompisChatSession({
    workspace: "app",
    organizationKey: "org-a",
  });
  assert.equal(same?.messages.length, 1);
  const crossOrg = readPlatformKompisChatSession({
    workspace: "app",
    organizationKey: "org-b",
  });
  assert.equal(crossOrg, null);
  const otherWorkspace = readPlatformKompisChatSession({
    workspace: "platform",
    organizationKey: "org-a",
  });
  assert.equal(otherWorkspace, null);
  clearPlatformKompisChatSession("app");
});
