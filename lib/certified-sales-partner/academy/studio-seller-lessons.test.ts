import assert from "node:assert/strict";
import test from "node:test";
import { lessonsFromStudioModules } from "./studio-seller-lessons";

test("Studio modules with lesson ids become seller lessons", () => {
  const lessons = lessonsFromStudioModules({
    productId: "kompis_web",
    modules: [
      {
        module_order: 1,
        title: "What is Kompis Web?",
        content: {
          lesson_id: "lesson_01",
          body: "English body",
          titles: { en: "What is Kompis Web?", no: "Hva er Kompis Web?" },
          bodies: { en: "English body", no: "Norsk tekst" },
        },
      },
    ],
  });
  assert.equal(lessons?.length, 1);
  assert.equal(lessons?.[0]?.id, "lesson_01");
  assert.equal(lessons?.[0]?.title.no, "Hva er Kompis Web?");
  assert.equal(lessons?.[0]?.body[0]?.no, "Norsk tekst");
});

test("Studio modules without lesson ids stay unavailable", () => {
  const lessons = lessonsFromStudioModules({
    productId: "sales_partner",
    modules: [{ module_order: 1, title: "Draft", content: { body: "Text" } }],
  });
  assert.equal(lessons, null);
});
