import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("Studio overview keeps compact rows, labeled filters, and status badges", () => {
  const overview = read("components/academy-studio/AcademyStudioCourseOverview.tsx");
  assert.match(overview, /AipifyStatusBadge/);
  assert.match(overview, /filterSearch/);
  assert.match(overview, /pageRange/);
  assert.match(overview, /openCourse/);
  assert.match(overview, /h-16 w-28/);
});

test("Studio details keep dedicated course-image save and two-column desktop layout", () => {
  const workspace = read("components/academy-studio/AcademyStudioCourseWorkspace.tsx");
  const cover = read("components/academy-studio/AcademyStudioCoverEditor.tsx");
  assert.match(workspace, /lg:grid-cols-\[minmax\(0,1fr\)_minmax\(280px,420px\)\]/);
  assert.match(workspace, /saveCourseDetails/);
  assert.match(workspace, /saveExamRules/);
  assert.match(cover, /courseCoverSave/);
  assert.match(cover, /coverStoragePending/);
  assert.match(cover, /coverUploadingProgress/);
  assert.match(cover, /coverUploadTooLarge/);
  assert.match(cover, /XMLHttpRequest/);
  assert.match(cover, /aspect-video/);
});

test("Studio chapters auto-select and use accessible icon actions", () => {
  const editor = read("components/academy-studio/AcademyStudioModuleEditor.tsx");
  assert.match(editor, /createFirstChapter/);
  assert.match(editor, /moveChapterUpAria/);
  assert.match(editor, /removeChapterAria/);
  assert.match(editor, /module_id: draft.moduleId/);
});

test("Studio question bank paginates filtered rows and opens a focused editor", () => {
  const editor = read("components/academy-studio/AcademyStudioQuestionEditor.tsx");
  assert.match(editor, /pageRange/);
  assert.match(editor, /PAGE_SIZE = 20/);
  assert.match(editor, /correct_answer: draft.correct/);
  assert.doesNotMatch(editor, /bg-gray-50 p-4/);
});

test("Studio exam keeps unconfigured counts and does not hardcode 20 or 80", () => {
  const workspace = read("components/academy-studio/AcademyStudioCourseWorkspace.tsx");
  assert.match(workspace, /examCountNotConfigured/);
  assert.match(workspace, /academyLegacyIssuedDrawCount/);
  assert.match(workspace, /requireBank: true/);
  assert.doesNotMatch(workspace, /questionCount.*"20"/);
  assert.doesNotMatch(workspace, /passMark.*"80"/);
});

test("Studio language workspace uses GLC metadata and honest translation status", () => {
  const workspace = read("components/academy-studio/AcademyStudioCourseWorkspace.tsx");
  const panel = read("components/academy-studio/AcademyStudioPanel.tsx");
  assert.match(panel, /payload.locales/);
  assert.match(workspace, /languageStatusNotTranslated/);
  assert.match(workspace, /languageCatalogFallback/);
  assert.match(workspace, /flagSrc/);
  assert.match(workspace, /paid_translation_allowed|\/api\/academy-studio\/translate/);
  assert.match(workspace, /translationPaidClosed/);
  assert.match(workspace, /"translate"/);
});
