import assert from "node:assert/strict";
import { resolveWorkspaceDisplayName } from "./workspace-display-name";

assert.equal(
  resolveWorkspaceDisplayName({
    companyName: "Acme AS",
    profileName: "Ada Lovelace",
    workspaceFallback: "Workspace",
  }),
  "Acme AS",
);

assert.equal(
  resolveWorkspaceDisplayName({
    companyName: "Ada Lovelace",
    profileName: "Ada Lovelace",
    workspaceFallback: "Workspace",
  }),
  "Workspace",
);

assert.equal(
  resolveWorkspaceDisplayName({
    companyName: "  ada lovelace  ",
    profileName: "Ada Lovelace",
    workspaceFallback: "Mitt arbeidsområde",
  }),
  "Mitt arbeidsområde",
);

assert.equal(
  resolveWorkspaceDisplayName({
    companyName: null,
    profileName: "Ada",
    workspaceFallback: "Workspace",
  }),
  "Workspace",
);

console.log("workspace-display-name.test.ts: ok");
