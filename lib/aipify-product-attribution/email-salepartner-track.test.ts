import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  AIPIFY_EMAIL_SALEPARTNER_ALIAS_PATH,
  AIPIFY_EMAIL_SALEPARTNER_DESTINATION,
  AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH,
  AIPIFY_EMAIL_SALEPARTNER_TRACK_URL,
} from "./email-system-footer";

assert.equal(AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH, "/r/email-salepartner");
assert.equal(AIPIFY_EMAIL_SALEPARTNER_ALIAS_PATH, "/email-salepartner");
assert.equal(AIPIFY_EMAIL_SALEPARTNER_TRACK_URL, "https://aipify.ai/r/email-salepartner");
assert.equal(AIPIFY_EMAIL_SALEPARTNER_DESTINATION, "https://aipify.ai/growth-partners#apply");
assert.ok(AIPIFY_EMAIL_SALEPARTNER_DESTINATION.includes("#apply"));
assert.ok(!AIPIFY_EMAIL_SALEPARTNER_TRACK_URL.includes("?"));
assert.doesNotMatch(AIPIFY_EMAIL_SALEPARTNER_TRACK_URL, /email=|tenant=|user=/i);

const root = process.cwd();
const canonical = readFileSync(join(root, "app/r/email-salepartner/route.ts"), "utf8");
const alias = readFileSync(join(root, "app/email-salepartner/route.ts"), "utf8");
assert.match(canonical, /AIPIFY_EMAIL_SALEPARTNER_DESTINATION/);
assert.match(canonical, /NextResponse\.redirect/);
assert.doesNotMatch(canonical, /searchParams/);
assert.match(alias, /AIPIFY_EMAIL_SALEPARTNER_TRACK_PATH/);
assert.doesNotMatch(alias, /growth-partners/);

console.log("email-salepartner-track.test.ts: ok");
