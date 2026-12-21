import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const knowledgeCenter = readFileSync(
  join(process.cwd(), "components/app/knowledge/KnowledgeCenterPanel.tsx"),
  "utf8",
);
const knowledgeGaps = readFileSync(
  join(process.cwd(), "components/app/knowledge/KnowledgeGapsPanel.tsx"),
  "utf8",
);

assert.match(knowledgeCenter, /HomeKompisHelpButton/);
assert.match(knowledgeCenter, /query=\{`\$\{labels\.askKompis\}: \$\{labels\.title\}`\}/);
assert.doesNotMatch(knowledgeCenter, />\s*Retry\s*</);
assert.doesNotMatch(knowledgeCenter, /Knowledge Evolution/);
assert.match(knowledgeGaps, /HomeKompisHelpButton/);
assert.match(knowledgeGaps, /labels\.frequency/);
assert.doesNotMatch(knowledgeGaps, /Asked \{gap\.frequency_count\} times/);

console.log("knowledge-center-kompis.test.ts: ok");
