/**
 * P0: authorized Core evidence must ground the model — never dump raw keys to customers.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sanitizeKompisAnswerText } from "./answer-sanitize";
import { extractGroundedAskAnswerText } from "./grounded-ask-parse";

const orchestrator = readFileSync(
  join(process.cwd(), "lib/companion-runtime/orchestrator.ts"),
  "utf8",
);

assert.match(orchestrator, /Never inject raw evidence keys into customer-visible directAnswer/);
assert.doesNotMatch(orchestrator, /factsBlock/);
assert.doesNotMatch(
  orchestrator,
  /directAnswer: weakPrior[\s\S]*factsBlock/,
);

const dumped =
  "agreement_plan: Business owned_products: none_listed catalog_product: Kompis Web; price=599 page_path: /app/sales-partner/products trusted_server_time_utc: 2026-12-16T16:27:14.127Z\n\nDu er i Sales Partner.";
const cleaned = sanitizeKompisAnswerText(dumped);
assert.doesNotMatch(cleaned, /agreement_plan/);
assert.doesNotMatch(cleaned, /owned_products/);
assert.doesNotMatch(cleaned, /catalog_product/);
assert.doesNotMatch(cleaned, /page_path/);
assert.doesNotMatch(cleaned, /trusted_server_time/);
assert.match(cleaned, /Sales Partner/);

assert.equal(
  extractGroundedAskAnswerText('{"answer":"Du er på Produkter i Selgerpanelet.","covered":true}'),
  "Du er på Produkter i Selgerpanelet.",
);
assert.equal(extractGroundedAskAnswerText("Enkel vanlig tekst."), "Enkel vanlig tekst.");

const reasoner = readFileSync(
  join(process.cwd(), "lib/platform-kompis/grounded-ask-reasoner.ts"),
  "utf8",
);
assert.match(reasoner, /costControls: "optional"/);
assert.match(reasoner, /extractGroundedAskAnswerText/);

const shell = readFileSync(
  join(process.cwd(), "components/platform/platform-kompis/PlatformKompisAssistantShell.tsx"),
  "utf8",
);
assert.match(shell, /ASK_TIMEOUT_MS = 90_000/);

console.log("grounded-ask-no-raw-evidence.test.ts: ok");
