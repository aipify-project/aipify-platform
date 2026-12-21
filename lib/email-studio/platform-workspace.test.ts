import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  advancePlatformEmailStudioApproval,
  applyKompisToPlatformSession,
  listPlatformEmailStudioLibrary,
  openPlatformEmailStudioSession,
  previewPlatformEmailStudioSession,
  resetPlatformEmailStudioToOriginal,
} from "./platform-workspace";

const library = listPlatformEmailStudioLibrary();
assert.ok(library.length > 0);

const opened = openPlatformEmailStudioSession({
  templateKey: library[0]!.templateKey,
  locale: "en",
});
assert.ok(!("ok" in opened && (opened as { ok: false }).ok === false));
let session = opened as Exclude<typeof opened, { ok: false }>;

session = applyKompisToPlatformSession(session, { action: "shorter", field: "body" });
const preview = previewPlatformEmailStudioSession(session);
assert.equal(preview.ok, true);
if (preview.ok) assert.ok(preview.html.length > 0);
assert.equal(preview.transportDisarmed, true);

const reviewed = advancePlatformEmailStudioApproval(session, "reviewed");
assert.equal(reviewed.ok, true);
session = resetPlatformEmailStudioToOriginal(session);
assert.equal(session.approvalState, "original");

const german = openPlatformEmailStudioSession({
  templateKey: library[0]!.templateKey,
  locale: "de",
});
assert.ok(!("ok" in german && (german as { ok: false }).ok === false));
assert.equal((german as Exclude<typeof german, { ok: false }>).locale, "de");

const missingLocale = openPlatformEmailStudioSession({
  templateKey: library[0]!.templateKey,
});
assert.ok(!("ok" in missingLocale && (missingLocale as { ok: false }).ok === false));
assert.equal((missingLocale as Exclude<typeof missingLocale, { ok: false }>).locale, "");

const platformEmailStudio = readFileSync(
  join(process.cwd(), "components/platform/communications/PlatformEmailStudioWorkspace.tsx"),
  "utf8",
);
assert.doesNotMatch(platformEmailStudio, /locale === "no"/);
assert.match(platformEmailStudio, /variant\.locale === session\.locale/);

console.log("email-studio/platform-workspace.test.ts: ok");
