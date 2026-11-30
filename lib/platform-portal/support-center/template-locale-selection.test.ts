import assert from "node:assert/strict";
import {
  fallbackActiveSupportTemplate,
  findActiveSupportTemplate,
  parseSupportTemplateOptionValue,
  supportTemplateOptionValue,
} from "./template-locale-selection";

const rows = [
  { id: "help_with_logging_in", locale: "en", active: true, archived: false, body: "en-active" },
  { id: "help_with_logging_in", locale: "no", active: false, archived: true, body: "no-archived" },
  { id: "help_with_logging_in", locale: "sv", active: true, archived: false, body: "sv-active" },
];

assert.equal(
  supportTemplateOptionValue("help_with_logging_in", "sv"),
  "help_with_logging_in::sv",
);
assert.deepEqual(parseSupportTemplateOptionValue("help_with_logging_in::sv"), {
  id: "help_with_logging_in",
  locale: "sv",
});
assert.equal(parseSupportTemplateOptionValue("help_with_logging_in"), null);

const exact = findActiveSupportTemplate(rows, "help_with_logging_in", "sv");
assert.equal(exact?.body, "sv-active");
assert.equal(findActiveSupportTemplate(rows, "help_with_logging_in", "no"), null);

assert.equal(
  fallbackActiveSupportTemplate(rows, "help_with_logging_in", "sv")?.body,
  "sv-active",
);
assert.equal(
  fallbackActiveSupportTemplate(rows, "help_with_logging_in", "no")?.body,
  "en-active",
);
assert.equal(
  fallbackActiveSupportTemplate(rows, "help_with_logging_in", null)?.body,
  "en-active",
);
