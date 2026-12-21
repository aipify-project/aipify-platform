import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");

test("Studio chapter editor uploads through the authorized media route", () => {
  const editor = read("components/academy-studio/AcademyStudioModuleEditor.tsx");
  assert.match(editor, /\/api\/academy-studio\/media\/upload/);
  assert.doesNotMatch(editor, /FileReader|data:image/);
});

test("Studio media routes authorize course access and fail closed without storage", () => {
  const upload = read("app/api/academy-studio/media/upload/route.ts");
  const readRoute = read("app/api/academy-studio/media/route.ts");
  assert.match(upload, /callerCanWriteAcademyStudioCourse/);
  assert.match(upload, /upload_unavailable/);
  assert.match(readRoute, /callerCanReadAcademyStudioCourse/);
  assert.match(readRoute, /createSignedUrl/);
});

test("protected studio media SQL creates a private raster bucket only", () => {
  const sql = read("supabase/candidates/20261221060000_academy_studio_media_storage_v1.sql");
  assert.match(sql, /academy-studio-media/);
  assert.match(sql, /public = false|false,/);
  assert.match(sql, /image\/png/);
  assert.doesNotMatch(sql, /image\/svg/);
});
