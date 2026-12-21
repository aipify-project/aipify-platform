import assert from "node:assert/strict";
import test from "node:test";
import {
  academyStudioMediaAbsoluteUrl,
  academyStudioMediaCourseId,
  academyStudioMediaObjectPath,
  parseAcademyStudioMediaObject,
} from "./studio-media";

const courseId = "11111111-1111-4111-8111-111111111111";

test("studio media paths stay course-bound and reject traversal", () => {
  const path = academyStudioMediaObjectPath(courseId, "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", "webp");
  assert.equal(parseAcademyStudioMediaObject(path), path);
  assert.equal(academyStudioMediaCourseId(path), courseId);
  assert.equal(parseAcademyStudioMediaObject("../secret.webp"), null);
  assert.equal(parseAcademyStudioMediaObject(`courses/${courseId}/../x.webp`), null);
  assert.equal(
    academyStudioMediaAbsoluteUrl("https://app.aipify.ai", path),
    `https://app.aipify.ai/api/academy-studio/media?object=${encodeURIComponent(path)}`,
  );
});
