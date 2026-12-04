/**
 * Dashboard Activity feed — composed from Agent 4 Core list contracts only.
 * Never invents events. Unknown RPC/table → unavailable, not empty.
 */

export const DASHBOARD_ACTIVITY_SOURCES = [
  "seller_applications",
  "sales_links",
  "materials",
  "membership_invitations",
] as const;

export type DashboardActivitySource = (typeof DASHBOARD_ACTIVITY_SOURCES)[number];

export type DashboardActivityEventKind =
  | "application_received"
  | "application_approved"
  | "application_declined"
  | "invitation_pending"
  | "sales_link_ready"
  | "material_published"
  | "material_draft";

export type DashboardActivityEvent = {
  id: string;
  kind: DashboardActivityEventKind;
  source: DashboardActivitySource;
  occurredAt: string;
  href: string | null;
};

export type DashboardActivityBundle =
  | {
      ok: true;
      events: DashboardActivityEvent[];
      empty_verified: boolean;
      sources: Record<DashboardActivitySource, "ok" | "unavailable" | "empty">;
    }
  | {
      ok: false;
      reason: string;
      empty_verified: false;
    };

function asIso(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const t = Date.parse(value);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
}

function asId(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function mapApplicationRowsToEvents(
  rows: ReadonlyArray<Record<string, unknown>>,
): DashboardActivityEvent[] {
  const out: DashboardActivityEvent[] = [];
  for (const row of rows) {
    const id = asId(row.id);
    const created = asIso(row.created_at) ?? asIso(row.decided_at);
    if (!id || !created) continue;
    const status = typeof row.status === "string" ? row.status : "";
    let kind: DashboardActivityEventKind = "application_received";
    if (status === "approved") kind = "application_approved";
    else if (status === "declined") kind = "application_declined";
    out.push({
      id: `application:${id}`,
      kind,
      source: "seller_applications",
      occurredAt: asIso(row.decided_at) ?? created,
      href: "/app/sales-partner/sellers?tab=applications",
    });
  }
  return out;
}

export function mapSalesLinkRowsToEvents(
  rows: ReadonlyArray<Record<string, unknown>>,
): DashboardActivityEvent[] {
  const out: DashboardActivityEvent[] = [];
  for (const row of rows) {
    const id = asId(row.id) ?? asId(row.token);
    const created = asIso(row.created_at) ?? asIso(row.updated_at);
    if (!id || !created) continue;
    out.push({
      id: `link:${id}`,
      kind: "sales_link_ready",
      source: "sales_links",
      occurredAt: created,
      href: "/app/sales-partner/marketing?tab=links",
    });
  }
  return out;
}

export function mapMaterialRowsToEvents(
  rows: ReadonlyArray<Record<string, unknown>>,
): DashboardActivityEvent[] {
  const out: DashboardActivityEvent[] = [];
  for (const row of rows) {
    const id = asId(row.id);
    const created = asIso(row.published_at) ?? asIso(row.created_at) ?? asIso(row.updated_at);
    if (!id || !created) continue;
    const status = typeof row.status === "string" ? row.status : "";
    const published = status === "published" || row.published_at != null;
    out.push({
      id: `material:${id}`,
      kind: published ? "material_published" : "material_draft",
      source: "materials",
      occurredAt: created,
      href: "/app/sales-partner/marketing?tab=materials",
    });
  }
  return out;
}

export function mapInvitationMembershipsToEvents(
  rows: ReadonlyArray<Record<string, unknown>>,
): DashboardActivityEvent[] {
  const out: DashboardActivityEvent[] = [];
  for (const row of rows) {
    const id = asId(row.id) ?? asId(row.membership_id) ?? asId(row.user_id);
    const created = asIso(row.invited_at) ?? asIso(row.created_at) ?? asIso(row.updated_at);
    if (!id || !created) continue;
    const status = typeof row.status === "string" ? row.status : "";
    if (status !== "invited") continue;
    out.push({
      id: `invite:${id}`,
      kind: "invitation_pending",
      source: "membership_invitations",
      occurredAt: created,
      href: "/app/sales-partner/sellers?tab=invitations",
    });
  }
  return out;
}

export function mergeDashboardActivityEvents(
  groups: DashboardActivityEvent[][],
  limit = 40,
): DashboardActivityEvent[] {
  return groups
    .flat()
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
    .slice(0, Math.max(1, limit));
}
