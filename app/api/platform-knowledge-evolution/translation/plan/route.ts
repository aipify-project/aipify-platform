import { NextRequest, NextResponse } from "next/server";
import {
  buildKnowledgeTranslationPlan,
  type KnowledgeTranslationMode,
  type KnowledgeTranslationScope,
} from "@/lib/platform-knowledge-translation";
import { loadKnowledgeAdminCatalog } from "@/lib/platform-knowledge-evolution/admin/load-admin-catalog";
import { createClient } from "@/lib/supabase/server";
import { createCoreTranslationJob } from "@/lib/platform-knowledge-translation/core-job-store";
import { createMemoryTranslationJob } from "@/lib/platform-knowledge-translation/job-store";

function parseScope(value: unknown): KnowledgeTranslationScope | null {
  const allowed: KnowledgeTranslationScope[] = [
    "all_articles",
    "selected_articles",
    "selected_categories_articles",
    "all_faq",
    "selected_faq",
  ];
  return typeof value === "string" && allowed.includes(value as KnowledgeTranslationScope)
    ? (value as KnowledgeTranslationScope)
    : null;
}

function parseMode(value: unknown): KnowledgeTranslationMode | null {
  const allowed: KnowledgeTranslationMode[] = [
    "missing_only",
    "refresh_outdated_as_draft",
    "retry_failed",
  ];
  return typeof value === "string" && allowed.includes(value as KnowledgeTranslationMode)
    ? (value as KnowledgeTranslationMode)
    : null;
}

/** Preview a translation plan — no model calls, no writes. */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as Record<string, unknown>;
    const scope = parseScope(body.scope);
    const mode = parseMode(body.mode) ?? "missing_only";
    if (!scope) return NextResponse.json({ error: "invalid_scope" }, { status: 400 });

    const targetLocales = Array.isArray(body.target_locales)
      ? body.target_locales.filter((value): value is string => typeof value === "string")
      : [];
    if (!targetLocales.length) {
      return NextResponse.json({ error: "target_locales_required" }, { status: 400 });
    }
    if (
      (scope === "selected_faq" || scope === "selected_articles") &&
      !(Array.isArray(body.selected_ids) && body.selected_ids.length > 0)
    ) {
      return NextResponse.json({ error: "selection_required" }, { status: 400 });
    }
    if (
      (scope === "all_faq" || scope === "all_articles") &&
      body.confirm_all_matching !== true
    ) {
      return NextResponse.json({ error: "selection_required" }, { status: 400 });
    }

    const loaded = await loadKnowledgeAdminCatalog(supabase);
    if (!loaded.articles) return NextResponse.json({ error: "load_failed" }, { status: 500 });

    const plan = buildKnowledgeTranslationPlan({
      articles: loaded.articles,
      scope,
      mode,
      targetLocales,
      selectedIds: Array.isArray(body.selected_ids)
        ? body.selected_ids.filter((value): value is string => typeof value === "string")
        : [],
      selectedCategoryKeys: Array.isArray(body.selected_category_keys)
        ? body.selected_category_keys.filter(
            (value): value is string => typeof value === "string",
          )
        : [],
      sourceLocale:
        typeof body.source_locale === "string" && body.source_locale.trim()
          ? body.source_locale.trim().toLowerCase()
          : undefined,
    });

    const persist = body.create_job === true;
    let job = null;
    if (persist) {
      job = await createCoreTranslationJob(supabase, plan);
      if (!job) {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
        if (url.includes("qbcqoixhrvhnuwphefvw")) {
          return NextResponse.json({ error: "job_persist_failed" }, { status: 503 });
        }
        job = createMemoryTranslationJob(plan);
      }
    }

    return NextResponse.json({
      ok: true,
      plan: {
        ...plan,
        // Keep response bounded — full unit list available for small plans only.
        units:
          plan.units.length <= 200
            ? plan.units
            : plan.units.filter((unit) => unit.action !== "skip_existing").slice(0, 200),
        unitsTruncated: plan.units.length > 200,
      },
      job,
      persistence: job?.persistence ?? "none",
    });
  } catch {
    return NextResponse.json({ error: "plan_failed" }, { status: 500 });
  }
}
