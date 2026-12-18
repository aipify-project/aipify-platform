import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isEmailStudioIntelligenceApiKeyConfigured } from "@/lib/email-studio/intelligence-credentials";
import {
  generateCommissionTermsDocument,
  getPaidTranslationUsageSnapshot,
  KC_DOC_PAID_TRANSLATION_YES,
  projectCommissionTermsFactsFromCore,
  translateDocumentWithProvider,
} from "@/lib/kompis-document";

const NO_STORE = { "Cache-Control": "no-store" } as const;

/**
 * Platform-admin-only paid translation proof under YES_KC_DOC_PAID_TRANSLATION_PROOF_V1.
 * Runs in Production server runtime (uses live secrets). Never returns secret values.
 * Never auto-publishes. Hard-capped.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    }

    const { data: isAdmin, error: adminError } = await supabase.rpc("is_platform_admin");
    if (adminError || isAdmin !== true) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    }

    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    const yesToken = typeof body?.yesToken === "string" ? body.yesToken.trim() : "";
    if (yesToken !== KC_DOC_PAID_TRANSLATION_YES.token) {
      return NextResponse.json(
        { ok: false, error: "yes_token_required" },
        { status: 403, headers: NO_STORE },
      );
    }

    if (process.env[KC_DOC_PAID_TRANSLATION_YES.envKey] !== "true") {
      return NextResponse.json(
        {
          ok: false,
          error: "yes_env_not_armed",
          envKey: KC_DOC_PAID_TRANSLATION_YES.envKey,
        },
        { status: 403, headers: NO_STORE },
      );
    }

    if (!isEmailStudioIntelligenceApiKeyConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          error: "openai_runtime_secret_unavailable",
          project: process.env.VERCEL_PROJECT_PRODUCTION_URL ?? "aipify-platform",
          environment: process.env.VERCEL_ENV ?? process.env.AIPIFY_CORE_ENV ?? "unknown",
          sourcesChecked: [
            "AIPIFY_OPENAI_API_KEY",
            "OPENAI_API_KEY",
            "AIPIFY_KOMPIS_AI_API_KEY",
          ],
          neverExposeValues: true,
        },
        { status: 503, headers: NO_STORE },
      );
    }

    const companyDisplayName =
      typeof body?.companyDisplayName === "string" && body.companyDisplayName.trim()
        ? body.companyDisplayName.trim()
        : "NETTSTED_NAVN";

    const rateSummary =
      typeof body?.variantRateSummary === "string" && body.variantRateSummary.trim()
        ? body.variantRateSummary.trim()
        : null;

    const facts = projectCommissionTermsFactsFromCore({
      sourceLocale: "no",
      companyDisplayName,
      merchantRows: rateSummary
        ? []
        : [
            {
              productName: "Membership Growth",
              currency: "NOK",
              mode: "fixed",
              fixedAmountMajor: 250,
              percentRate: null,
              earningTrigger: "second_distinct_paid_period",
              publicationStatus: "published",
              isSubscriptionProduct: true,
            },
          ],
      ...(rateSummary ? {} : {}),
    });
    const generationFacts = rateSummary
      ? { ...facts, variantRateSummaries: [rateSummary] }
      : facts;

    const generated = generateCommissionTermsDocument(generationFacts);
    if (!generated.ok) {
      return NextResponse.json(
        { ok: false, error: "generation_failed", clarifications: generated.clarifications },
        { status: 422, headers: NO_STORE },
      );
    }

    const targets = Array.isArray(body?.targetLocales)
      ? body.targetLocales
          .filter((row): row is string => typeof row === "string")
          .slice(0, KC_DOC_PAID_TRANSLATION_YES.maxDocumentTargetLocales)
      : ["sv", "ja", "ar"];

    const drafts = [];
    for (const targetLocale of targets) {
      const translated = await translateDocumentWithProvider({
        unitKey: `platform_proof:${companyDisplayName}:${targetLocale}`,
        sourceLocale: "no",
        targetLocale,
        title: generated.title,
        bodyHtml: generated.bodyHtml,
      });
      if (!translated.ok) {
        return NextResponse.json(
          {
            ok: false,
            error: translated.code,
            detail: translated.detail,
            completedDrafts: drafts,
            usage: getPaidTranslationUsageSnapshot(),
            autoPublished: false,
            mock: false,
          },
          { status: 502, headers: NO_STORE },
        );
      }
      drafts.push({
        targetLocale,
        title: translated.title,
        bodyHtmlLength: translated.bodyHtml.length,
        directionHint: translated.directionHint,
        financialTokensPreserved: translated.financialTokensPreserved,
        usage: translated.usage,
        sampleTitle: translated.title.slice(0, 120),
        hasNonLatin: /[^\u0000-\u007f]/.test(translated.title + translated.bodyHtml),
        mock: false,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        mock: false,
        autoPublished: false,
        source: {
          title: generated.title,
          monthlyRule: generationFacts.monthlyQualificationRule,
          annualRule: generationFacts.annualQualificationRule,
          rates: generationFacts.variantRateSummaries,
        },
        drafts,
        usage: getPaidTranslationUsageSnapshot(),
        nonLatinVerified: drafts.some((d) => d.hasNonLatin),
        rtlVerified: drafts.some((d) => d.directionHint === "rtl"),
        financialAllPreserved: drafts.every((d) => d.financialTokensPreserved),
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "proof_failed",
      },
      { status: 500, headers: NO_STORE },
    );
  }
}
