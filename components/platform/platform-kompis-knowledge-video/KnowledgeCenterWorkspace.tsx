"use client";

import { useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { PlatformLayoutClasses } from "@/lib/design/platform-layout";
import { KnowledgeEvolutionCenterPanel } from "@/components/platform/platform-knowledge-evolution";
import { PlatformKnowledgeFaqAdminPanel } from "@/components/platform/platform-kompis/PlatformKnowledgeFaqAdminPanel";
import type { KnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { KnowledgeCsvImportLabels } from "@/lib/platform-knowledge-evolution/csv-import-labels";
import type { PlatformKnowledgeAdminLabels } from "@/lib/platform-knowledge-evolution/admin/admin-labels";
import type { KompisKnowledgeVideoAdminLabels } from "@/lib/platform-kompis-knowledge-video";
import { PlatformKnowledgeAdminPanel } from "@/components/platform/platform-knowledge-evolution/PlatformKnowledgeAdminPanel";
import { KnowledgeTranslationJobsPanel } from "@/components/platform/platform-knowledge-evolution/KnowledgeTranslationJobsPanel";
import type { KnowledgeTranslationLabels } from "@/lib/platform-knowledge-translation/labels";
import { AudienceClassificationQueuePanel } from "./AudienceClassificationQueuePanel";
import { KompisKnowledgeVideoAdminPanel } from "./KompisKnowledgeVideoAdminPanel";

export type KnowledgeCenterTabId =
  | "overview"
  | "faq"
  | "articles"
  | "videos"
  | "evolution"
  | "classification"
  | "history"
  | "jobs";

type KnowledgeCenterWorkspaceProps = {
  evolutionLabels: KnowledgeEvolutionCenterLabels;
  videoLabels: KompisKnowledgeVideoAdminLabels;
  faqLabels: PlatformKnowledgeAdminLabels;
  csvImportLabels: KnowledgeCsvImportLabels;
  translationLabels: KnowledgeTranslationLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  audiencesPendingNote?: string;
  backHref: string;
  locale: string;
  centerNavLabels: Record<KnowledgeCenterTabId, string>;
  navAriaLabel: string;
  actionLabels?: Record<string, string>;
};

export function KnowledgeCenterWorkspace({
  evolutionLabels,
  videoLabels,
  faqLabels,
  csvImportLabels,
  translationLabels,
  audienceLabels,
  audiencesGroupLabel,
  audiencesPendingNote,
  backHref,
  locale,
  centerNavLabels,
  navAriaLabel,
  actionLabels,
}: KnowledgeCenterWorkspaceProps) {
  const [tab, setTab] = useState<KnowledgeCenterTabId>("overview");
  const OverviewIcon = AIPIFY_ICONS["nav.dashboard"].component;
  const FaqIcon = AIPIFY_ICONS["comm.support"].component;
  const ArticlesIcon = AIPIFY_ICONS["nav.knowledge"].component;
  const MediaIcon = AIPIFY_ICONS["comm.media"].component;
  const EvolutionIcon = AIPIFY_ICONS["sales.analytics"].component;
  const ClassificationIcon = AIPIFY_ICONS["action.filter"].component;
  const HistoryIcon = AIPIFY_ICONS["nav.history"].component;
  const JobsIcon = AIPIFY_ICONS["nav.language"].component;

  const tabs: {
    id: KnowledgeCenterTabId;
    label: string;
    icon: typeof OverviewIcon;
  }[] = [
    { id: "overview", label: centerNavLabels.overview, icon: OverviewIcon },
    { id: "faq", label: centerNavLabels.faq, icon: FaqIcon },
    { id: "articles", label: centerNavLabels.articles, icon: ArticlesIcon },
    { id: "videos", label: centerNavLabels.videos, icon: MediaIcon },
    { id: "evolution", label: centerNavLabels.evolution, icon: EvolutionIcon },
    { id: "classification", label: centerNavLabels.classification, icon: ClassificationIcon },
    { id: "history", label: centerNavLabels.history, icon: HistoryIcon },
    { id: "jobs", label: centerNavLabels.jobs, icon: JobsIcon },
  ];

  return (
    <div className={PlatformLayoutClasses.sectionGap}>
      <nav className="flex flex-wrap gap-2" aria-label={navAriaLabel}>
        {tabs.map((entry) => {
          const active = tab === entry.id;
          const Icon = entry.icon;
          return (
            <button
              key={entry.id}
              type="button"
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ring-1 ${
                active
                  ? "bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500 ring-emerald-200"
                  : PlatformLayoutClasses.tabIdle
              }`}
              aria-pressed={active}
              onClick={() => setTab(entry.id)}
            >
              <span className="inline-flex size-7 items-center justify-center rounded-lg bg-violet-50 text-violet-700 ring-1 ring-violet-100">
                <Icon className="size-3.5" aria-hidden />
              </span>
              {entry.label}
            </button>
          );
        })}
      </nav>

      {tab === "overview" ? (
        <KnowledgeEvolutionCenterPanel
          labels={evolutionLabels}
          backHref={backHref}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          audiencesPendingNote={audiencesPendingNote}
          focus="overview"
        />
      ) : null}
      {tab === "faq" ? (
        <PlatformKnowledgeFaqAdminPanel
          labels={faqLabels}
          evolutionLabels={evolutionLabels}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          audiencesPendingNote={audiencesPendingNote}
          csvImportLabels={csvImportLabels}
          translationLabels={translationLabels}
          actionLabels={actionLabels}
        />
      ) : null}
      {tab === "articles" ? (
        <PlatformKnowledgeAdminPanel
          kind="article"
          labels={faqLabels}
          evolutionLabels={evolutionLabels}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          audiencesPendingNote={audiencesPendingNote}
          csvImportLabels={csvImportLabels}
          translationLabels={translationLabels}
          actionLabels={actionLabels}
        />
      ) : null}
      {tab === "videos" ? (
        <KompisKnowledgeVideoAdminPanel
          labels={videoLabels}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          locale={locale}
        />
      ) : null}
      {tab === "evolution" ? (
        <KnowledgeEvolutionCenterPanel
          labels={evolutionLabels}
          backHref={backHref}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          audiencesPendingNote={audiencesPendingNote}
          focus="evolution"
        />
      ) : null}
      {tab === "classification" ? (
        <AudienceClassificationQueuePanel
          labels={videoLabels}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
        />
      ) : null}
      {tab === "history" ? (
        <KnowledgeEvolutionCenterPanel
          labels={evolutionLabels}
          backHref={backHref}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          audiencesPendingNote={audiencesPendingNote}
          focus="history"
        />
      ) : null}
      {tab === "jobs" ? <KnowledgeTranslationJobsPanel labels={translationLabels} /> : null}
    </div>
  );
}
