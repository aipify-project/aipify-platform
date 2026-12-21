import assert from "node:assert/strict";
import test from "node:test";
import { planCourseTranslation, collectCourseTranslationUnits } from "./course-translation";
import type { AcademyCourse } from "./types";

const course: AcademyCourse = {
  id: "course-1",
  title: "Kompis Web grunnkurs",
  description: "Lær hvordan Kompis Web hjelper besøkende.",
  audience: "growth_partners",
  difficulty: "beginner",
  language: "no",
  estimated_duration_minutes: 40,
  certification_required: true,
  renewal_period_days: 365,
  passing_threshold: 75,
  status: "draft",
  workflow_step: "define_audience",
  objective: "Selgeren kan forklare Kompis Web ærlig.",
  outline: [],
  content_types: [],
  ai_generation_notes: {},
  video_production_meta: {},
  published_at: null,
  modules: [
    {
      id: "mod-1",
      module_order: 1,
      module_type: "reading",
      title: "Hva Kompis Web gjør",
      content: {
        body: "Kompis Web svarer besøkende fra godkjent kunnskap.",
        image_url: "https://customer.example/hero.png",
      },
      estimated_minutes: 10,
    },
  ],
  questions: [
    {
      id: "q-1",
      question_type: "multiple_choice",
      prompt: "Hvem hjelper Kompis Web?",
      options: [
        { label: "Besøkende på nettstedet", is_correct: true },
        { label: "Bare plattformadministratorer" },
      ],
      difficulty_score: 40,
    },
  ],
  created_at: "2026-12-21T00:00:00Z",
  updated_at: "2026-12-21T00:00:00Z",
};

test("course translation plan keeps one course identity and blocks paid auto-publish", () => {
  const plan = planCourseTranslation({
    course,
    targetLocales: ["en", "de", "no"],
  });
  assert.equal(plan.courseId, "course-1");
  assert.equal(plan.sourceLocale, "no");
  assert.deepEqual(plan.targetLocales, ["en"]);
  assert.equal(plan.autoPublish, false);
  assert.equal(plan.paidCallsAllowed, false);
  assert.equal(plan.paidExecutionBlocked, true);
  assert.equal(plan.examAnswerKeysIncluded, false);
  assert.ok(plan.unitCount > 0);
  assert.equal(plan.translationStatus, "dry_run");
});

test("activated metadata target becomes selectable without translating unpublished content silently", () => {
  const plan = planCourseTranslation({
    course,
    targetLocales: ["de"],
    localeOptions: {
      metadataLocales: [
        {
          id: "de",
          displayName: "German",
          nativeName: "Deutsch",
          status: "published",
          customerActive: true,
        },
      ],
    },
  });
  assert.deepEqual(plan.targetLocales, ["de"]);
  assert.deepEqual(plan.unpublishedLocales, ["de"]);
});

test("translation units skip URLs and never include answer-key fields as source text", () => {
  const units = collectCourseTranslationUnits({ course, sourceLocale: "no" });
  const hashes = units.map((unit) => unit.source.sourceHash).join("\n");
  assert.match(hashes, /Kompis Web grunnkurs/);
  assert.doesNotMatch(hashes, /https:\/\/customer\.example/);
  assert.doesNotMatch(hashes, /is_correct/);
});
