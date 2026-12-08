"use client";

import { PlatformKnowledgeAdminPanel } from "@/components/platform/platform-knowledge-evolution/PlatformKnowledgeAdminPanel";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { PlatformKnowledgeFaqAdminLabels } from "@/lib/platform-kompis/faq-admin-labels";
import type { KnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
import type { KnowledgeCsvImportLabels } from "@/lib/platform-knowledge-evolution/csv-import-labels";
import type { PlatformKnowledgeAdminLabels } from "@/lib/platform-knowledge-evolution/admin/admin-labels";
import type { KnowledgeTranslationLabels } from "@/lib/platform-knowledge-translation/labels";

type PlatformKnowledgeFaqAdminPanelProps = {
  labels: PlatformKnowledgeFaqAdminLabels | PlatformKnowledgeAdminLabels;
  evolutionLabels: KnowledgeEvolutionCenterLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  audiencesPendingNote?: string;
  csvImportLabels: KnowledgeCsvImportLabels;
  translationLabels: KnowledgeTranslationLabels;
  actionLabels?: Record<string, string>;
};

export function PlatformKnowledgeFaqAdminPanel(props: PlatformKnowledgeFaqAdminPanelProps) {
  return (
    <PlatformKnowledgeAdminPanel
      kind="faq"
      {...props}
      labels={props.labels as PlatformKnowledgeAdminLabels}
      actionLabels={props.actionLabels}
    />
  );
}
