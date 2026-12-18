import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isEmailStudioIntelligenceApiKeyConfigured } from "@/lib/email-studio/intelligence-credentials";
import { TRANSLATION_PROVIDER_MODEL_CARDS } from "@/lib/global-language-center/translation-provider";
import { KC_DOC_PAID_TRANSLATION_YES } from "@/lib/kompis-document/paid-translation-yes";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Production runtime credential presence probe — never returns secret values.
 * Feature owner: PLATFORM ADMIN. Used to verify Intelligence/OpenAI config
 * without local vercel env pull.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    // Platform admin only — reuse platform_admins check via RPC when available.
    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }

    const openaiCompatConfigured = isEmailStudioIntelligenceApiKeyConfigured();
    const yesArmed =
      process.env[KC_DOC_PAID_TRANSLATION_YES.envKey] === "true";
    const aipifyOpenAiNamed = Boolean(process.env.AIPIFY_OPENAI_API_KEY?.trim());
    const openaiNamed = Boolean(process.env.OPENAI_API_KEY?.trim());
    const legacyNamed = Boolean(process.env.AIPIFY_KOMPIS_AI_API_KEY?.trim());

    const model =
      TRANSLATION_PROVIDER_MODEL_CARDS.find(
        (row) => row.providerModelId === KC_DOC_PAID_TRANSLATION_YES.providerModelId,
      ) ?? TRANSLATION_PROVIDER_MODEL_CARDS[0]!;

    return NextResponse.json(
      {
        ok: true,
        runtime: {
          aipifyCoreEnv: process.env.AIPIFY_CORE_ENV ?? null,
          vercelEnv: process.env.VERCEL_ENV ?? null,
          projectHint: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null,
        },
        credentials: {
          /** True when any authorized Intelligence credential env is non-empty in this runtime. */
          openaiCompatConfigured,
          sourcesPresent: {
            AIPIFY_OPENAI_API_KEY: aipifyOpenAiNamed,
            OPENAI_API_KEY: openaiNamed,
            AIPIFY_KOMPIS_AI_API_KEY: legacyNamed,
          },
          neverExposeValues: true,
        },
        paidTranslationYes: {
          token: KC_DOC_PAID_TRANSLATION_YES.token,
          envArmed: yesArmed,
          hardCapUsd: KC_DOC_PAID_TRANSLATION_YES.hardCapUsd,
          modelProfileId: model.profileId,
          providerModelId: model.providerModelId,
        },
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "probe_failed",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
