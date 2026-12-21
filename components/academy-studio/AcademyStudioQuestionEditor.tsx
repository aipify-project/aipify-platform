"use client";

import { useState } from "react";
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

export function AcademyStudioQuestionEditor({ course, labels, surface, busy, onCenter, onNotice }: Props) {
  const [draft, setDraft] = useState(emptyDraft);
  const [saving, setSaving] = useState(false);

  const startEdit = (question: AcademyQuestion) => {
    const options = question.options;
    setDraft({
      questionId: question.id,
      prompt: question.prompt,
      a: optionText(options[0]),
      b: optionText(options[1]),
      c: optionText(options[2]),
      d: optionText(options[3]),
      correct: (question.correct_answer ?? "a").trim().toLowerCase() || "a",
    });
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
    <div className="mt-4 space-y-3 border-t border-gray-100 pt-3">
      <h3 className="text-sm font-medium text-gray-900">{labels.bankSizeLabel ?? labels.sections.assessments}</h3>
      {course.questions.length === 0 ? (
        <p className="text-xs text-gray-600">{labels.questionsEmpty ?? labels.emptyState}</p>
      ) : (
        <ol className="space-y-2">
          {course.questions.map((question, index) => (
            <li key={question.id} className="rounded-lg border border-gray-100 px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-gray-800">
                  {index + 1}. {question.prompt}
                </span>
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
                      onClick={() => {
                        void post({ action: "delete", question_id: question.id }).then((ok) => {
                          if (ok) onNotice(labels.questionRemoved ?? labels.saved ?? labels.youDecide, "success");
                        });
                      }}
                    >
                      {labels.removeQuestion ?? labels.archiveCourse}
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
      <div className="grid gap-2">
        <input
          value={draft.prompt}
          onChange={(event) => setDraft((prev) => ({ ...prev, prompt: event.target.value }))}
          placeholder={labels.questionPrompt ?? labels.bankSizeLabel}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
        />
        {(["a", "b", "c", "d"] as const).map((letter) => (
          <input
            key={letter}
            value={draft[letter]}
            onChange={(event) => setDraft((prev) => ({ ...prev, [letter]: event.target.value }))}
            placeholder={`${labels.questionOption ?? labels.bankSizeLabel} ${letter.toUpperCase()}`}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm"
          />
        ))}
        <label className="text-xs text-gray-600">
          {labels.questionCorrectAnswer ?? labels.passMarkLabel}
          <select
            value={draft.correct}
            onChange={(event) => setDraft((prev) => ({ ...prev, correct: event.target.value }))}
            className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm"
          >
            <option value="a">A</option>
            <option value="b">B</option>
            <option value="c">C</option>
            <option value="d">D</option>
          </select>
        </label>
        <button
          type="button"
          disabled={busy || saving || !draft.prompt.trim()}
          className="rounded-lg bg-[#7C3AED] px-3 py-2 text-xs font-medium text-white disabled:opacity-50"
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
              onNotice(labels.questionSaved ?? labels.saved ?? labels.youDecide, "success");
            });
          }}
        >
          {draft.questionId
            ? labels.saveQuestion ?? labels.saveChapter ?? labels.editCourse
            : labels.addQuestion ?? labels.addChapter ?? labels.editCourse}
        </button>
      </div>
    </div>
  );
}
