"use client";

import { useCallback, useMemo, useState } from "react";
import {
  localizeCsvRowStatus,
  type KnowledgeCsvImportLabels,
} from "@/lib/platform-knowledge-evolution/csv-import-labels";
import type { PlatformKnowledgeCsvKind } from "@/lib/platform-knowledge-evolution/csv-import";

type PreviewResponse = {
  ownership?: { workflowStatus?: string; autoPublish?: boolean };
  bulkPublicationEnabled?: boolean;
  limits?: {
    maxRowsPerSession?: number;
    importBatchSize?: number;
  };
  totals?: {
    files: number;
    totalRows?: number;
    ready: number;
    invalid: number;
    duplicates: number;
    conflictPublished: number;
    exampleSkipped: number;
    remaining?: number;
    overCapacity?: boolean;
    maxRowsAllowed?: number;
    truncated?: boolean;
  };
  plans?: Array<{
    fileName: string;
    rows: Array<{
      rowNumber: number;
      status: string;
      title: string;
      locale?: string;
      categoryKey?: string;
      subcategoryKey?: string;
      audiences?: string[];
      issues: Array<{ field: string; code: string }>;
    }>;
  }>;
  errors?: Array<{ fileName: string; code: string }>;
  error?: string;
};

type ImportBatchResponse = {
  savedCount?: number;
  failedCount?: number;
  skippedCount?: number;
  duplicateCount?: number;
  totalReady?: number;
  nextOffset?: number | null;
  remaining?: number;
  done?: boolean;
  note?: string;
  error?: string;
  failed?: Array<{ external_id?: string; locale?: string; code?: string }>;
};

type ImportProgress = {
  savedCount: number;
  failedCount: number;
  skippedCount: number;
  duplicateCount: number;
  processedReady: number;
  totalReady: number;
  remaining: number;
  done: boolean;
  note?: string;
};

type KnowledgeCsvImportDialogProps = {
  kind: PlatformKnowledgeCsvKind;
  labels: KnowledgeCsvImportLabels;
  open: boolean;
  onClose: () => void;
  onImported?: () => void;
};

function resumeStorageKey(kind: string, fileNames: string[]): string {
  return `aipify.kc.csv.import.resume.${kind}.${fileNames.join("|")}`;
}

export function KnowledgeCsvImportDialog({
  kind,
  labels,
  open,
  onClose,
  onImported,
}: KnowledgeCsvImportDialogProps) {
  const [files, setFiles] = useState<FileList | null>(null);
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<"idle" | "validating" | "importing">("idle");
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedRowsCsv, setFailedRowsCsv] = useState<string | null>(null);

  const title = kind === "faq" ? labels.dialogTitleFaq : labels.dialogTitleArticle;

  const fileNames = useMemo(() => {
    if (!files) return [];
    return Array.from(files).map((file) => file.name);
  }, [files]);

  const buildForm = useCallback(() => {
    const form = new FormData();
    form.set("kind", kind);
    if (files) {
      for (const file of Array.from(files)) form.append("files", file);
    }
    return form;
  }, [files, kind]);

  const runPreview = useCallback(async () => {
    if (!files || files.length === 0) {
      setErrorMessage(labels.noFiles);
      return;
    }
    setBusy(true);
    setPhase("validating");
    setErrorMessage(null);
    setImportProgress(null);
    try {
      const res = await fetch("/api/platform-knowledge-evolution/csv-import/preview", {
        method: "POST",
        body: buildForm(),
      });
      const json = (await res.json()) as PreviewResponse;
      if (!res.ok) {
        setPreview(null);
        setErrorMessage(labels.previewFailed);
        return;
      }
      setPreview(json);
      if (json.totals?.overCapacity) {
        setErrorMessage(labels.overCapacity);
      } else if (json.errors?.some((entry) => entry.code === "wrong_content_type")) {
        setErrorMessage(labels.wrongContentType);
      }
    } catch {
      setErrorMessage(labels.previewFailed);
    } finally {
      setBusy(false);
      setPhase("idle");
    }
  }, [
    buildForm,
    files,
    labels.noFiles,
    labels.overCapacity,
    labels.previewFailed,
    labels.wrongContentType,
  ]);

  const runImport = useCallback(async () => {
    if (!files || files.length === 0) {
      setErrorMessage(labels.noFiles);
      return;
    }
    if (preview?.totals?.overCapacity) {
      setErrorMessage(labels.overCapacity);
      return;
    }

    const batchSize = preview?.limits?.importBatchSize ?? 100;
    const storageKey = resumeStorageKey(kind, fileNames);
    let offset = 0;
    try {
      const stored = window.sessionStorage.getItem(storageKey);
      if (stored) {
        const parsed = JSON.parse(stored) as { offset?: number };
        if (typeof parsed.offset === "number" && parsed.offset > 0) {
          offset = parsed.offset;
        }
      }
    } catch {
      offset = 0;
    }

    setBusy(true);
    setPhase("importing");
    setErrorMessage(null);
    setFailedRowsCsv(null);

    let savedCount = 0;
    let failedCount = 0;
    let skippedCount = 0;
    let duplicateCount = 0;
    let totalReady = preview?.totals?.ready ?? 0;
    let remaining = totalReady;
    let note: string | undefined;
    let done = false;
    const failedLines: string[] = ["external_id,locale,code"];

    try {
      while (!done) {
        const form = buildForm();
        form.set("confirm", "import_drafts");
        form.set("batch_offset", String(offset));
        form.set("batch_size", String(batchSize));
        const res = await fetch("/api/platform-knowledge-evolution/csv-import/import", {
          method: "POST",
          body: form,
        });
        const json = (await res.json()) as ImportBatchResponse;
        if (!res.ok) {
          setErrorMessage(
            json.error === "over_capacity"
              ? labels.overCapacity
              : json.error === "wrong_content_type"
                ? labels.wrongContentType
                : labels.importFailed,
          );
          try {
            window.sessionStorage.setItem(storageKey, JSON.stringify({ offset }));
          } catch {
            /* ignore */
          }
          return;
        }

        const batchFailed = json.failedCount ?? 0;
        savedCount += json.savedCount ?? 0;
        failedCount += batchFailed;
        skippedCount = json.skippedCount ?? skippedCount;
        duplicateCount += json.duplicateCount ?? 0;
        totalReady = json.totalReady ?? totalReady;
        remaining = json.remaining ?? Math.max(0, totalReady - (offset + batchSize));
        note = json.note;

        for (const row of json.failed ?? []) {
          failedLines.push(
            [
              JSON.stringify(row.external_id ?? ""),
              JSON.stringify(row.locale ?? ""),
              JSON.stringify(row.code ?? ""),
            ].join(","),
          );
        }

        // Never advance past a failing batch — that is how Academy mid-batch rows were skipped.
        if (batchFailed > 0) {
          setFailedRowsCsv(`${failedLines.join("\n")}\n`);
          setErrorMessage(labels.batchFailedStop);
          setImportProgress({
            savedCount,
            failedCount,
            skippedCount,
            duplicateCount,
            processedReady: Math.min(totalReady, offset + (json.savedCount ?? 0)),
            totalReady,
            remaining: Math.max(0, totalReady - offset),
            done: false,
            note,
          });
          try {
            window.sessionStorage.setItem(storageKey, JSON.stringify({ offset }));
          } catch {
            /* ignore */
          }
          return;
        }

        done = json.done === true || json.nextOffset == null;
        offset = typeof json.nextOffset === "number" ? json.nextOffset : offset + batchSize;

        const progress: ImportProgress = {
          savedCount,
          failedCount,
          skippedCount,
          duplicateCount,
          processedReady: Math.min(totalReady, totalReady - remaining),
          totalReady,
          remaining,
          done,
          note,
        };
        setImportProgress(progress);

        try {
          if (done) {
            window.sessionStorage.removeItem(storageKey);
          } else {
            window.sessionStorage.setItem(storageKey, JSON.stringify({ offset }));
          }
        } catch {
          /* ignore */
        }
      }
      onImported?.();
    } catch {
      setErrorMessage(labels.importFailed);
      try {
        window.sessionStorage.setItem(storageKey, JSON.stringify({ offset }));
      } catch {
        /* ignore */
      }
    } finally {
      setBusy(false);
      setPhase("idle");
    }
  }, [
    buildForm,
    fileNames,
    files,
    kind,
    labels.batchFailedStop,
    labels.importFailed,
    labels.noFiles,
    labels.overCapacity,
    labels.wrongContentType,
    onImported,
    preview,
  ]);

  if (!open) return null;

  const readyCount = preview?.totals?.ready ?? 0;
  const totalRows = preview?.totals?.totalRows ?? 0;
  const overCapacity = preview?.totals?.overCapacity === true;
  const progressRatio =
    importProgress && importProgress.totalReady > 0
      ? Math.min(1, importProgress.processedReady / importProgress.totalReady)
      : phase === "validating"
        ? 0.35
        : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 pt-16">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="knowledge-csv-import-title"
        className="w-full max-w-4xl rounded-2xl bg-white p-5 shadow-xl ring-1 ring-slate-200"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="knowledge-csv-import-title" className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            <p className="mt-1 text-sm text-slate-600">{labels.dialogSubtitle}</p>
          </div>
          <button
            type="button"
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700"
            onClick={onClose}
          >
            {labels.close}
          </button>
        </div>

        <p className="mt-3 text-xs text-slate-500">{labels.ownershipNote}</p>
        <p className="mt-1 text-xs text-amber-800">{labels.bulkPublishBlocked}</p>
        <p className="mt-1 text-xs text-slate-500">{labels.draftOnlyNote}</p>
        <p className="mt-1 text-xs text-slate-500">{labels.resumeHint}</p>

        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium text-slate-800">
            {labels.selectFiles}
            <input
              type="file"
              accept=".csv,text/csv"
              multiple
              className="mt-2 block w-full text-sm"
              onChange={(event) => {
                setFiles(event.target.files);
                setPreview(null);
                setImportProgress(null);
              }}
            />
          </label>
          {fileNames.length > 0 ? (
            <ul className="text-xs text-slate-600">
              {fileNames.map((name) => (
                <li key={name}>{name}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              className="inline-flex h-9 min-h-9 items-center rounded-lg bg-violet-700 px-3 text-xs font-medium text-white disabled:opacity-50"
              onClick={() => void runPreview()}
            >
              {labels.preview}
            </button>
            <button
              type="button"
              disabled={
                busy ||
                readyCount === 0 ||
                overCapacity ||
                Boolean(preview?.errors?.some((entry) => entry.code === "wrong_content_type"))
              }
              className="inline-flex h-9 min-h-9 items-center rounded-lg border border-emerald-600 bg-emerald-50 px-3 text-xs font-medium text-emerald-900 outline outline-1 outline-emerald-500 disabled:opacity-50"
              onClick={() => void runImport()}
            >
              {labels.importDrafts}
            </button>
          </div>
          <p className="text-xs text-slate-500">{labels.confirmHint}</p>
        </div>

        {busy ? (
          <div className="mt-4 space-y-2" aria-live="polite">
            <p className="text-xs font-medium text-slate-700">
              {phase === "validating"
                ? labels.validating
                : phase === "importing"
                  ? labels.importing
                  : labels.progress}
              {importProgress
                ? ` · ${importProgress.processedReady}/${importProgress.totalReady}`
                : null}
            </p>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-violet-600 transition-all"
                style={{ width: `${Math.max(8, Math.round(progressRatio * 100))}%` }}
              />
            </div>
          </div>
        ) : null}

        {errorMessage ? <p className="mt-3 text-sm text-rose-700">{errorMessage}</p> : null}
        {failedRowsCsv ? (
          <a
            className="mt-2 inline-flex text-xs font-medium text-rose-800 underline"
            href={`data:text/csv;charset=utf-8,${encodeURIComponent(failedRowsCsv)}`}
            download={`aipify-knowledge-${kind}-import-failed-rows.csv`}
          >
            {labels.downloadFailedRows}
          </a>
        ) : null}

        {preview?.totals ? (
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              {labels.files}: {preview.totals.files}
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              {labels.totalRows}: {totalRows}
            </div>
            <div className="rounded-xl bg-emerald-50 px-3 py-2">
              {labels.ready}: {preview.totals.ready}
            </div>
            <div className="rounded-xl bg-rose-50 px-3 py-2">
              {labels.invalid}: {preview.totals.invalid}
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-2">
              {labels.duplicates}: {preview.totals.duplicates}
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-2">
              {labels.conflicts}: {preview.totals.conflictPublished}
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              {labels.examplesSkipped}: {preview.totals.exampleSkipped}
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              {labels.remaining}: {preview.totals.remaining ?? 0}
            </div>
          </div>
        ) : null}

        {preview?.plans && preview.plans.length > 0 ? (
          <div className="mt-4 max-h-72 overflow-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">{labels.row}</th>
                  <th className="px-3 py-2 font-medium">{labels.status}</th>
                  <th className="px-3 py-2 font-medium">{labels.colLocale}</th>
                  <th className="px-3 py-2 font-medium">{labels.colCategory}</th>
                  <th className="px-3 py-2 font-medium">{labels.colSubcategory}</th>
                  <th className="px-3 py-2 font-medium">{labels.colAudience}</th>
                  <th className="px-3 py-2 font-medium">{labels.titleColumn}</th>
                  <th className="px-3 py-2 font-medium">{labels.issues}</th>
                </tr>
              </thead>
              <tbody>
                {preview.plans.flatMap((plan) =>
                  plan.rows.slice(0, 50).map((row) => (
                    <tr key={`${plan.fileName}-${row.rowNumber}`} className="border-t border-slate-100">
                      <td className="px-3 py-2">{row.rowNumber}</td>
                      <td className="px-3 py-2">{localizeCsvRowStatus(row.status, labels)}</td>
                      <td className="px-3 py-2">{(row.locale || "—").toUpperCase()}</td>
                      <td className="px-3 py-2">{row.categoryKey || "—"}</td>
                      <td className="px-3 py-2">{row.subcategoryKey || "—"}</td>
                      <td className="px-3 py-2">
                        {(row.audiences ?? []).join(" | ") || "—"}
                      </td>
                      <td className="px-3 py-2">{row.title || "—"}</td>
                      <td className="px-3 py-2">
                        {row.issues.map((issue) => `${issue.field}:${issue.code}`).join(", ") ||
                          "0"}
                      </td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        ) : null}

        {importProgress ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-950">
            <p className="font-medium">{labels.importResult}</p>
            <p className="mt-1">
              {labels.saved}: {importProgress.savedCount} · {labels.failed}:{" "}
              {importProgress.failedCount} · {labels.skipped}:{" "}
              {importProgress.skippedCount} · {labels.duplicates}:{" "}
              {importProgress.duplicateCount} · {labels.remaining}: {importProgress.remaining}
            </p>
            {importProgress.note ? <p className="mt-1 text-xs">{importProgress.note}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
