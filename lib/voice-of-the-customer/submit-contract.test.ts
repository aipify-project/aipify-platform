import assert from "node:assert/strict";
import {
  mapVocSubmitError,
  parseVocSubmitBody,
  sanitizeFeedbackPageUrl,
} from "./submit-contract";

assert.equal(sanitizeFeedbackPageUrl("/app/settings?token=abc"), "/app/settings");
assert.equal(sanitizeFeedbackPageUrl("https://app.aipify.ai/app/home#x"), "/app/home");
assert.equal(sanitizeFeedbackPageUrl("/app/path/with/secret/key"), "");
assert.equal(sanitizeFeedbackPageUrl("not-a-path"), "");

{
  const bad = parseVocSubmitBody({
    feedback_type: "bug_report",
    title: "Broken send",
    description: "",
    priority: "medium",
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.error, "empty_description");
}

{
  const ok = parseVocSubmitBody({
    feedback_type: "bug_report",
    title: "Broken send",
    description: "Modal fills but does not persist.",
    priority: "medium",
    wants_response: true,
    page_url: "/app/home?session=1",
    browser_info: "Mozilla/5.0",
    device_type: "desktop",
  });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.payload.page_url, "/app/home");
    assert.equal(ok.payload.wants_response, true);
  }
}

assert.equal(mapVocSubmitError("violates foreign key constraint"), "unavailable");
assert.equal(mapVocSubmitError("Not authorized"), "forbidden");
assert.equal(mapVocSubmitError("ready_candidate required"), "workspace_unavailable");

console.log("submit-contract.test.ts: ok");
