import assert from "node:assert/strict";
import {
  buildKompisActionLabelCatalog,
  entryMatchesAudiences,
  resolveKompisDestinationGroup,
} from "./destination-groups";
import { listKompisNavigationActions } from "./registry";

const actions = listKompisNavigationActions();
assert.ok(actions.length > 0);

const platform = actions.find((entry) => entry.actionKey.startsWith("platform."));
assert.ok(platform);
assert.equal(resolveKompisDestinationGroup(platform!), "platform");

const team = actions.find((entry) => entry.actionKey === "teamMembers");
assert.ok(team);
assert.equal(resolveKompisDestinationGroup(team!), "app");
assert.equal(entryMatchesAudiences(team!, ["app_customer"]), true);
assert.equal(entryMatchesAudiences(team!, ["platform_admin"]), false);
assert.equal(entryMatchesAudiences(team!, []), false);

const catalog = buildKompisActionLabelCatalog((key) =>
  key === "customerApp.portalStructure.pages.teamMembers.title" ? "Team members" : key,
);
assert.equal(catalog.teamMembers, "Team members");
assert.ok(!String(catalog.teamMembers).includes("/app/"));

console.log("ok destination-groups.test.ts", actions.length);
