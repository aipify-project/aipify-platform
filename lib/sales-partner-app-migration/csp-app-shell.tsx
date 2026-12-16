/**
 * CSP / Growth seller chrome for canonical APP hosts (`/app/sales-partner/*`).
 *
 * APP layout already provides DashboardShell (sidebar/header/Kompis) and a single
 * `CspPortalSessionProvider` in `app/app/sales-partner/layout.tsx`.
 * Do NOT nest another session provider here — that re-fetches portal Core on
 * every navigation and caused multi-minute Selgerpanel waits (owner QA).
 * Do NOT nest PartnersPortalShell — panel-in-panel + duplicate Kompis.
 */

import type { ReactNode } from "react";
import { AppLayoutClasses } from "@/lib/design/app-layout";

export async function CspSalesPartnerAppShell(props: {
  source: "csp" | "growth";
  avatarUrl?: string | null;
  children: ReactNode;
}) {
  void props.source;
  void props.avatarUrl;

  return (
    <div
      className={`${AppLayoutClasses.pageWidth} ${AppLayoutClasses.sectionGap} px-4 sm:px-6 lg:px-8`}
    >
      <div className="space-y-4">{props.children}</div>
    </div>
  );
}
