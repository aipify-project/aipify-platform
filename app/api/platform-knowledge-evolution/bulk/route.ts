import { NextRequest, NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import {
  EMPTY_KNOWLEDGE_ADMIN_FILTERS,
  type KnowledgeAdminFilters,
} from "@/lib/platform-knowledge-evolution/admin/filters";
import {
  buildKnowledgeBulkPlan,
  isKnowledgeBulkAction,
  isKnowledgeBulkSelectionMode,
  KNOWLEDGE_BULK_MAX_EXECUTE,
  knowledgeBulkActionPayload,
  type KnowledgeBulkKind,
} from "@/lib/platform-knowledge-evolution/admin/bulk-actions";
import { assertBulkPublicationAllowed } from "@/lib/platform-knowledge-evolution/csv-import/distribution";
import { createClient } from "@/lib/supabase/server";

export const maxDuration = 60;

function parseKind(value: unknown): KnowledgeBulkKind | null {
  return value === "faq" || value === "article" ? value : null;
}

function parseFilters(raw: unknown): KnowledgeAdminFilters {
  const source = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    locale: typeof source.locale === "string" ? source.locale : "all",
    categoryKey: typeof source.categoryKey === "string" ? source.categoryKey : "all",
    subcategoryKey:
      typeof source.subcategoryKey === "string" ? source.subcategoryKey : "all",
    productKey: typeof source.productKey === "string" ? source.productKey : "all",
    panelKey: typeof source.panelKey === "string" ? source.panelKey : "all",
    audience:
      typeof source.audience === "string"
        ? (source.audience as KnowledgeAdminFilters["audience"])
        : "all",
    workflowStatus:
      typeof source.workflowStatus === "string"
        ? (source.workflowStatus as KnowledgeAdminFilters["workflowStatus"])
        : "all",
    query: typeof source.query === "string" ? source.query : "",
  };
}

async function requirePlatformAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }
  const { data: isAdmin, error } = await supabase.rpc("is_platform_admin");
  if (error || isAdmin !== true) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }
  return { supabase };
}

export async function GET() {
  try {
    const auth = await requirePlatformAdmin();
    if ("error" in auth && auth.error) return auth.error;
    const bulk = assertBulkPublicationAllowed();
    return NextResponse.json({
      ok: true,
      bulkEnabled: bulk.ok,
      reason: bulk.ok ? null : bulk.reason,
    });
  } catch {
    return NextResponse.json({ error: "bulk_access_failed" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requirePlatformAdmin();
    if ("error" in auth && auth.error) return auth.error;
    const supabase = auth.supabase!;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const kind = parseKind(body.kind);
    const action = isKnowledgeBulkAction(body.action) ? body.action : null;
    const selectionMode = isKnowledgeBulkSelectionMode(body.selection_mode)
      ? body.selection_mode
      : "selected";
    if (!kind || !action) {
      return NextResponse.json({ error: "invalid_bulk_request" }, { status: 400 });
    }

    const bulk = assertBulkPublicationAllowed();
    if (!bulk.ok) {
      return NextResponse.json(
        { error: "bulk_publication_blocked", reason: bulk.reason },
        { status: 403 },
      );
    }

    const { data, error } = await supabase.rpc("get_knowledge_evolution_center", {
      p_filters: {},
    });
    if (error) {
      const mapped = knowledgeEvolutionRpcClientError(error, "load");
      return NextResponse.json({ error: mapped.code }, { status: mapped.status });
    }
    const parsed = parseKnowledgeEvolutionCenter(data);
    if (!parsed) return NextResponse.json({ error: "invalid_response" }, { status: 500 });

    const plan = buildKnowledgeBulkPlan({
      articles: parsed.articles,
      kind,
      action,
      selectionMode,
      selectedIds: Array.isArray(body.selected_ids)
        ? body.selected_ids.filter((value): value is string => typeof value === "string")
        : [],
      page: typeof body.page === "number" ? body.page : 0,
      filters: parseFilters(body.filters ?? EMPTY_KNOWLEDGE_ADMIN_FILTERS),
      categoryKey: typeof body.category_key === "string" ? body.category_key : null,
    });

    if (body.intent !== "execute") {
      return NextResponse.json({ ok: true, intent: "preview", plan });
    }

    if (body.confirm !== "bulk_knowledge_action") {
      return NextResponse.json({ error: "confirmation_required" }, { status: 400 });
    }

    const retryIds = Array.isArray(body.retry_ids)
      ? new Set(body.retry_ids.filter((value): value is string => typeof value === "string"))
      : null;
    const eligible = plan.items.filter(
      (item) => item.eligible && (!retryIds || retryIds.has(item.id)),
    );
    const batch = eligible.slice(0, KNOWLEDGE_BULK_MAX_EXECUTE);
    const results: Array<{
      id: string;
      status: "succeeded" | "failed" | "skipped";
      error?: string;
    }> = [];

    for (const item of plan.items.filter((row) => !row.eligible)) {
      results.push({
        id: item.id,
        status: "skipped",
        error: item.reason ?? "excluded",
      });
    }

    for (const item of batch) {
      const payload = knowledgeBulkActionPayload(
        action,
        item.id,
        typeof body.category_key === "string" ? body.category_key : null,
      );
      if (action === "publish") {
        const article = parsed.articles.find((row) => row.id === item.id);
        if (article?.audiences?.length) {
          const { error: confirmError } = await supabase.rpc(
            "record_knowledge_evolution_action",
            {
              p_payload: {
                action: "update_article_audiences",
                article_id: item.id,
                audiences: article.audiences,
                visibility_purposes: article.visibility_purposes ?? [
                  "faq_display",
                  "kompis_retrieval",
                ],
              },
            },
          );
          if (confirmError) {
            results.push({
              id: item.id,
              status: "failed",
              error: confirmError.message || "classification_confirm_failed",
            });
            continue;
          }
        }
      }
      const { error: actionError } = await supabase.rpc(
        "record_knowledge_evolution_action",
        { p_payload: payload },
      );
      if (actionError) {
        results.push({
          id: item.id,
          status: "failed",
          error: actionError.message || "action_failed",
        });
        continue;
      }
      results.push({ id: item.id, status: "succeeded" });
    }

    const remainingIds = eligible.slice(KNOWLEDGE_BULK_MAX_EXECUTE).map((item) => item.id);
    const succeeded = results.filter((row) => row.status === "succeeded").length;
    const failed = results.filter((row) => row.status === "failed").length;
    const skipped = results.filter((row) => row.status === "skipped").length;

    return NextResponse.json({
      ok: failed === 0 && remainingIds.length === 0,
      intent: "execute",
      plan,
      results,
      counts: {
        succeeded,
        failed,
        skipped,
        remaining: remainingIds.length,
        eligible: eligible.length,
      },
      remainingIds,
    });
  } catch {
    return NextResponse.json({ error: "bulk_failed" }, { status: 500 });
  }
}
