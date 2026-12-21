"use client";

import { useMemo, useState } from "react";
import { AipifyAlert } from "@/components/partners-portal/design/AipifyAlert";
import { SalesPartnerConfirmDialog } from "@/components/app/sales-partner-commercial/SalesPartnerConfirmDialog";
import type { AcademyCourse, AcademyQuestion, AcademyStudioLabels } from "@/lib/academy-studio";

type Props = {
  course: AcademyCourse;
  labels: AcademyStudioLabels;
  surface: string;
  busy: boolean;
  onCenter: (center: unknown) => void;
  onNotice: (notice: string, tone?: "success" | "error" | "warning" | "info") => void;
};

function optionText(option: unknown): string {
  if (typeof option === "string") return option;
  if (option && typeof option === "object") {
    const row = option as Record<string, unknown>;
    if (typeof row.text === "string") return row.text;
    if (typeof row.label === "string") return row.label;
  }
  return "";
}

function emptyDraft() {
  return {
    questionId: "",
    prompt: "",
    a: "",
    b: "",
    c: "",
    d: "",
    correct: "a",
  };
}

const PAGE_SIZE = 20;

function pageRangeLabel(
  labels: AcademyStudioLabels,
  page: number,
  total: number,
): string {
  if (total < 1) return "";
  const from = page * PAGE_SIZE + 1;
  const to = Math.min(total, page * PAGE_SIZE + PAGE_SIZE);
  return (labels.pageRange ?? "{from}–{to} / {total}")
    .replace("{from}", String(from))
    .replace("{to}", String(to))
    .replace("{total}", String(total));
}

export function AcademyStudioQuestionEditor({ course, labels, surface, busy, onCenter, onNotice }: Props) {
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [editorOpen, setEditorOpen] = useState(false);
  const [baseline, setBaseline] = useState(emptyDraft);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [pendingDraft, setPendingDraft] = useState<null | { kind: "create" } | { kind: "edit"; question: AcademyQuestion } | { kind: "close" }>(
    null,
  );
  const dirty = editorOpen && JSON.stringify(draft) !== JSON.stringify(baseline);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return course.questions;
    return course.questions.filter((question) => question.prompt.toLowerCase().includes(needle));
  }, [course.questions, query]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE);

  const applyEdit = (question: AcademyQuestion) => {
    const options = question.options;
    const next = {
      questionId: question.id,
      prompt: question.prompt,
      a: optionText(options[0]),
      b: optionText(options[1]),
      c: optionText(options[2]),
      d: optionText(options[3]),
      correct: (question.correct_answer ?? "a").trim().toLowerCase() || "a",
    };
    setDraft(next);
    setBaseline(next);
    setEditorOpen(true);
  };

  const applyCreate = () => {
    const next = emptyDraft();
    setDraft(next);
    setBaseline(next);
    setEditorOpen(true);
  };

  const startEdit = (question: AcademyQuestion) => {
    if (dirty) {
      setPendingDraft({ kind: "edit", question });
      return;
    }
    applyEdit(question);
  };

  const startCreate = () => {
    if (dirty) {
      setPendingDraft({ kind: "create" });
      return;
    }
    applyCreate();
  };

  const post = async (payload: Record<string, unknown>) => {
    setSaving(true);
    try {
      const res = await fetch("/api/academy-studio/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ surface, course_id: course.id, ...payload }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; center?: unknown };
      if (!res.ok) {
        onNotice(
          data.error === "questions_unavailable"
            ? labels.questionsUnavailable ?? labels.saveFailed ?? labels.youDecide
            : labels.saveFailed ?? labels.youDecide,
          "error",
        );
        return false;
      }
      if (data.center) onCenter(data.center);
      return true;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,420px)]">
      <div className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">{labels.bankSizeLabel ?? labels.sections.assessments}</h3>
            <p className="mt-1 text-sm text-gray-700">
              {labels.bankSizeLabel}: {course.questions.length}
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-medium text-white"
            onClick={startCreate}
          >
            + {labels.addQuestion ?? labels.addChapter}
          </button>
        </div>
        <label className="flex flex-col gap-1 text-sm text-gray-700">
          <span>{labels.searchQuestions ?? labels.searchCourses}</span>
          <input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
            placeholder={labels.searchQuestions ?? labels.searchCourses}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        </label>
        {filtered.length === 0 ? (
          <p className="text-sm text-gray-600">{labels.questionsEmpty ?? labels.emptyState}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-100 text-xs uppercase tracking-wide text-gray-500">
                  <th className="px-2 py-2">#</th>
                  <th className="px-2 py-2">{labels.questionPrompt ?? labels.table.title}</th>
                  <th className="px-2 py-2">{labels.table.actions}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((question, index) => (
                  <tr key={question.id} className="border-b border-gray-50">
                    <td className="px-2 py-2 text-gray-500">{page * PAGE_SIZE + index + 1}</td>
                    <td className="px-2 py-2 text-gray-900">{question.prompt}</td>
                    <td className="px-2 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="text-xs font-medium text-indigo-700"
                          onClick={() => startEdit(question)}
                        >
                          {labels.editQuestion ?? labels.editCourse}
                        </button>
                        {course.certification_required && course.status === "published" ? null : (
                          <button
                            type="button"
                            disabled={busy || saving}
                            className="text-xs font-medium text-amber-800 disabled:opacity-50"
                            onClick={() => setRemoveId(question.id)}
                          >
                            {labels.removeQuestion ?? labels.archiveCourse}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {filtered.length > 0 ? (
          <p className="text-xs text-gray-600">{pageRangeLabel(labels, page, filtered.length)}</p>
        ) : null}
        {filtered.length > PAGE_SIZE ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={page === 0}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs disabled:opacity-50"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              {labels.previousPage ?? labels.back}
            </button>
            <button
              type="button"
              disabled={page + 1 >= pageCount}
              className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs disabled:opacity-50"
              onClick={() => setPage((current) => current + 1)}
            >
              {labels.nextPage ?? labels.table.actions}
            </button>
          </div>
        ) : null}
      </div>
      {editorOpen ? (
        <div className="space-y-2 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-900">
            {draft.questionId ? labels.editQuestion ?? labels.questionPrompt : labels.addQuestion ?? labels.questionPrompt}
          </h3>
          <label className="flex flex-col gap-1 text-sm text-gray-700">
            <span>{labels.questionPrompt}</span>
            <input
              value={draft.prompt}
              onChange={(event) => setDraft((prev) => ({ ...prev, prompt: event.target.value }))}
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
            />
          </label>
          {(["a", "b", "c", "d"] as const).map((letter) => (
            <label key={letter} className="flex flex-col gap-1 text-sm text-gray-700">
              <span>
                {labels.questionOption} {letter.toUpperCase()}
              </span>
              <input
                value={draft[letter]}
                onChange={(event) => setDraft((prev) => ({ ...prev, [letter]: event.target.value }))}
                className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              />
            </label>
          ))}
          <fieldset className="space-y-1">
            <legend className="text-sm text-gray-700">{labels.questionCorrectAnswer}</legend>
            {(["a", "b", "c", "d"] as const).map((letter) => (
              <label key={letter} className="flex items-center gap-2 text-sm text-gray-800">
                <input
                  type="radio"
                  name={`correct-${course.id}`}
                  checked={draft.correct === letter}
                  onChange={() => setDraft((prev) => ({ ...prev, correct: letter }))}
                />
                {letter.toUpperCase()}
              </label>
            ))}
          </fieldset>
          {!draft.prompt.trim() ? (
            <AipifyAlert tone="warning">{labels.questionPromptRequired ?? labels.questionPrompt}</AipifyAlert>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy || saving || !draft.prompt.trim()}
              className="rounded-lg bg-[#7C3AED] px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
              onClick={() => {
                const options = [
                  { id: "a", text: draft.a },
                  { id: "b", text: draft.b },
                  { id: "c", text: draft.c },
                  { id: "d", text: draft.d },
                ].filter((option) => option.text.trim());
                void post({
                  action: "upsert",
                  question_id: draft.questionId || undefined,
                  prompt: draft.prompt,
                  options,
                  correct_answer: draft.correct,
                }).then((ok) => {
                  if (!ok) return;
                  setDraft(emptyDraft());
                  setBaseline(emptyDraft());
                  setEditorOpen(false);
                  onNotice(labels.questionSaved ?? labels.saved ?? labels.youDecide, "success");
                });
              }}
            >
              {draft.questionId ? labels.saveQuestion ?? labels.saveChapter : labels.addQuestion}
            </button>
            <button
              type="button"
              className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
              onClick={() => {
                if (dirty) {
                  setPendingDraft({ kind: "close" });
                  return;
                }
                setDraft(emptyDraft());
                setBaseline(emptyDraft());
                setEditorOpen(false);
              }}
            >
              {labels.cancelEdit ?? labels.back}
            </button>
          </div>
        </div>
      ) : null}
      <SalesPartnerConfirmDialog
        open={Boolean(pendingDraft)}
        title={labels.unsavedChangesTitle ?? labels.unsavedChangesConfirm ?? labels.youDecide}
        body={labels.unsavedChangesConfirm ?? labels.youDecide}
        confirmLabel={labels.leaveWithoutSaving ?? labels.cancelEdit ?? labels.back}
        cancelLabel={labels.keepEditing ?? labels.cancelEdit ?? labels.back}
        onCancel={() => setPendingDraft(null)}
        onConfirm={() => {
          const next = pendingDraft;
          setPendingDraft(null);
          if (!next) return;
          if (next.kind === "create") applyCreate();
          else if (next.kind === "edit") applyEdit(next.question);
          else {
            setDraft(emptyDraft());
            setBaseline(emptyDraft());
            setEditorOpen(false);
          }
        }}
      />
      <SalesPartnerConfirmDialog
        open={Boolean(removeId)}
        title={labels.removeQuestion ?? labels.archiveCourse ?? labels.table.actions}
        body={labels.removeQuestionConfirm ?? labels.removeChapterConfirm ?? labels.youDecide}
        confirmLabel={labels.removeQuestion ?? labels.archiveCourse ?? labels.table.actions}
        cancelLabel={labels.cancelEdit ?? labels.back}
        busy={saving}
        onCancel={() => setRemoveId(null)}
        onConfirm={() => {
          const questionId = removeId;
          setRemoveId(null);
          if (!questionId) return;
          void post({ action: "delete", question_id: questionId }).then((ok) => {
            if (ok) onNotice(labels.questionRemoved ?? labels.saved ?? labels.youDecide, "success");
          });
        }}
      />
    </div>
  );
}
