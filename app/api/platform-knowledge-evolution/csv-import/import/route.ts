import { NextRequest, NextResponse } from "next/server";
import {
  assertBulkPublicationAllowed,
  listReadyImportRows,
  previewKnowledgeCsvBatch,
  sliceImportBatch,
  PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE,
  type PlatformKnowledgeCsvKind,
} from "@/lib/platform-knowledge-evolution/csv-import";
import { parseKnowledgeIdentityFromSlug } from "@/lib/platform-knowledge-evolution/admin/knowledge-identity";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { createClient } from "@/lib/supabase/server";

function parseKind(value: FormDataEntryValue | null): PlatformKnowledgeCsvKind | null {
  if (value === "faq" || value === "article") return value;
  return null;
}

function parseNonNegativeInt(value: FormDataEntryValue | null, fallback: number): number {
  const raw = typeof value === "string" ? Number.parseInt(value, 10) : Number.NaN;
  if (!Number.isFinite(raw) || raw < 0) return fallback;
  return Math.floor(raw);
}

/**
 * Import valid CSV rows as DRAFT only via import_platform_knowledge_draft.
 * Bounded batches avoid request timeouts. Never publishes. Never calls paid AI.
 * Never auto-distributes to customer installs. Safe resume via batch_offset.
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

    let existingArticles: {
      slug: string;
      workflowStatus: string;
      externalId?: string | null;
      locale?: string | null;
    }[] = [];
    const overview = await supabase.rpc("get_knowledge_evolution_center", { p_filters: {} });
    if (!overview.error) {
      const parsed = parseKnowledgeEvolutionCenter(overview.data);
      if (parsed) {
        existingArticles = parsed.articles.map((article) => {
          const identity = parseKnowledgeIdentityFromSlug(article.slug);
          return {
            slug: article.slug,
            workflowStatus: article.workflow_status,
            externalId: article.external_id || identity?.externalId || null,
            locale: article.locale || identity?.locale || null,
          };
        });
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
      compactRows: false,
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
    if (preview.totals.overCapacity) {
      return NextResponse.json(
        {
          error: "over_capacity",
          previewTotals: preview.totals,
          note: "File exceeds the import session row ceiling. No rows were imported.",
        },
        { status: 400 },
      );
    }
    if (preview.errors.some((error) => error.code === "wrong_content_type")) {
      return NextResponse.json(
        {
          error: "wrong_content_type",
          previewTotals: preview.totals,
          note: "FAQ and article CSV contracts are separate. No rows were imported.",
        },
        { status: 400 },
      );
    }

    const readyRows = listReadyImportRows(preview.plans);
    const batchOffset = parseNonNegativeInt(form.get("batch_offset"), 0);
    const batchSize = parseNonNegativeInt(
      form.get("batch_size"),
      PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE,
    );
    const sliced = sliceImportBatch(readyRows, batchOffset, batchSize);

    const skipped = preview.plans
      .flatMap((plan) => plan.rows)
      .filter((row) => row.status !== "ready" && row.status !== "example_skipped");

    const saved: string[] = [];
    const failed: Array<{ external_id: string; locale: string; code: string }> = [];
    const duplicates: Array<{ external_id: string; locale: string }> = [];

    for (const row of sliced.batch) {
      const { data, error } = await supabase.rpc("import_platform_knowledge_draft", {
        p_payload: {
          kind,
          external_id: row.externalId,
          locale: row.locale,
          category_key: row.categoryKey,
          subcategory_key: row.subcategoryKey || null,
          question: row.title,
          answer: row.body,
          audience_keys: row.audiences,
          product_keys: row.productKeys,
          panel_keys: row.panelKeys,
          action_keys: row.actionKeys,
          canonical_url: row.canonicalUrl || null,
          source_ref: row.sourceRef || null,
        },
      });
      if (error) {
        failed.push({
          external_id: row.externalId,
          locale: row.locale,
          code: error.message || "import_rpc_failed",
        });
        continue;
      }
      const result =
        data && typeof data === "object" ? (data as Record<string, unknown>) : null;
      if (result?.ok === true) {
        saved.push(`${row.externalId}::${row.locale}`);
        continue;
      }
      if (result?.code === "duplicate_external_locale") {
        duplicates.push({ external_id: row.externalId, locale: row.locale });
        continue;
      }
      failed.push({
        external_id: row.externalId,
        locale: row.locale,
        code: String(result?.code || "import_rejected"),
      });
    }

    return NextResponse.json({
      ok: true,
      kind,
      ownership: preview.ownership,
      bulkPublicationEnabled: false,
      previewTotals: preview.totals,
      batchOffset: sliced.batchOffset,
      batchSize: sliced.batchSize,
      totalReady: sliced.totalReady,
      nextOffset: sliced.nextOffset,
      remaining: sliced.remaining,
      done: sliced.nextOffset === null,
      savedCount: saved.length,
      failedCount: failed.length,
      skippedCount: skipped.length,
      duplicateCount: duplicates.length,
      saved,
      failed,
      duplicates,
      note: "Imported rows are drafts under Aipify internal ownership. Bulk publication remains blocked until isolation gates PASS.",
    });
  } catch {
    return NextResponse.json({ error: "import_failed" }, { status: 500 });
  }
}
