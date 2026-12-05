import { NextRequest, NextResponse } from "next/server";
import {
  assertBulkPublicationAllowed,
  buildDraftCreatePayloadsFromPlans,
  previewKnowledgeCsvBatch,
  type PlatformKnowledgeCsvKind,
} from "@/lib/platform-knowledge-evolution/csv-import";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { createClient } from "@/lib/supabase/server";

function parseKind(value: FormDataEntryValue | null): PlatformKnowledgeCsvKind | null {
  if (value === "faq" || value === "article") return value;
  return null;
}

/**
 * Import valid CSV rows as DRAFT only.
 * Never publishes. Never calls paid AI. Never auto-distributes to customer installs.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const form = await request.formData();
    const kind = parseKind(form.get("kind"));
    if (!kind) return NextResponse.json({ error: "invalid_kind" }, { status: 400 });

    const confirm = String(form.get("confirm") ?? "");
    if (confirm !== "import_drafts") {
      return NextResponse.json({ error: "confirmation_required" }, { status: 400 });
    }

    // Hard block any publish intent — isolation gates incomplete or not.
    if (String(form.get("publish") ?? "") === "true" || String(form.get("auto_publish") ?? "") === "true") {
      const bulk = assertBulkPublicationAllowed();
      return NextResponse.json(
        {
          error: "bulk_publication_blocked",
          gates: bulk.ok ? null : bulk.gates,
        },
        { status: 403 },
      );
    }

    const files = form
      .getAll("files")
      .filter((entry): entry is File => typeof File !== "undefined" && entry instanceof File);
    const fileInputs = [];
    for (const file of files) {
      fileInputs.push({
        fileName: file.name || "upload.csv",
        bytes: new Uint8Array(await file.arrayBuffer()),
      });
    }

    let existingArticles: { slug: string; workflowStatus: string }[] = [];
    const overview = await supabase.rpc("get_knowledge_evolution_center", { p_filters: {} });
    if (!overview.error) {
      const parsed = parseKnowledgeEvolutionCenter(overview.data);
      if (parsed) {
        existingArticles = parsed.articles.map((article) => ({
          slug: article.slug,
          workflowStatus: article.workflow_status,
        }));
      }
    }

    const defaultCategoryKey =
      typeof form.get("default_category_key") === "string"
        ? String(form.get("default_category_key"))
        : undefined;
    const defaultAudiencesRaw =
      typeof form.get("default_audience_keys") === "string"
        ? String(form.get("default_audience_keys"))
        : "";

    const { parseAudienceKeys } = await import(
      "@/lib/platform-knowledge-evolution/csv-import"
    );
    const defaultAudiences = defaultAudiencesRaw
      ? parseAudienceKeys(defaultAudiencesRaw).valid
      : undefined;

    const preview = previewKnowledgeCsvBatch({
      kind,
      files: fileInputs,
      existingArticles,
      defaultCategoryKey,
      defaultAudiences,
      clientBody: {
        tenant_id: form.get("tenant_id") ?? undefined,
        company_id: form.get("company_id") ?? undefined,
        installation_id: form.get("installation_id") ?? undefined,
        auto_publish: form.get("auto_publish") ?? undefined,
      },
    });

    if (preview.errors.some((error) => error.code.startsWith("client_override"))) {
      return NextResponse.json({ error: "client_override_forbidden", preview }, { status: 400 });
    }

    const payloads = buildDraftCreatePayloadsFromPlans(preview.plans);
    const locales = listAuthoritativeEnabledLocalesForFaq();
    const saved: string[] = [];
    const failed: Array<{ slug: string; code: string }> = [];

    for (const payload of payloads) {
      const { data, error } = await supabase.rpc("record_knowledge_evolution_action", {
        p_payload: {
          ...payload,
          locales: [...locales],
          // Never allow workflow_status override from CSV import path.
          action: "create_article",
        },
      });
      if (error) {
        const mapped = knowledgeEvolutionRpcClientError(error, "action");
        failed.push({ slug: payload.slug, code: mapped.code });
        continue;
      }
      const parsed = parseKnowledgeEvolutionCenter(data);
      if (!parsed) {
        failed.push({ slug: payload.slug, code: "invalid_response" });
        continue;
      }
      saved.push(payload.slug);
    }

    return NextResponse.json({
      ok: true,
      kind,
      ownership: preview.ownership,
      bulkPublicationEnabled: false,
      previewTotals: preview.totals,
      savedCount: saved.length,
      failedCount: failed.length,
      saved,
      failed,
      note: "Imported rows are drafts under Aipify internal ownership. Bulk publication remains blocked until isolation gates PASS.",
    });
  } catch {
    return NextResponse.json({ error: "import_failed" }, { status: 500 });
  }
}
