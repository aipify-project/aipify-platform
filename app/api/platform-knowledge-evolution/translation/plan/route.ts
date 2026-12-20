import { NextRequest, NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import {
  buildKnowledgeTranslationPlan,
  type KnowledgeTranslationMode,
  type KnowledgeTranslationScope,
} from "@/lib/platform-knowledge-translation";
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
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

    const { data, error } = await supabase.rpc("get_knowledge_evolution_center", {
      p_filters: {},
    });
    if (error) return NextResponse.json({ error: "load_failed" }, { status: 500 });
    const parsed = parseKnowledgeEvolutionCenter(data);
    if (!parsed) return NextResponse.json({ error: "invalid_response" }, { status: 500 });

    const plan = buildKnowledgeTranslationPlan({
      articles: parsed.articles,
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
    });

    const persist = body.create_job === true;
    let job = null;
    if (persist) {
      job = await createCoreTranslationJob(supabase, plan);
      if (!job) job = createMemoryTranslationJob(plan);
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
