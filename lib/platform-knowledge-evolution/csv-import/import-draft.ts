import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "@/lib/platform-kompis/persistence";
import {
  assertBulkPublicationAllowed,
  buildCsvImportOwnership,
  rejectClientOwnershipOverrides,
} from "./distribution";
import {
  PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE,
  PLATFORM_KNOWLEDGE_CSV_MAX_FILES,
  PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES,
  type PlatformKnowledgeCsvKind,
} from "./schema";
import { parseKnowledgeCsvBytes } from "./parse";
import {
  planKnowledgeCsvImport,
  rowsReadyForDraftImport,
  type KnowledgeCsvPlan,
  type KnowledgeCsvPlannedRow,
} from "./plan";

export type KnowledgeCsvFileInput = {
  fileName: string;
  bytes: Uint8Array;
};

export type KnowledgeCsvPreviewResult = {
  kind: PlatformKnowledgeCsvKind;
  ownership: ReturnType<typeof buildCsvImportOwnership>;
  bulkPublicationEnabled: boolean;
  limits: {
    maxFiles: number;
    maxBytesPerFile: number;
    maxTotalBytes: number;
  };
  plans: KnowledgeCsvPlan[];
  totals: {
    files: number;
    ready: number;
    invalid: number;
    duplicates: number;
    conflictPublished: number;
    exampleSkipped: number;
  };
  errors: Array<{ fileName: string; code: string }>;
};

export type KnowledgeCsvDraftActionPayload = {
  action: "create_article";
  title: string;
  summary: string;
  slug: string;
  source: "internal_documentation";
  owner: "aipify_internal_csv_import";
  audiences?: string[];
  visibility_purposes?: string[];
  product_refs?: string[];
  panel_refs?: string[];
  external_id: string;
  locale: string;
  category_key: string;
  subcategory_key: string;
  canonical_url: string;
  source_ref: string;
  ownership_scope_server: "aipify_internal";
  workflow_status_forced: "draft";
};

export function previewKnowledgeCsvBatch(input: {
  kind: PlatformKnowledgeCsvKind;
  files: readonly KnowledgeCsvFileInput[];
  existingArticles?: readonly { slug: string; workflowStatus: string }[];
  defaultAudiences?: readonly PlatformKompisAudience[];
  defaultCategoryKey?: string;
  clientBody?: Record<string, unknown>;
}): KnowledgeCsvPreviewResult {
  const ownership = buildCsvImportOwnership();
  const bulkPublicationEnabled = assertBulkPublicationAllowed().ok;
  const errors: Array<{ fileName: string; code: string }> = [];

  if (input.clientBody) {
    const override = rejectClientOwnershipOverrides(input.clientBody);
    if (!override.ok) {
      return {
        kind: input.kind,
        ownership,
        bulkPublicationEnabled,
        limits: {
          maxFiles: PLATFORM_KNOWLEDGE_CSV_MAX_FILES,
          maxBytesPerFile: PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE,
          maxTotalBytes: PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES,
        },
        plans: [],
        totals: {
          files: 0,
          ready: 0,
          invalid: 0,
          duplicates: 0,
          conflictPublished: 0,
          exampleSkipped: 0,
        },
        errors: [{ fileName: "*", code: override.code }],
      };
    }
  }

  if (input.files.length > PLATFORM_KNOWLEDGE_CSV_MAX_FILES) {
    errors.push({ fileName: "*", code: "too_many_files" });
  }

  let totalBytes = 0;
  const plans: KnowledgeCsvPlan[] = [];
  const limitedFiles = input.files.slice(0, PLATFORM_KNOWLEDGE_CSV_MAX_FILES);

  for (const file of limitedFiles) {
    totalBytes += file.bytes.byteLength;
    if (file.bytes.byteLength > PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE) {
      errors.push({ fileName: file.fileName, code: "file_too_large" });
      continue;
    }
    if (totalBytes > PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES) {
      errors.push({ fileName: file.fileName, code: "batch_too_large" });
      continue;
    }
    const parsed = parseKnowledgeCsvBytes(file.bytes);
    if ("error" in parsed) {
      errors.push({ fileName: file.fileName, code: `parse_${parsed.error}` });
      continue;
    }
    plans.push(
      planKnowledgeCsvImport({
        kind: input.kind,
        fileName: file.fileName,
        table: parsed.table,
        existingArticles: input.existingArticles,
        defaultAudiences: input.defaultAudiences,
        defaultCategoryKey: input.defaultCategoryKey,
      }),
    );
  }

  const totals = {
    files: plans.length,
    ready: plans.reduce((sum, plan) => sum + plan.summary.ready, 0),
    invalid: plans.reduce((sum, plan) => sum + plan.summary.invalid, 0),
    duplicates: plans.reduce((sum, plan) => sum + plan.summary.duplicates, 0),
    conflictPublished: plans.reduce(
      (sum, plan) => sum + plan.summary.conflictPublished,
      0,
    ),
    exampleSkipped: plans.reduce((sum, plan) => sum + plan.summary.exampleSkipped, 0),
  };

  return {
    kind: input.kind,
    ownership,
    bulkPublicationEnabled,
    limits: {
      maxFiles: PLATFORM_KNOWLEDGE_CSV_MAX_FILES,
      maxBytesPerFile: PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE,
      maxTotalBytes: PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES,
    },
    plans,
    totals,
    errors,
  };
}

export function buildDraftCreatePayloadsFromPlans(
  plans: readonly KnowledgeCsvPlan[],
): KnowledgeCsvDraftActionPayload[] {
  const rows: KnowledgeCsvPlannedRow[] = plans.flatMap((plan) =>
    rowsReadyForDraftImport(plan),
  );
  return rows.map((row) => {
    const payload: KnowledgeCsvDraftActionPayload = {
      action: "create_article",
      title: row.title,
      summary: row.body,
      slug: row.slug,
      source: "internal_documentation",
      owner: "aipify_internal_csv_import",
      external_id: row.externalId,
      locale: row.locale,
      category_key: row.categoryKey,
      subcategory_key: row.subcategoryKey,
      canonical_url: row.canonicalUrl,
      source_ref: row.sourceRef,
      ownership_scope_server: "aipify_internal",
      workflow_status_forced: "draft",
    };
    if (PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED && row.audiences.length > 0) {
      // Draft classification only — never grant customer install distribution.
      payload.audiences = [...row.audiences];
      payload.visibility_purposes = ["faq_display"];
      payload.product_refs = [...row.productKeys];
      payload.panel_refs = [...row.panelKeys];
    }
    return payload;
  });
}
