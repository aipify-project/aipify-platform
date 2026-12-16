import assert from "node:assert/strict";
import {
  PLATFORM_EMAIL_STUDIO_DRAFT_STORE_VERSION,
  previewPlatformEmailStudioDraft,
} from "./platform-draft-store";
import { listPlatformEmailStudioLibrary, openPlatformEmailStudioSession } from "./platform-workspace";

assert.equal(PLATFORM_EMAIL_STUDIO_DRAFT_STORE_VERSION, "1.1.0");

const library = listPlatformEmailStudioLibrary();
assert.ok(library.length >= 1);
const first = library[0]!;
const opened = openPlatformEmailStudioSession({
  templateKey: first.templateKey,
  locale: "en",
});
assert.ok(!("ok" in opened && opened.ok === false));
const session = opened as Exclude<typeof opened, { ok: false }>;
const preview = previewPlatformEmailStudioDraft(session.working);
assert.equal(typeof preview.footerLocked, "boolean");

console.log("email-studio/platform-draft-store.test.ts: ok");
