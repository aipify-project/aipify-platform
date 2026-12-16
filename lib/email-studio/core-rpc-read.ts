/**
 * Prefer Core RPCs for authenticated reads when available (Staging after RPC YES).
 * Falls back to service-role persistence module when RPC is absent (e.g. Production until YES).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getEmailStudioWorkingVersion,
  listEmailStudioVersionHistory,
  type EmailStudioPersistenceResult,
  type EmailStudioStoredVersion,
} from "./persistence";
import type { EmailStudioSection } from "./types";
import {
  assertEmailStudioOrganizationId,
  assertEmailStudioProgramScope,
  assertEmailStudioTenantMatch,
} from "./persistence-auth";

type RpcVersionRow = {
  id?: string;
  organization_id?: string;
  program_id?: string | null;
  template_key?: string;
  locale?: string;
  version_status?: "draft" | "active" | "archived";
  subject?: string;
  preheader?: string;
  heading?: string;
  body?: string;
  cta_label?: string;
  signature?: string;
  sender_display_name?: string;
  sections?: unknown;
  based_on_original_key?: string;
  revision?: string;
  activated_at?: string | null;
  updated_at?: string;
  created_at?: string;
};

function mapRpcRow(row: RpcVersionRow): EmailStudioStoredVersion | null {
  if (!row?.id || !row.organization_id || !row.template_key || !row.locale || !row.revision) {
    return null;
  }
  return {
    id: row.id,
    organizationId: row.organization_id,
    programId: row.program_id ?? null,
    templateKey: row.template_key,
    locale: row.locale,
    versionStatus: row.version_status ?? "draft",
    subject: row.subject ?? "",
    preheader: row.preheader ?? "",
    heading: row.heading ?? "",
    body: row.body ?? "",
    ctaLabel: row.cta_label ?? "",
    signature: row.signature ?? "",
    senderDisplayName: row.sender_display_name ?? "",
    sections: Array.isArray(row.sections) ? (row.sections as EmailStudioSection[]) : [],
    basedOnOriginalKey: row.based_on_original_key ?? row.template_key,
    revision: row.revision,
    activatedAt: row.activated_at ?? null,
    updatedAt: row.updated_at ?? new Date().toISOString(),
    createdAt: row.created_at ?? new Date().toISOString(),
  };
}

export async function readEmailStudioWorkingVersion(input: {
  supabase: SupabaseClient;
  organizationId: string;
  templateKey: string;
  locale: string;
  programId?: string | null;
}): Promise<EmailStudioPersistenceResult<EmailStudioStoredVersion | null>> {
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };

  const { data, error } = await input.supabase.rpc("get_email_studio_working_version", {
    p_template_key: input.templateKey,
    p_locale: input.locale,
    p_program_id: input.programId ?? null,
  });
  if (!error && data && typeof data === "object") {
    const payload = data as { ok?: boolean; found?: boolean; version?: RpcVersionRow | null; reason?: string };
    if (payload.ok === false && payload.reason === "organization_context_required") {
      // fall through to service-role path
    } else if (payload.ok) {
      if (!payload.found || !payload.version) return { ok: true, value: null };
      const tenant = assertEmailStudioTenantMatch({
        expectedOrganizationId: org.organizationId,
        actualOrganizationId: payload.version.organization_id,
      });
      if (!tenant.ok) return { ok: false, reason: tenant.reason };
      const program = assertEmailStudioProgramScope({
        expectedProgramId: input.programId,
        actualProgramId: payload.version.program_id,
      });
      if (!program.ok) return { ok: false, reason: program.reason };
      const mapped = mapRpcRow(payload.version);
      return mapped ? { ok: true, value: mapped } : { ok: true, value: null };
    }
  }

  return getEmailStudioWorkingVersion({
    organizationId: org.organizationId,
    templateKey: input.templateKey,
    locale: input.locale,
    programId: input.programId,
  });
}

export async function readEmailStudioVersionHistory(input: {
  supabase: SupabaseClient;
  organizationId: string;
  templateKey: string;
  locale: string;
  programId?: string | null;
}): Promise<EmailStudioPersistenceResult<EmailStudioStoredVersion[]>> {
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };

  const { data, error } = await input.supabase.rpc("list_email_studio_version_history", {
    p_template_key: input.templateKey,
    p_locale: input.locale,
    p_program_id: input.programId ?? null,
    p_limit: 50,
  });
  if (!error && data && typeof data === "object") {
    const payload = data as { ok?: boolean; history?: RpcVersionRow[]; reason?: string };
    if (payload.ok && Array.isArray(payload.history)) {
      const scoped = payload.history.filter((row) => {
        const tenant = assertEmailStudioTenantMatch({
          expectedOrganizationId: org.organizationId,
          actualOrganizationId: row.organization_id,
        });
        const program = assertEmailStudioProgramScope({
          expectedProgramId: input.programId,
          actualProgramId: row.program_id,
        });
        return tenant.ok && program.ok;
      });
      return {
        ok: true,
        value: scoped
          .map(mapRpcRow)
          .filter((row): row is EmailStudioStoredVersion => Boolean(row)),
      };
    }
  }

  return listEmailStudioVersionHistory({
    organizationId: org.organizationId,
    templateKey: input.templateKey,
    locale: input.locale,
    programId: input.programId,
  });
}
