import type { ReactNode } from "react";

/**
 * Commercial Sales Partner page shell.
 * Primary section navigation lives in the APP sidebar (Agent 2) — do not duplicate
 * horizontal primary tabs here. Page-level horizontal submenus remain in each hub.
 */
export async function SalesPartnerCommercialShell({ children }: { children: ReactNode }) {
  return <div className="space-y-4">{children}</div>;
}
