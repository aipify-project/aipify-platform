"use client";

import { PlatformKompisAssistantShell } from "./PlatformKompisAssistantShell";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";

export function PlatformKompisAssistantMount({
  labels,
  workspace,
  locale,
}: {
  labels: PlatformKompisAssistantLabels;
  workspace: PlatformKompisWorkspace;
  locale: string;
}) {
  return (
    <PlatformKompisAssistantShell
      labels={labels}
      workspace={workspace}
      locale={locale}
    />
  );
}
