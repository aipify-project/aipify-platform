export const DEVELOPER_KNOWLEDGE_BASE_PATH = "content/knowledge/aipify/developers";

export const DEVELOPER_ASSISTANT_RULES = [
  "Use Developer Knowledge Center first.",
  "Explain required permissions.",
  "Explain Governance implications.",
  "Explain Sandbox restrictions.",
  "Provide examples whenever possible.",
  "Never recommend bypassing security.",
  "Promote least-privilege architecture.",
  "Explain publishing expectations.",
  "Encourage testing before deployment.",
  "Recommend auditable implementations.",
] as const;

export const DEVELOPER_RECOMMENDATIONS = [
  "Minimal permissions.",
  "Reusable components.",
  "Clear documentation.",
  "Versioned releases.",
  "Safe defaults.",
  "Governance compatibility.",
  "Tenant isolation awareness.",
  "Strong error handling.",
  "Audit-friendly designs.",
  "Knowledge Center documentation for every extension.",
] as const;

export const DEVELOPER_KNOWLEDGE_TOPICS = [
  "SDK",
  "Skills",
  "Agents",
  "Marketplace",
  "Governance",
  "Permissions",
  "Sandbox",
  "Desktop Extensions",
  "Blueprints",
  "Publishing",
  "Integrations",
  "Workflows",
] as const;

const DEVELOPER_LOW_CONFIDENCE_NOTES: Record<string, string> = {
  en: "I'm not fully confident in this developer guidance. Please verify against the Developer Portal or escalate for human review before deploying to production.",
  no: "Jeg er ikke helt trygg på denne utviklerveiledningen. Kontroller mot Utviklerportalen eller eskaler til menneskelig gjennomgang før produksjonssetting.",
  sv: "Jag är inte helt säker på den här utvecklarvägledningen. Kontrollera mot Utvecklarportalen eller eskalera till mänsklig granskning innan driftsättning i produktion.",
  da: "Jeg er ikke helt sikker på denne udviklervejledning. Kontrollér mod Udviklerportalen eller eskaler til menneskelig gennemgang før idriftsættelse i produktion.",
  pl: "Nie mam pełnej pewności co do tych wskazówek dla deweloperów. Sprawdź je w Portalu dewelopera albo przekaż do przeglądu przez człowieka przed wdrożeniem produkcyjnym.",
  uk: "Я не повністю впевнений у цих рекомендаціях для розробників. Перевірте їх у Порталі розробника або передайте на людську перевірку перед впровадженням у продакшен.",
  es: "No estoy del todo seguro de esta guía para desarrolladores. Verifíquela en el Portal de desarrolladores o escálela a revisión humana antes de desplegar en producción.",
};

/** Low-confidence footer when developer guidance should be escalated for review. Missing locale copy stays empty. */
export function developerLowConfidenceNote(locale: string | null | undefined): string {
  const tag = String(locale ?? "").trim().toLowerCase().replace(/_/g, "-");
  if (!tag) return "";
  const base = tag.split("-")[0] ?? "";
  if (base === "nb" || base === "nn") return DEVELOPER_LOW_CONFIDENCE_NOTES.no;
  return DEVELOPER_LOW_CONFIDENCE_NOTES[base] ?? "";
}
