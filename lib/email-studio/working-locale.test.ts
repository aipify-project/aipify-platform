import assert from "node:assert/strict";
import { resolveEmailStudioWorkingLocale } from "./working-locale";

assert.equal(resolveEmailStudioWorkingLocale("nb-NO", "en"), "no");
assert.equal(resolveEmailStudioWorkingLocale("en-US", "no"), "en");
assert.equal(resolveEmailStudioWorkingLocale("", "sv"), "sv");
assert.equal(resolveEmailStudioWorkingLocale("fi", "en"), null);
assert.equal(resolveEmailStudioWorkingLocale("fi-FI", "en"), null);
assert.equal(resolveEmailStudioWorkingLocale("english", "en"), null);
assert.equal(resolveEmailStudioWorkingLocale("  ", ""), null);
console.log("email-studio working-locale pass");
