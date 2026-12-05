"use client";

import { PlatformKompisAssistantShell } from "./PlatformKompisAssistantShell";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import type { PlatformKompisWorkspace } from "@/lib/platform-kompis/scope";

export function PlatformKompisAssistantMount({
  labels,
  workspace,
  locale,
  compact = false,
  experience = "default",
}: {
  labels: PlatformKompisAssistantLabels;
  workspace: PlatformKompisWorkspace;
  locale: string;
  /** Icon-forward launcher for dense partner topbars. */
  compact?: boolean;
  /**
   * Platform Admin premium chat only. APP / partners must keep `default`
   * so customer Kompis UI is unchanged.
   */
  experience?: "default" | "platform_premium";
}) {
  return (
    <PlatformKompisAssistantShell
      labels={labels}
      workspace={workspace}
      locale={locale}
      compact={compact}
      experience={experience}
    />
  );
}
