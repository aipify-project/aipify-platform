import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ACCEPTANCE_QUESTION_ARTICLE_MAP } from "@/lib/companion-platform-knowledge/platform-corpus";
import { resolveArticleIdForQuery } from "@/lib/companion-platform-knowledge/search-helpers";

const shell = readFileSync(
  join(process.cwd(), "components/platform/platform-kompis/PlatformKompisAssistantShell.tsx"),
  "utf8",
);
const actions = readFileSync(
  join(process.cwd(), "components/platform/platform-kompis/PlatformKompisAnswerActions.tsx"),
  "utf8",
);
const appLayout = readFileSync(join(process.cwd(), "app/app/layout.tsx"), "utf8");
const frozenAsk = readFileSync(
  join(process.cwd(), "app/api/marketing/companion/ask/route.ts"),
  "utf8",
);

assert.match(shell, /richChat/);
assert.match(shell, /welcomeTitleApp|welcomeTitle/);
assert.match(shell, /PlatformKompisWelcomeMascot/);
assert.match(shell, /sendMessage\(retryText, \{ retry: true \}\)/);
assert.match(shell, /insufficientEvidence/);
assert.match(shell, /\/app\/support\/requests\?new=1/);
assert.match(
  readFileSync(join(process.cwd(), "lib/platform-kompis/presentation.ts"), "utf8"),
  /kompis_mascot_premium_v2\.png/,
);
assert.match(actions, /KOMPIS_ASSISTANT_ASSETS/);
assert.match(appLayout, /workspace="app"/);
assert.doesNotMatch(shell, /WebsiteKompisEmbedWidget/);

assert.equal(resolveArticleIdForQuery("Hvilken priser har dere?"), "subscription-pricing");
assert.equal(resolveArticleIdForQuery("Hvilke priser har dere?"), "subscription-pricing");
assert.equal(ACCEPTANCE_QUESTION_ARTICLE_MAP["hvilken priser har dere?"], "subscription-pricing");

// Protected public ask route remains the marketing entry — this assignment must not rewrite it.
assert.match(frozenAsk, /public-companion-ask|marketing/);

console.log("platform-kompis app welcome contract: PASS");
