"use client";

import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AipifyEmptyState } from "@/components/branding";
import type { CustomerTeamInvitation, CustomerTeamMember } from "@/lib/app/customer-app";
import { filterProductionPresentableIdentities } from "@/lib/app-production-experience";
import {
  prepareTeamInviteTransport,
  TEAM_INVITE_ROLES,
} from "@/lib/app-portal/team/invite-transport";
import { formatDate } from "@/lib/i18n/format-date";
import { createClient } from "@/lib/supabase/client";

type ProfileBadge = {
  badge_key?: string;
  name?: string;
  description?: string;
};

type TeamCenterPanelProps = {
  locale: string;
  embedded?: boolean;
  labels: {
    title: string;
    subtitle: string;
    loading: string;
    empty: string;
    pulseLabel: string;
    members: string;
    invitations: string;
    noInvitations: string;
    achievementBadges: string;
    noAchievementBadges: string;
    viewCertifications: string;
    columns: {
      name: string;
      email: string;
      role: string;
      status: string;
      actions: string;
    };
    roleLabels: Record<string, string>;
    statusLabels?: Record<string, string>;
    inviteSoon: string;
    loadError: string;
    retry: string;
    unavailable: string;
    suspend: string;
    suspendConfirm: string;
    saveRole: string;
    actionError: string;
    actionSaved: string;
    invitePrepareTitle: string;
    inviteEmail: string;
    inviteName: string;
    invitePrepare: string;
    invitePrepared: string;
    inviteEmailNotSent: string;
    inviteSetupLink: string;
    inviteSeatBlocked: string;
    inviteAlreadyPending: string;
    cancelInvite: string;
    cancelInviteConfirm: string;
    restore: string;
    restoreConfirm: string;
    restoreBlocked: string;
    /** Shown when Core refuses to suspend the last active owner. */
    lastOwnerProtected: string;
    inviteExpires: string;
  };
};

type EmployeeInviteRow = {
  id: string;
  email: string;
  full_name?: string;
  org_role?: string;
  status: string;
  expires_at?: string;
  created_at?: string;
};

function localizeStatus(
  status: string,
  labels: TeamCenterPanelProps["labels"]["statusLabels"],
): string {
  const normalized = status.trim().toLowerCase();
  return labels?.[normalized] ?? labels?.[status] ?? status;
}

export function TeamCenterPanel({ locale, labels, embedded = false }: TeamCenterPanelProps) {
  const [members, setMembers] = useState<CustomerTeamMember[]>([]);
  const [invitations, setInvitations] = useState<CustomerTeamInvitation[]>([]);
  const [employeeInvites, setEmployeeInvites] = useState<EmployeeInviteRow[]>([]);
  const [profileBadges, setProfileBadges] = useState<ProfileBadge[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [roleDrafts, setRoleDrafts] = useState<Record<string, string>>({});
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionFailed, setActionFailed] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteName, setInviteName] = useState("");
  const [inviteRole, setInviteRole] = useState<string>("viewer");
  const [setupLink, setSetupLink] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    setUnavailable(false);
    const supabase = createClient();
    try {
      const [teamRes, badgesRes, empInvitesRes] = await Promise.all([
        supabase.rpc("get_customer_team_center"),
        fetch("/api/certifications/badges"),
        fetch("/api/app/employees/section?section=invitations"),
      ]);

      const { data, error } = teamRes;
      if (error) {
        setMembers([]);
        setInvitations([]);
        const missingRpc = /does not exist|could not find the function/i.test(error.message ?? "");
        setUnavailable(missingRpc);
        setLoadError(!missingRpc);
      } else if (!data?.has_customer) {
        setMembers([]);
        setInvitations([]);
        setUnavailable(true);
      } else {
        const rawMembers = (data.members as CustomerTeamMember[]) ?? [];
        const rawInvites = (data.invitations as CustomerTeamInvitation[]) ?? [];
        const nextMembers = filterProductionPresentableIdentities(rawMembers);
        setMembers(nextMembers);
        setInvitations(filterProductionPresentableIdentities(rawInvites));
        const drafts: Record<string, string> = {};
        for (const m of nextMembers) {
          drafts[m.id] = m.role;
        }
        setRoleDrafts(drafts);
      }

      if (empInvitesRes.ok) {
        const body = (await empInvitesRes.json()) as { invitations?: EmployeeInviteRow[] };
        setEmployeeInvites(Array.isArray(body.invitations) ? body.invitations : []);
      } else {
        setEmployeeInvites([]);
      }

      if (badgesRes.ok) {
        const badges = (await badgesRes.json()) as ProfileBadge[];
        setProfileBadges(Array.isArray(badges) ? badges : []);
      }
    } catch {
      setMembers([]);
      setInvitations([]);
      setEmployeeInvites([]);
      setLoadError(true);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function runAction(body: Record<string, string>) {
    setActionBusy(body.userId);
    setActionFailed(false);
    setActionMessage(null);
    try {
      const res = await fetch("/api/app/team/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setActionFailed(true);
        const payload = (await res.json().catch(() => null)) as
          | { code?: string; error?: string }
          | null;
        if (body.action === "suspend" && (payload?.code === "last_owner_protected" || res.status === 409)) {
          setActionMessage(labels.lastOwnerProtected);
        } else if (body.action === "restore" && res.status === 503) {
          setActionMessage(labels.restoreBlocked);
        } else {
          setActionMessage(labels.actionError);
        }
      } else {
        setActionMessage(labels.actionSaved);
        await refresh();
      }
    } catch {
      setActionFailed(true);
      setActionMessage(
        body.action === "restore" ? labels.restoreBlocked : labels.actionError,
      );
    }
    setActionBusy(null);
  }

  async function prepareInvite() {
    setActionFailed(false);
    setActionMessage(null);
    setSetupLink(null);
    const prepared = prepareTeamInviteTransport({ email: inviteEmail, role: inviteRole });
    if (!prepared.ok) {
      setActionFailed(true);
      setActionMessage(labels.actionError);
      return;
    }
    const alreadyPending = employeeInvites.some(
      (inv) => inv.email.trim().toLowerCase() === prepared.email && inv.status === "pending",
    );
    if (alreadyPending) {
      setActionFailed(true);
      setActionMessage(labels.inviteAlreadyPending);
      return;
    }
    setActionBusy("invite");
    try {
      const res = await fetch("/api/app/employees/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action_type: "invite_employee",
          payload: {
            full_name: inviteName.trim() || inviteEmail.trim(),
            email: prepared.email,
            org_role: prepared.role === "viewer" ? "employee" : prepared.role,
          },
        }),
      });
      const body = (await res.json()) as {
        ok?: boolean;
        setup_link?: string;
        error?: string;
        message?: string;
      };
      if (!res.ok || body.ok === false) {
        setActionFailed(true);
        const errText = body.error ?? body.message ?? "";
        setActionMessage(
          /seat/i.test(errText) ? labels.inviteSeatBlocked : labels.actionError,
        );
      } else {
        setActionMessage(`${labels.invitePrepared} ${labels.inviteEmailNotSent}`);
        if (typeof body.setup_link === "string" && body.setup_link) {
          setSetupLink(body.setup_link);
        }
        setInviteEmail("");
        setInviteName("");
        await refresh();
      }
    } catch {
      setActionFailed(true);
      setActionMessage(labels.actionError);
    }
    setActionBusy(null);
  }

  async function cancelInvite(invitationId: string) {
    if (!window.confirm(labels.cancelInviteConfirm)) return;
    setActionBusy(invitationId);
    setActionFailed(false);
    setActionMessage(null);
    try {
      const res = await fetch("/api/app/employees/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action_type: "cancel_invitation",
          payload: { invitation_id: invitationId },
        }),
      });
      if (!res.ok) {
        setActionFailed(true);
        setActionMessage(labels.actionError);
      } else {
        setActionMessage(labels.actionSaved);
        await refresh();
      }
    } catch {
      setActionFailed(true);
      setActionMessage(labels.actionError);
    }
    setActionBusy(null);
  }

  if (loading) return <AipifyLoadingState message={labels.loading} centered />;

  if (loadError || unavailable) {
    return (
      <div className={embedded ? "w-full space-y-4" : "mx-auto max-w-5xl space-y-4 p-6"}>
        <div className="rounded-2xl border border-[var(--app-border,#e5e7eb)] bg-[var(--app-card,#fff)] p-6 text-sm text-[var(--app-text-muted,#4b5563)]">
          <p>{loadError ? labels.loadError : labels.unavailable}</p>
          {loadError ? (
            <button
              type="button"
              onClick={() => void refresh()}
              className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {labels.retry}
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "w-full space-y-6" : "mx-auto max-w-5xl space-y-6 p-6"}>
      {!embedded ? (
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--app-text,#111827)]">{labels.title}</h1>
          <p className="mt-2 text-[var(--app-text-muted,#4b5563)]">{labels.subtitle}</p>
        </div>
      ) : null}

      <p className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-[var(--app-text,#202336)]">
        {labels.inviteSoon}
      </p>

      <section className="rounded-2xl border border-[var(--app-border,#e5e7eb)] bg-[var(--app-card,#fff)] p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-[var(--app-text,#111827)] sm:text-lg">
          {labels.invitePrepareTitle}
        </h2>
        <p className="mt-2 text-sm text-[var(--app-text-muted,#4b5563)]">{labels.inviteEmailNotSent}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-sm text-[var(--app-text,#111827)]">
            {labels.inviteName}
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--app-border,#e5e7eb)] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm text-[var(--app-text,#111827)]">
            {labels.inviteEmail}
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--app-border,#e5e7eb)] px-3 py-2 text-sm"
            />
          </label>
          <label className="text-sm text-[var(--app-text,#111827)]">
            {labels.columns.role}
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--app-border,#e5e7eb)] px-3 py-2 text-sm"
            >
              {TEAM_INVITE_ROLES.map((role) => (
                <option key={role} value={role}>
                  {labels.roleLabels[role] ?? role}
                </option>
              ))}
            </select>
          </label>
        </div>
        <button
          type="button"
          disabled={actionBusy === "invite" || !inviteEmail.trim()}
          onClick={() => void prepareInvite()}
          className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {labels.invitePrepare}
        </button>
        {setupLink ? (
          <p className="mt-3 break-all text-sm text-[var(--app-text,#111827)]">
            {labels.inviteSetupLink}: {setupLink}
          </p>
        ) : null}
      </section>

      {actionMessage ? (
        <p
          className={`text-sm ${actionFailed ? "text-rose-700" : "text-emerald-800"}`}
          role="status"
        >
          {actionMessage}
        </p>
      ) : null}

      <section className="rounded-2xl border border-amber-100 bg-amber-50/40 p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--app-text,#111827)] sm:text-lg">{labels.achievementBadges}</h2>
          <Link href="/app/certification-achievement-engine" className="text-sm font-medium text-amber-900 underline">
            {labels.viewCertifications}
          </Link>
        </div>
        {profileBadges.length === 0 ? (
          <p className="mt-3 text-sm text-[var(--app-text-muted,#4b5563)]">{labels.noAchievementBadges}</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {profileBadges.map((badge) => (
              <span
                key={badge.badge_key ?? badge.name}
                className="rounded-full border border-amber-200 bg-[var(--app-card,#fff)] px-3 py-1 text-xs font-medium text-amber-900"
                title={badge.description}
              >
                {badge.name ?? badge.badge_key}
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--app-border,#e5e7eb)] bg-[var(--app-card,#fff)] p-5 shadow-sm sm:p-6">
        <h2 className="text-base font-semibold text-[var(--app-text,#111827)] sm:text-lg">{labels.members}</h2>
        {members.length === 0 ? (
          <AipifyEmptyState message={labels.empty} pulseLabel={labels.pulseLabel} />
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-[var(--app-text-muted,#6b7280)]">
                <tr>
                  <th className="pb-2 text-[0.8125rem] font-semibold uppercase tracking-wide">{labels.columns.name}</th>
                  <th className="pb-2 text-[0.8125rem] font-semibold uppercase tracking-wide">{labels.columns.email}</th>
                  <th className="pb-2 text-[0.8125rem] font-semibold uppercase tracking-wide">{labels.columns.role}</th>
                  <th className="pb-2 text-[0.8125rem] font-semibold uppercase tracking-wide">{labels.columns.status}</th>
                  <th className="pb-2 text-[0.8125rem] font-semibold uppercase tracking-wide">{labels.columns.actions}</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => (
                  <tr key={member.id} className="border-t border-[var(--app-border,#f3f4f6)]">
                    <td className="py-2.5 font-medium text-[var(--app-text,#111827)]">{member.name}</td>
                    <td className="py-2.5 text-[var(--app-text-muted,#4b5563)]">{member.email}</td>
                    <td className="py-2">
                      <select
                        className="rounded-lg border border-[var(--app-border,#e5e7eb)] bg-white px-2 py-1 text-sm"
                        value={roleDrafts[member.id] ?? member.role}
                        disabled={actionBusy === member.id}
                        onChange={(e) =>
                          setRoleDrafts((prev) => ({ ...prev, [member.id]: e.target.value }))
                        }
                        aria-label={labels.columns.role}
                      >
                        {TEAM_INVITE_ROLES.map((role) => (
                          <option key={role} value={role}>
                            {labels.roleLabels[role] ?? role}
                          </option>
                        ))}
                        {!TEAM_INVITE_ROLES.includes(
                          (roleDrafts[member.id] ?? member.role) as (typeof TEAM_INVITE_ROLES)[number],
                        ) ? (
                          <option value={member.role}>
                            {labels.roleLabels[member.role] ?? member.role}
                          </option>
                        ) : null}
                      </select>
                    </td>
                    <td className="py-2">
                      {localizeStatus(member.status, labels.statusLabels)}
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={
                            actionBusy === member.id ||
                            (roleDrafts[member.id] ?? member.role) === member.role
                          }
                          onClick={() =>
                            void runAction({
                              action: "update_role",
                              userId: member.id,
                              role: roleDrafts[member.id] ?? member.role,
                            })
                          }
                          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                          {labels.saveRole}
                        </button>
                        {member.status.trim().toLowerCase() === "suspended" ? (
                          <button
                            type="button"
                            disabled={actionBusy === member.id}
                            onClick={() => {
                              if (!window.confirm(labels.restoreConfirm)) return;
                              void runAction({ action: "restore", userId: member.id });
                            }}
                            className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                          >
                            {labels.restore}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={actionBusy === member.id}
                            onClick={() => {
                              if (!window.confirm(labels.suspendConfirm)) return;
                              void runAction({ action: "suspend", userId: member.id });
                            }}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-100 disabled:opacity-50"
                          >
                            {labels.suspend}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {employeeInvites.length > 0 || invitations.length > 0 ? (
        <section className="rounded-2xl border border-[var(--app-border,#e5e7eb)] bg-[var(--app-card,#fff)] p-5 shadow-sm sm:p-6">
          <h2 className="text-base font-semibold text-[var(--app-text,#111827)] sm:text-lg">{labels.invitations}</h2>
          <ul className="mt-3 space-y-3">
            {employeeInvites.map((invite) => (
              <li
                key={`emp-${invite.id}`}
                className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--app-text,#374151)]"
              >
                <span>
                  {invite.email} — {labels.roleLabels[invite.org_role ?? ""] ?? invite.org_role} (
                  {localizeStatus(invite.status, labels.statusLabels)})
                  {invite.expires_at ? (
                    <span className="ml-2 text-[var(--app-text-muted,#9ca3af)]">
                      {labels.inviteExpires}: {formatDate(invite.expires_at, locale)}
                    </span>
                  ) : null}
                </span>
                {invite.status === "pending" ? (
                  <button
                    type="button"
                    disabled={actionBusy === invite.id}
                    onClick={() => void cancelInvite(invite.id)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-900 hover:bg-rose-100 disabled:opacity-50"
                  >
                    {labels.cancelInvite}
                  </button>
                ) : null}
              </li>
            ))}
            {invitations
              .filter(
                (invite) =>
                  !employeeInvites.some(
                    (e) => e.email.trim().toLowerCase() === invite.email.trim().toLowerCase(),
                  ),
              )
              .map((invite) => (
                <li key={`team-${invite.id}`} className="text-sm text-[var(--app-text,#374151)]">
                  {invite.email} — {labels.roleLabels[invite.role] ?? invite.role} (
                  {localizeStatus(invite.status, labels.statusLabels)})
                  <span className="ml-2 text-[var(--app-text-muted,#9ca3af)]">
                    {formatDate(invite.created_at, locale)}
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ) : (
        <p className="text-sm text-[var(--app-text-muted,#4b5563)]">{labels.noInvitations}</p>
      )}
    </div>
  );
}
