/**
 * Email Studio persistence over email_studio_template_versions.
 * Service-role writes only after APP auth + org permission checks in the route.
 * Transport / test send remain fail-closed.
 */

import { randomUUID } from "node:crypto";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import { getSalesPartnerEmailTemplate } from "@/lib/sales-partner-commercial-product/email-templates";
import {
  EMAIL_STUDIO_PERSISTENCE_ACTIVATED,
  EMAIL_STUDIO_PUBLISH_ACTIVATED,
  type EmailStudioDraft,
  type EmailStudioSection,
} from "./types";
import { assertAipifyFooterLocked } from "./sections";
import { sanitizeEmailStudioDesign, sanitizeEmailStudioDraftIdentity } from "./design";
import {
  assertEmailStudioOrganizationId,
  assertEmailStudioProgramScope,
  assertEmailStudioTenantMatch,
} from "./persistence-auth";

export type EmailStudioVersionStatus = "draft" | "active" | "archived";

export type EmailStudioStoredVersion = {
  id: string;
  organizationId: string;
  programId: string | null;
  templateKey: string;
  locale: string;
  versionStatus: EmailStudioVersionStatus;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  ctaLabel: string;
  signature: string;
  senderDisplayName: string;
  sections: EmailStudioSection[];
  basedOnOriginalKey: string;
  revision: string;
  activatedAt: string | null;
  updatedAt: string;
  createdAt: string;
};

type DbRow = {
  id: string;
  organization_id: string;
  program_id: string | null;
  template_key: string;
  locale: string;
  version_status: EmailStudioVersionStatus;
  subject: string;
  preheader: string;
  heading: string;
  body: string;
  cta_label: string;
  signature: string;
  sender_display_name: string;
  sections: unknown;
  based_on_original_key: string;
  revision: string;
  activated_at: string | null;
  updated_at: string;
  created_at: string;
};

export type EmailStudioPersistenceResult<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      reason:
        | "persistence_closed"
        | "publish_closed"
        | "unknown_template"
        | "footer_unlocked"
        | "conflict"
        | "not_found"
        | "core_unavailable"
        | "invalid_input"
        | "organization_required"
        | "organization_invalid"
        | "tenant_scope_denied"
        | "program_scope_denied"
        | "role_required";
      message?: string;
    };

function mapRow(row: DbRow): EmailStudioStoredVersion {
  const sections = Array.isArray(row.sections) ? (row.sections as EmailStudioSection[]) : [];
  return {
    id: row.id,
    organizationId: row.organization_id,
    programId: row.program_id,
    templateKey: row.template_key,
    locale: row.locale,
    versionStatus: row.version_status,
    subject: row.subject,
    preheader: row.preheader ?? "",
    heading: row.heading ?? "",
    body: row.body,
    ctaLabel: row.cta_label ?? "",
    signature: row.signature ?? "",
    senderDisplayName: row.sender_display_name ?? "",
    sections,
    basedOnOriginalKey: row.based_on_original_key,
    revision: row.revision,
    activatedAt: row.activated_at,
    updatedAt: row.updated_at,
    createdAt: row.created_at,
  };
}

export function storedVersionToDraft(row: EmailStudioStoredVersion): EmailStudioDraft {
  const designFromLogo = row.sections.find((s) => s.type === "logo")?.content ?? {};
  const design = sanitizeEmailStudioDesign(
    {
      headerBackground: designFromLogo.headerBackground,
      canvasBackground: designFromLogo.canvasBackground,
      bodyBackground: designFromLogo.bodyBackground,
      headingColor: designFromLogo.headingColor,
      bodyColor: designFromLogo.bodyColor,
      buttonBackground: designFromLogo.buttonBackground,
      buttonTextColor: designFromLogo.buttonTextColor,
      fontFamily: designFromLogo.fontFamily as "system" | "serif" | "rounded" | undefined,
      logoPlacement: designFromLogo.logoPlacement as "left" | "center" | undefined,
      logoMaxWidthPx: designFromLogo.logoMaxWidthPx
        ? Number(designFromLogo.logoMaxWidthPx)
        : undefined,
    },
    designFromLogo.headerBackground || undefined,
  );
  return sanitizeEmailStudioDraftIdentity({
    templateKey: row.templateKey,
    locale: row.locale,
    versionStatus: row.versionStatus === "active" ? "active" : "draft",
    subject: row.subject,
    preheader: row.preheader,
    heading: row.heading,
    body: row.body,
    ctaLabel: row.ctaLabel,
    signature: row.signature,
    senderDisplayName: row.senderDisplayName,
    sections: row.sections,
    design,
    revision: row.revision,
  });
}

function isMissingRelation(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("email_studio_template_versions") &&
    (lower.includes("does not exist") || lower.includes("could not find") || lower.includes("schema cache"))
  );
}

function validateDraftInput(draft: EmailStudioDraft): EmailStudioPersistenceResult<true> {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED) {
    return { ok: false, reason: "persistence_closed" };
  }
  if (!getSalesPartnerEmailTemplate(draft.templateKey)) {
    return { ok: false, reason: "unknown_template" };
  }
  if (!draft.locale.trim() || !draft.subject.trim() || !draft.body.trim()) {
    return { ok: false, reason: "invalid_input" };
  }
  if (!assertAipifyFooterLocked(draft.sections)) {
    return { ok: false, reason: "footer_unlocked" };
  }
  return { ok: true, value: true };
}

export async function getEmailStudioWorkingVersion(input: {
  organizationId: string;
  programId?: string | null;
  templateKey: string;
  locale: string;
}): Promise<EmailStudioPersistenceResult<EmailStudioStoredVersion | null>> {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED) {
    return { ok: false, reason: "persistence_closed" };
  }
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("email_studio_template_versions")
      .select("*")
      .eq("organization_id", org.organizationId)
      .eq("template_key", input.templateKey)
      .eq("locale", input.locale)
      .in("version_status", ["draft", "active"]);
    if (error) {
      if (isMissingRelation(error.message)) return { ok: false, reason: "core_unavailable", message: error.message };
      return { ok: false, reason: "core_unavailable", message: error.message };
    }
    const rows = (data ?? []) as DbRow[];
    const filtered = rows.filter((r) => {
      const programOk = assertEmailStudioProgramScope({
        expectedProgramId: input.programId,
        actualProgramId: r.program_id,
      }).ok;
      const tenantOk = assertEmailStudioTenantMatch({
        expectedOrganizationId: org.organizationId,
        actualOrganizationId: r.organization_id,
      }).ok;
      return programOk && tenantOk;
    });
    const draft = filtered.find((r) => r.version_status === "draft");
    const active = filtered.find((r) => r.version_status === "active");
    const chosen = draft ?? active ?? null;
    return { ok: true, value: chosen ? mapRow(chosen) : null };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingRelation(message) || message.includes("Missing Supabase service role")) {
      return { ok: false, reason: "core_unavailable", message };
    }
    throw error;
  }
}

export async function listEmailStudioVersionHistory(input: {
  organizationId: string;
  programId?: string | null;
  templateKey: string;
  locale: string;
  limit?: number;
}): Promise<EmailStudioPersistenceResult<EmailStudioStoredVersion[]>> {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED) {
    return { ok: false, reason: "persistence_closed" };
  }
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };
  try {
    const admin = createServiceRoleClient();
    const { data, error } = await admin
      .from("email_studio_template_versions")
      .select("*")
      .eq("organization_id", org.organizationId)
      .eq("template_key", input.templateKey)
      .eq("locale", input.locale)
      .order("updated_at", { ascending: false })
      .limit(input.limit ?? 50);
    if (error) {
      if (isMissingRelation(error.message)) return { ok: false, reason: "core_unavailable", message: error.message };
      return { ok: false, reason: "core_unavailable", message: error.message };
    }
    const rows = ((data ?? []) as DbRow[]).filter(
      (r) =>
        assertEmailStudioTenantMatch({
          expectedOrganizationId: org.organizationId,
          actualOrganizationId: r.organization_id,
        }).ok &&
        assertEmailStudioProgramScope({
          expectedProgramId: input.programId,
          actualProgramId: r.program_id,
        }).ok,
    );
    return { ok: true, value: rows.map(mapRow) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingRelation(message) || message.includes("Missing Supabase service role")) {
      return { ok: false, reason: "core_unavailable", message };
    }
    throw error;
  }
}

export async function saveEmailStudioDraft(input: {
  organizationId: string;
  programId?: string | null;
  userId: string | null;
  draft: EmailStudioDraft;
  expectedRevision?: string | null;
}): Promise<EmailStudioPersistenceResult<EmailStudioStoredVersion>> {
  const validated = validateDraftInput(input.draft);
  if (!validated.ok) return validated;
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };
  if (input.programId != null && input.programId !== "") {
    const program = assertEmailStudioProgramScope({
      expectedProgramId: input.programId,
      actualProgramId: input.programId,
    });
    if (!program.ok) return { ok: false, reason: program.reason };
  }

  try {
    const admin = createServiceRoleClient();
    const programId = input.programId ?? null;

    const { data: existingRows, error: existingError } = await admin
      .from("email_studio_template_versions")
      .select("*")
      .eq("organization_id", org.organizationId)
      .eq("template_key", input.draft.templateKey)
      .eq("locale", input.draft.locale)
      .eq("version_status", "draft");
    if (existingError) {
      if (isMissingRelation(existingError.message)) {
        return { ok: false, reason: "core_unavailable", message: existingError.message };
      }
      return { ok: false, reason: "core_unavailable", message: existingError.message };
    }

    const existing = ((existingRows ?? []) as DbRow[]).find((r) =>
      programId == null ? r.program_id == null : r.program_id === programId,
    );

    if (existing && input.expectedRevision && existing.revision !== input.expectedRevision) {
      return { ok: false, reason: "conflict" };
    }
    if (
      existing &&
      input.draft.revision &&
      input.expectedRevision == null &&
      existing.revision !== input.draft.revision
    ) {
      return { ok: false, reason: "conflict" };
    }

    const revision = randomUUID();
    const identitySafe = sanitizeEmailStudioDraftIdentity(input.draft);
    const design = sanitizeEmailStudioDesign(identitySafe.design);
    const sections = identitySafe.sections.map((s) =>
      s.type === "logo"
        ? {
            ...s,
            content: {
              ...s.content,
              headerBackground: design.headerBackground,
              canvasBackground: design.canvasBackground,
              bodyBackground: design.bodyBackground,
              headingColor: design.headingColor,
              bodyColor: design.bodyColor,
              buttonBackground: design.buttonBackground,
              buttonTextColor: design.buttonTextColor,
              fontFamily: design.fontFamily,
              logoPlacement: design.logoPlacement,
              logoMaxWidthPx: String(design.logoMaxWidthPx),
            },
          }
        : s,
    );
    const payload = {
      organization_id: org.organizationId,
      program_id: programId,
      template_key: identitySafe.templateKey,
      locale: identitySafe.locale,
      version_status: "draft" as const,
      subject: identitySafe.subject,
      preheader: identitySafe.preheader ?? "",
      heading: identitySafe.heading ?? "",
      body: identitySafe.body,
      cta_label: identitySafe.ctaLabel ?? "",
      signature: identitySafe.signature ?? "",
      sender_display_name: identitySafe.senderDisplayName ?? "",
      sections,
      based_on_original_key: identitySafe.templateKey,
      revision,
      updated_by: input.userId,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { data, error } = await admin
        .from("email_studio_template_versions")
        .update(payload)
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) return { ok: false, reason: "core_unavailable", message: error.message };
      return { ok: true, value: mapRow(data as DbRow) };
    }

    const { data, error } = await admin
      .from("email_studio_template_versions")
      .insert({
        ...payload,
        created_by: input.userId,
        created_at: new Date().toISOString(),
      })
      .select("*")
      .single();
    if (error) return { ok: false, reason: "core_unavailable", message: error.message };
    return { ok: true, value: mapRow(data as DbRow) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingRelation(message) || message.includes("Missing Supabase service role")) {
      return { ok: false, reason: "core_unavailable", message };
    }
    throw error;
  }
}

export async function activateEmailStudioDraft(input: {
  organizationId: string;
  programId?: string | null;
  userId: string | null;
  templateKey: string;
  locale: string;
  expectedRevision: string;
}): Promise<EmailStudioPersistenceResult<EmailStudioStoredVersion>> {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED) return { ok: false, reason: "persistence_closed" };
  if (!EMAIL_STUDIO_PUBLISH_ACTIVATED) return { ok: false, reason: "publish_closed" };
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };

  try {
    const admin = createServiceRoleClient();
    const programId = input.programId ?? null;

    const { data: draftRows, error: draftError } = await admin
      .from("email_studio_template_versions")
      .select("*")
      .eq("organization_id", org.organizationId)
      .eq("template_key", input.templateKey)
      .eq("locale", input.locale)
      .eq("version_status", "draft");
    if (draftError) {
      if (isMissingRelation(draftError.message)) {
        return { ok: false, reason: "core_unavailable", message: draftError.message };
      }
      return { ok: false, reason: "core_unavailable", message: draftError.message };
    }
    const draft = ((draftRows ?? []) as DbRow[]).find((r) =>
      programId == null ? r.program_id == null : r.program_id === programId,
    );
    if (!draft) return { ok: false, reason: "not_found" };
    if (draft.revision !== input.expectedRevision) return { ok: false, reason: "conflict" };
    if (!assertAipifyFooterLocked(Array.isArray(draft.sections) ? (draft.sections as EmailStudioSection[]) : [])) {
      return { ok: false, reason: "footer_unlocked" };
    }

    const { data: activeRows, error: activeError } = await admin
      .from("email_studio_template_versions")
      .select("id, program_id")
      .eq("organization_id", org.organizationId)
      .eq("template_key", input.templateKey)
      .eq("locale", input.locale)
      .eq("version_status", "active");
    if (activeError) return { ok: false, reason: "core_unavailable", message: activeError.message };

    const actives = ((activeRows ?? []) as Array<{ id: string; program_id: string | null }>).filter((r) =>
      assertEmailStudioProgramScope({
        expectedProgramId: programId,
        actualProgramId: r.program_id,
      }).ok,
    );
    if (actives.length) {
      const { error: archiveError } = await admin
        .from("email_studio_template_versions")
        .update({
          version_status: "archived",
          updated_at: new Date().toISOString(),
          updated_by: input.userId,
        })
        .in(
          "id",
          actives.map((a) => a.id),
        );
      if (archiveError) return { ok: false, reason: "core_unavailable", message: archiveError.message };
    }

    const revision = randomUUID();
    const { data, error } = await admin
      .from("email_studio_template_versions")
      .update({
        version_status: "active",
        revision,
        activated_at: new Date().toISOString(),
        activated_by: input.userId,
        updated_at: new Date().toISOString(),
        updated_by: input.userId,
      })
      .eq("id", draft.id)
      .select("*")
      .single();
    if (error) return { ok: false, reason: "core_unavailable", message: error.message };
    return { ok: true, value: mapRow(data as DbRow) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingRelation(message) || message.includes("Missing Supabase service role")) {
      return { ok: false, reason: "core_unavailable", message };
    }
    throw error;
  }
}

export async function restoreEmailStudioOriginal(input: {
  organizationId: string;
  programId?: string | null;
  userId: string | null;
  templateKey: string;
  locale: string;
}): Promise<EmailStudioPersistenceResult<{ archivedCount: number }>> {
  if (!EMAIL_STUDIO_PERSISTENCE_ACTIVATED) return { ok: false, reason: "persistence_closed" };
  const org = assertEmailStudioOrganizationId(input.organizationId);
  if (!org.ok) return { ok: false, reason: org.reason };

  try {
    const admin = createServiceRoleClient();
    const programId = input.programId ?? null;
    const { data: rows, error } = await admin
      .from("email_studio_template_versions")
      .select("id, program_id, version_status")
      .eq("organization_id", org.organizationId)
      .eq("template_key", input.templateKey)
      .eq("locale", input.locale)
      .in("version_status", ["draft", "active"]);
    if (error) {
      if (isMissingRelation(error.message)) return { ok: false, reason: "core_unavailable", message: error.message };
      return { ok: false, reason: "core_unavailable", message: error.message };
    }
    const ids = ((rows ?? []) as Array<{ id: string; program_id: string | null }>)
      .filter((r) =>
        assertEmailStudioProgramScope({
          expectedProgramId: programId,
          actualProgramId: r.program_id,
        }).ok,
      )
      .map((r) => r.id);
    if (!ids.length) return { ok: true, value: { archivedCount: 0 } };
    const { error: archiveError } = await admin
      .from("email_studio_template_versions")
      .update({
        version_status: "archived",
        updated_at: new Date().toISOString(),
        updated_by: input.userId,
      })
      .in("id", ids);
    if (archiveError) return { ok: false, reason: "core_unavailable", message: archiveError.message };
    return { ok: true, value: { archivedCount: ids.length } };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (isMissingRelation(message) || message.includes("Missing Supabase service role")) {
      return { ok: false, reason: "core_unavailable", message };
    }
    throw error;
  }
}
