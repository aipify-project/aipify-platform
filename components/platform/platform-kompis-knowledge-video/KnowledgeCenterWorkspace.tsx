"use client";

import { useState } from "react";
import { AIPIFY_ICONS } from "@/lib/design/icons";
import { KnowledgeEvolutionCenterPanel } from "@/components/platform/platform-knowledge-evolution";
import type { KnowledgeEvolutionCenterLabels } from "@/lib/platform-knowledge-evolution";
import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import type { KompisKnowledgeVideoAdminLabels } from "@/lib/platform-kompis-knowledge-video";
import { AudienceClassificationQueuePanel } from "./AudienceClassificationQueuePanel";
import { KompisKnowledgeVideoAdminPanel } from "./KompisKnowledgeVideoAdminPanel";

type TabId = "evolution" | "classification" | "videos";

type KnowledgeCenterWorkspaceProps = {
  evolutionLabels: KnowledgeEvolutionCenterLabels;
  videoLabels: KompisKnowledgeVideoAdminLabels;
  audienceLabels: Record<PlatformKompisAudience, string>;
  audiencesGroupLabel: string;
  audiencesPendingNote?: string;
  backHref: string;
  locale: string;
};

export function KnowledgeCenterWorkspace({
  evolutionLabels,
  videoLabels,
  audienceLabels,
  audiencesGroupLabel,
  audiencesPendingNote,
  backHref,
  locale,
}: KnowledgeCenterWorkspaceProps) {
  const [tab, setTab] = useState<TabId>("evolution");
  const KnowledgeIcon = AIPIFY_ICONS["nav.knowledge"].component;
  const SupportIcon = AIPIFY_ICONS["comm.support"].component;
  const MediaIcon = AIPIFY_ICONS["comm.media"].component;

  const tabs: { id: TabId; label: string; icon: typeof KnowledgeIcon }[] = [
    { id: "evolution", label: videoLabels.tabEvolution, icon: KnowledgeIcon },
    { id: "classification", label: videoLabels.tabClassification, icon: SupportIcon },
    { id: "videos", label: videoLabels.tabVideos, icon: MediaIcon },
  ];

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2" aria-label={videoLabels.title}>
        {tabs.map((entry) => {
          const active = tab === entry.id;
          const Icon = entry.icon;
          return (
            <button
              key={entry.id}
              type="button"
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                active
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500"
                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
              }`}
              aria-pressed={active}
              onClick={() => setTab(entry.id)}
            >
              <Icon className="size-4" aria-hidden />
              {entry.label}
            </button>
          );
        })}
      </nav>

      {tab === "evolution" ? (
        <KnowledgeEvolutionCenterPanel
          labels={evolutionLabels}
          backHref={backHref}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
          audiencesPendingNote={audiencesPendingNote}
        />
      ) : null}
      {tab === "classification" ? (
        <AudienceClassificationQueuePanel
          labels={videoLabels}
          audienceLabels={audienceLabels}
          audiencesGroupLabel={audiencesGroupLabel}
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
    </div>
  );
}
