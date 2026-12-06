import type { PlatformKompisAudience } from "@/lib/platform-kompis/audiences";
import { PLATFORM_KOMPIS_AUDIENCE_PERSISTENCE_ENABLED } from "@/lib/platform-kompis/persistence";
import {
  assertBulkPublicationAllowed,
  buildCsvImportOwnership,
  rejectClientOwnershipOverrides,
} from "./distribution";
import {
  PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE,
  PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE,
  PLATFORM_KNOWLEDGE_CSV_MAX_FILES,
  PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION,
  PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES,
  PLATFORM_KNOWLEDGE_CSV_PREVIEW_ROW_SAMPLE,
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

export type KnowledgeCsvPreviewTotals = {
  files: number;
  totalRows: number;
  ready: number;
  invalid: number;
  duplicates: number;
  conflictPublished: number;
  exampleSkipped: number;
  remaining: number;
  overCapacity: boolean;
  maxRowsAllowed: number;
  truncated: boolean;
};

export type KnowledgeCsvPreviewResult = {
  kind: PlatformKnowledgeCsvKind;
  ownership: ReturnType<typeof buildCsvImportOwnership>;
  bulkPublicationEnabled: boolean;
  limits: {
    maxFiles: number;
    maxBytesPerFile: number;
    maxTotalBytes: number;
    maxRowsPerSession: number;
    importBatchSize: number;
  };
  plans: KnowledgeCsvPlan[];
  totals: KnowledgeCsvPreviewTotals;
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
  /** Verified navigation action keys — persisted when Core action_refs YES is applied. */
  action_keys?: string[];
  external_id: string;
  locale: string;
  category_key: string;
  subcategory_key: string;
  canonical_url: string;
  source_ref: string;
  ownership_scope_server: "aipify_internal";
  workflow_status_forced: "draft";
};

function emptyTotals(): KnowledgeCsvPreviewTotals {
  return {
    files: 0,
    totalRows: 0,
    ready: 0,
    invalid: 0,
    duplicates: 0,
    conflictPublished: 0,
    exampleSkipped: 0,
    remaining: 0,
    overCapacity: false,
    maxRowsAllowed: PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION,
    truncated: false,
  };
}

function sumPlans(plans: readonly KnowledgeCsvPlan[]): KnowledgeCsvPreviewTotals {
  const totalRows = plans.reduce((sum, plan) => sum + plan.summary.totalRows, 0);
  const ready = plans.reduce((sum, plan) => sum + plan.summary.ready, 0);
  const invalid = plans.reduce((sum, plan) => sum + plan.summary.invalid, 0);
  const duplicates = plans.reduce((sum, plan) => sum + plan.summary.duplicates, 0);
  const conflictPublished = plans.reduce(
    (sum, plan) => sum + plan.summary.conflictPublished,
    0,
  );
  const exampleSkipped = plans.reduce(
    (sum, plan) => sum + plan.summary.exampleSkipped,
    0,
  );
  const accounted = ready + invalid + duplicates + exampleSkipped;
  // conflictPublished is already counted inside ready for importability; remaining
  // covers over-capacity unvalidated rows and any accounting gap.
  const overCapacity = plans.some((plan) => plan.summary.overCapacity);
  const remaining = Math.max(0, totalRows - accounted);
  return {
    files: plans.length,
    totalRows,
    ready,
    invalid,
    duplicates,
    conflictPublished,
    exampleSkipped,
    remaining,
    overCapacity,
    maxRowsAllowed: PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION,
    truncated: false,
  };
}

/** Compact plans for API responses — full validation kept; diagnostic sample only. */
export function compactKnowledgeCsvPlansForPreview(
  plans: readonly KnowledgeCsvPlan[],
  sampleSize: number = PLATFORM_KNOWLEDGE_CSV_PREVIEW_ROW_SAMPLE,
): KnowledgeCsvPlan[] {
  return plans.map((plan) => {
    if (plan.rows.length <= sampleSize) return plan;
    const issuesFirst = plan.rows.filter((row) => row.status !== "ready");
    const readySample = plan.rows
      .filter((row) => row.status === "ready")
      .slice(0, Math.max(10, sampleSize - issuesFirst.length));
    const sample = [...issuesFirst.slice(0, sampleSize), ...readySample].slice(
      0,
      sampleSize,
    );
    return { ...plan, rows: sample };
  });
}

export function previewKnowledgeCsvBatch(input: {
  kind: PlatformKnowledgeCsvKind;
  files: readonly KnowledgeCsvFileInput[];
  existingArticles?: readonly { slug: string; workflowStatus: string }[];
  defaultAudiences?: readonly PlatformKompisAudience[];
  defaultCategoryKey?: string;
  clientBody?: Record<string, unknown>;
  compactRows?: boolean;
}): KnowledgeCsvPreviewResult {
  const ownership = buildCsvImportOwnership();
  const bulkPublicationEnabled = assertBulkPublicationAllowed().ok;
  const errors: Array<{ fileName: string; code: string }> = [];
  const limits = {
    maxFiles: PLATFORM_KNOWLEDGE_CSV_MAX_FILES,
    maxBytesPerFile: PLATFORM_KNOWLEDGE_CSV_MAX_BYTES_PER_FILE,
    maxTotalBytes: PLATFORM_KNOWLEDGE_CSV_MAX_TOTAL_BYTES,
    maxRowsPerSession: PLATFORM_KNOWLEDGE_CSV_MAX_ROWS_PER_SESSION,
    importBatchSize: PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE,
  };

  if (input.clientBody) {
    const override = rejectClientOwnershipOverrides(input.clientBody);
    if (!override.ok) {
      return {
        kind: input.kind,
        ownership,
        bulkPublicationEnabled,
        limits,
        plans: [],
        totals: emptyTotals(),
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
    const plan = planKnowledgeCsvImport({
      kind: input.kind,
      fileName: file.fileName,
      table: parsed.table,
      existingArticles: input.existingArticles,
      defaultAudiences: input.defaultAudiences,
      defaultCategoryKey: input.defaultCategoryKey,
    });
    if (plan.summary.overCapacity) {
      errors.push({ fileName: file.fileName, code: "over_capacity" });
    }
    if (plan.missingHeaders.includes("wrong_content_type")) {
      errors.push({ fileName: file.fileName, code: "wrong_content_type" });
    }
    plans.push(plan);
  }

  const responsePlans =
    input.compactRows === false ? plans : compactKnowledgeCsvPlansForPreview(plans);

  return {
    kind: input.kind,
    ownership,
    bulkPublicationEnabled,
    limits,
    plans: responsePlans,
    totals: sumPlans(plans),
    errors,
  };
}

export function listReadyImportRows(
  plans: readonly KnowledgeCsvPlan[],
): KnowledgeCsvPlannedRow[] {
  return plans
    .flatMap((plan) => rowsReadyForDraftImport(plan))
    .filter((row) => row.status === "ready");
}

export function sliceImportBatch(
  rows: readonly KnowledgeCsvPlannedRow[],
  batchOffset: number,
  batchSize: number = PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE,
): {
  batch: KnowledgeCsvPlannedRow[];
  batchOffset: number;
  batchSize: number;
  totalReady: number;
  nextOffset: number | null;
  remaining: number;
} {
  const offset = Math.max(0, Math.floor(batchOffset));
  const size = Math.max(1, Math.min(Math.floor(batchSize), PLATFORM_KNOWLEDGE_CSV_IMPORT_BATCH_SIZE));
  const batch = rows.slice(offset, offset + size);
  const nextOffset = offset + batch.length;
  return {
    batch,
    batchOffset: offset,
    batchSize: size,
    totalReady: rows.length,
    nextOffset: nextOffset < rows.length ? nextOffset : null,
    remaining: Math.max(0, rows.length - nextOffset),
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
    if (row.actionKeys.length > 0) {
      payload.action_keys = [...row.actionKeys];
    }
    return payload;
  });
}
