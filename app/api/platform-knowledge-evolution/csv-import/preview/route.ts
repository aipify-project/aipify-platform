import { NextRequest, NextResponse } from "next/server";
import {
  previewKnowledgeCsvBatch,
  type PlatformKnowledgeCsvKind,
} from "@/lib/platform-knowledge-evolution/csv-import";
import { knowledgeEvolutionRpcClientError } from "@/lib/platform-knowledge-evolution/api-client-error";
import { parseKnowledgeIdentityFromSlug } from "@/lib/platform-knowledge-evolution/admin/knowledge-identity";
import { parseKnowledgeEvolutionCenter } from "@/lib/platform-knowledge-evolution";
import { createClient } from "@/lib/supabase/server";

function parseKind(value: FormDataEntryValue | null): PlatformKnowledgeCsvKind | null {
  if (value === "faq" || value === "article") return value;
  return null;
}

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

    const files = form
      .getAll("files")
      .filter((entry): entry is File => typeof File !== "undefined" && entry instanceof File);

    const fileInputs = [];
    for (const file of files) {
      const buffer = new Uint8Array(await file.arrayBuffer());
      fileInputs.push({ fileName: file.name || "upload.csv", bytes: buffer });
    }

    // Existing drafts for duplicate preview (slug + external_id/locale identity).
    let existingArticles: {
      slug: string;
      workflowStatus: string;
      externalId?: string | null;
      locale?: string | null;
    }[] = [];
    const { data, error } = await supabase.rpc("get_knowledge_evolution_center", {
      p_filters: {},
    });
    if (!error) {
      const parsed = parseKnowledgeEvolutionCenter(data);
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
    } else {
      // Preview still works without existing map; surface stable code only.
      void knowledgeEvolutionRpcClientError(error, "load");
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
      compactRows: true,
      clientBody: {
        // Presence of these form fields would be rejected inside preview.
        tenant_id: form.get("tenant_id") ?? undefined,
        company_id: form.get("company_id") ?? undefined,
        installation_id: form.get("installation_id") ?? undefined,
        auto_publish: form.get("auto_publish") ?? undefined,
      },
    });

    return NextResponse.json(preview);
  } catch {
    return NextResponse.json({ error: "preview_failed" }, { status: 500 });
  }
}
