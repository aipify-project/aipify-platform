import {
  PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS,
  PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS,
  PLATFORM_KNOWLEDGE_CSV_OPTIONAL_HEADERS,
  PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER,
  knowledgeCsvGuidanceKeys,
  sanitizeCsvCellForExport,
  type PlatformKnowledgeCsvKind,
} from "./schema";
import { knowledgeCsvCell } from "./parse";

export function buildKnowledgeCsvTemplate(kind: PlatformKnowledgeCsvKind): string {
  const headers = [
    ...(kind === "faq"
      ? PLATFORM_KNOWLEDGE_FAQ_CSV_HEADERS
      : PLATFORM_KNOWLEDGE_ARTICLE_CSV_HEADERS),
    ...PLATFORM_KNOWLEDGE_CSV_OPTIONAL_HEADERS,
  ];
  const guidance = knowledgeCsvGuidanceKeys();
  const audienceExample = guidance.audiences.slice(0, 2).join(
    PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER,
  );
  const productExample = (guidance.products[0] ?? "").trim();
  const panelExample = (guidance.panels[0] ?? "install").trim();

  const exampleFaq = [
    "example-faq-onboarding",
    "en",
    audienceExample || "platform_admin",
    "onboarding",
    "workspace",
    productExample,
    panelExample,
    "[example] How do I open my workspace?",
    "[example] Open APP and choose Command Center. Replace this row before import.",
    "/app/command-center",
    "example",
    "appDashboard",
  ];

  const exampleArticle = [
    "example-article-install",
    "en",
    audienceExample || "platform_admin",
    "install",
    "overview",
    productExample,
    panelExample,
    "[example] Install overview",
    "[example] Install connects Aipify to your existing system. Replace this row before import.",
    "/app/install",
    "example",
    "connectIntegration",
  ];

  const example = kind === "faq" ? exampleFaq : exampleArticle;
  const delimiter: "," | ";" = ",";
  const headerLine = headers
    .map((header) => knowledgeCsvCell(sanitizeCsvCellForExport(header), delimiter))
    .join(delimiter);
  const exampleLine = example
    .map((cell) => knowledgeCsvCell(sanitizeCsvCellForExport(cell), delimiter))
    .join(delimiter);

  const commentLines = [
    `# Aipify Platform Knowledge CSV template (${kind})`,
    `# Multi-value delimiter: ${PLATFORM_KNOWLEDGE_CSV_MULTI_VALUE_DELIMITER}`,
    `# File delimiter: , or ; (auto-detected). UTF-8. Example rows are skipped on import.`,
    `# Audiences (explicit): ${guidance.audiences.join("|")}`,
    `# Categories: ${guidance.categories.join("|")}`,
    `# Locales: ${guidance.locales.join("|")}`,
    `# Imported rows become DRAFT under Aipify internal ownership. No auto-publish.`,
    `# canonical_url = source/reference only. action_keys = verified Core navigation keys (pipe-delimited).`,
    `# Labels/icons are derived from the registry — never put display labels in CSV.`,
  ];

  return `${commentLines.join("\n")}\n${headerLine}\n${exampleLine}\n`;
}

export function knowledgeCsvTemplateFileName(kind: PlatformKnowledgeCsvKind): string {
  return kind === "faq"
    ? "aipify-platform-knowledge-faq-template.csv"
    : "aipify-platform-knowledge-article-template.csv";
}
