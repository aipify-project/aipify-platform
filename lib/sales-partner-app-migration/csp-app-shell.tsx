/**
 * CSP / Growth seller chrome for canonical APP hosts (`/app/sales-partner/*`).
 *
 * APP layout already provides DashboardShell (sidebar/header/Kompis).
 * Do NOT nest the standalone partners portal chrome here — that creates
 * panel-in-panel and duplicate dictionary/Kompis mounts (owner QA).
 * Primary section navigation belongs in the APP sidebar / module registry.
 * Keep CspPortalSessionProvider for partner session consumers in module content.
 */

import type { ReactNode } from "react";
import { CspPortalSessionProvider } from "@/components/partners-portal/CspPortalSessionProvider";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export async function CspSalesPartnerAppShell(props: {
  source: "csp" | "growth";
  avatarUrl?: string | null;
  children: ReactNode;
}) {
  void props.source;
  void props.avatarUrl;

  return (
    <CspPortalSessionProvider>
      <div
        className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8`}
      >
        <div className="space-y-4">{props.children}</div>
      </div>
    </CspPortalSessionProvider>
  );
}
