import { NextRequest, NextResponse } from "next/server";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import { recordKnowledgeAdminAction } from "@/lib/platform-knowledge-evolution/admin/record-action";
import { DEFAULT_PUBLISH_VISIBILITY_PURPOSES } from "@/lib/platform-knowledge-evolution/publish-readiness";
import { loadAuthoritativeActiveLocales } from "@/lib/global-language-center/load-active-locales";
import { listAuthoritativeEnabledLocalesForFaq } from "@/lib/platform-kompis/locale-contract";
import { createClient } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Inject authoritative locales on create_article.
 * V3 SQL rejects create without locales; clients must never invent the registry.
 */
async function withServerSuppliedLocales(
  supabase: SupabaseClient,
  payload: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (payload.action !== "create_article") return payload;
  const loaded = await loadAuthoritativeActiveLocales(supabase);
  const locales = listAuthoritativeEnabledLocalesForFaq(loaded.options);
  return {
    ...payload,
    locales: [...locales],
  };
}

function asStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const out = value.map(String).map((v) => v.trim()).filter(Boolean);
  return out;
}

/**
 * Before publish: confirm audience classification when the client supplies audiences.
 * Uses existing update_article_audiences (sets classified when audiences non-empty).
 * Never invents audiences — omit confirm when client did not send them.
 */
function buildClassificationConfirmPayload(
  raw: Record<string, unknown>,
): Record<string, unknown> | null {
  if (raw.action !== "publish_article") return null;
  const articleId = typeof raw.article_id === "string" ? raw.article_id.trim() : "";
  if (!articleId) return null;
  const audiences = asStringArray(raw.audiences);
  if (!audiences || audiences.length === 0) return null;

  const purposes =
    asStringArray(raw.visibility_purposes) ?? [...DEFAULT_PUBLISH_VISIBILITY_PURPOSES];

  return {
    action: "update_article_audiences",
    article_id: articleId,
    audiences,
    visibility_purposes: purposes,
  };
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

    const raw = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const confirmPayload = buildClassificationConfirmPayload(raw);
    if (confirmPayload) {
      const { error: confirmError } = await supabase.rpc("record_knowledge_evolution_action", {
        p_payload: confirmPayload,
      });
      if (confirmError) {
        const mapped = knowledgeEvolutionRpcClientError(confirmError, "action");
        return NextResponse.json({ error: mapped.code }, { status: mapped.status });
      }
    }

    const payload = await withServerSuppliedLocales(
      supabase,
      raw.action === "publish_article"
        ? {
            action: "publish_article",
            article_id: raw.article_id,
          }
        : raw,
    );
    if (raw.compact === true) {
      const recorded = await recordKnowledgeAdminAction(supabase, payload);
      if (recorded.error) {
        const mapped = knowledgeEvolutionRpcClientError(recorded.error, "action");
        return NextResponse.json({ error: mapped.code }, { status: mapped.status });
      }
      return NextResponse.json({ ok: true, articleId: recorded.articleId });
    }

    const { data, error } = await supabase.rpc("record_knowledge_evolution_action", {
      p_payload: payload,
    });
    if (error) {
      const mapped = knowledgeEvolutionRpcClientError(error, "action");
      return NextResponse.json({ error: mapped.code }, { status: mapped.status });
    }

    const parsed = parseKnowledgeEvolutionCenter(data);
    if (!parsed) return NextResponse.json({ error: "invalid_response" }, { status: 500 });

    return NextResponse.json(parsed);
  } catch {
    return NextResponse.json({ error: "action_failed" }, { status: 500 });
  }
}
