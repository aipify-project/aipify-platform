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

for (const file of [
  "components/app/corporate-memory/CorporateMemoryEnginePanel.tsx",
  "components/app/organizational-memory-center/OrganizationalMemoryCenterPanel.tsx",
  "components/app/organizational-learning-center/OrganizationalLearningCenterPanel.tsx",
  "app/app/knowledge/memory/page.tsx",
  "app/app/knowledge/evolution/page.tsx",
  "app/app/knowledge-center-engine/page.tsx",
  "components/app/settings/EmployeeKnowledgeAdminPanel.tsx",
  "components/app/settings/KnowledgeSettingsPanel.tsx",
  "components/app/app-portal/CommunicationsPanel.tsx",
  "components/app/app-portal/CommunicationDetailPanel.tsx",
  "components/app/service-experience/ServiceCommunicationsPanel.tsx",
  "components/app/learning-engine/LearningEngineDashboardPanel.tsx",
  "components/app/learning/LearningReviewCenterPanel.tsx",
  "components/app/learning-engine/LearningEngineSettingsPanel.tsx",
  "components/app/learning-engine/LearningEngineRulesPanel.tsx",
  "components/app/learning-engine/LearningEngineEventsPanel.tsx",
  "components/app/learning-engine/LearningEngineAuditPanel.tsx",
  "components/app/knowledge-network-operations/KnowledgeNetworkPanel.tsx",
  "components/app/knowledge-graph-operations/KnowledgeGraphPanel.tsx",
]) {
  const source = readFileSync(join(process.cwd(), file), "utf8");
  assert.match(source, /HomeKompisHelpButton/);
}

console.log("knowledge-center-kompis.test.ts: ok");
