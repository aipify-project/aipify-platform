import assert from "node:assert/strict";
import test from "node:test";
import { developerLowConfidenceNote } from "./developer-guidance";

test("developer low-confidence note follows the requested locale and stays empty when copy is missing", () => {
  assert.match(developerLowConfidenceNote("en"), /Developer Portal/);
  assert.match(developerLowConfidenceNote("nb-NO"), /Utviklerportalen/);
  assert.match(developerLowConfidenceNote("sv"), /Utvecklarportalen/);
  assert.equal(developerLowConfidenceNote("fr"), "");
  assert.equal(developerLowConfidenceNote(""), "");
});
