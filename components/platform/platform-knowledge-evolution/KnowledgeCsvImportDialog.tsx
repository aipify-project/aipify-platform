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
  totals?: {
    files: number;
    ready: number;
    invalid: number;
    duplicates: number;
    conflictPublished: number;
    exampleSkipped: number;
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

type ImportResponse = {
  savedCount?: number;
  failedCount?: number;
  skippedCount?: number;
  duplicateCount?: number;
  note?: string;
  error?: string;
};

type KnowledgeCsvImportDialogProps = {
  kind: PlatformKnowledgeCsvKind;
  labels: KnowledgeCsvImportLabels;
  open: boolean;
  onClose: () => void;
  onImported?: () => void;
};

export function KnowledgeCsvImportDialog({
  kind,
  labels,
  open,
  onClose,
  onImported,
}: KnowledgeCsvImportDialogProps) {
  const [files, setFiles] = useState<FileList | null>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<ImportResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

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
    setErrorMessage(null);
    setImportResult(null);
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
    } catch {
      setErrorMessage(labels.previewFailed);
    } finally {
      setBusy(false);
    }
  }, [buildForm, files, labels.noFiles, labels.previewFailed]);

  const runImport = useCallback(async () => {
    if (!files || files.length === 0) {
      setErrorMessage(labels.noFiles);
      return;
    }
    setBusy(true);
    setErrorMessage(null);
    try {
      const form = buildForm();
      form.set("confirm", "import_drafts");
      const res = await fetch("/api/platform-knowledge-evolution/csv-import/import", {
        method: "POST",
        body: form,
      });
      const json = (await res.json()) as ImportResponse;
      if (!res.ok) {
        setErrorMessage(labels.importFailed);
        return;
      }
      setImportResult(json);
      onImported?.();
    } catch {
      setErrorMessage(labels.importFailed);
    } finally {
      setBusy(false);
    }
  }, [buildForm, files, labels.importFailed, labels.noFiles, onImported]);

  if (!open) return null;

  const readyCount = preview?.totals?.ready ?? 0;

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
                setImportResult(null);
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
              className="rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
              onClick={() => void runPreview()}
            >
              {labels.preview}
            </button>
            <button
              type="button"
              disabled={busy || readyCount === 0}
              className="rounded-lg border border-emerald-600 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-900 outline outline-1 outline-emerald-500 disabled:opacity-50"
              onClick={() => void runImport()}
            >
              {labels.importDrafts}
            </button>
          </div>
          <p className="text-xs text-slate-500">{labels.confirmHint}</p>
        </div>

        {errorMessage ? <p className="mt-3 text-sm text-rose-700">{errorMessage}</p> : null}

        {preview?.totals ? (
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 px-3 py-2">
              {labels.files}: {preview.totals.files}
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

        {importResult ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-3 text-sm text-emerald-950">
            <p className="font-medium">{labels.importResult}</p>
            <p className="mt-1">
              {labels.saved}: {importResult.savedCount ?? 0} · {labels.failed}:{" "}
              {importResult.failedCount ?? 0} · {labels.skipped}:{" "}
              {importResult.skippedCount ?? 0} · {labels.duplicates}:{" "}
              {importResult.duplicateCount ?? 0}
            </p>
            {importResult.note ? <p className="mt-1 text-xs">{importResult.note}</p> : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
