import assert from "node:assert/strict";
import { test } from "node:test";
import {
  debtHash, missingKeys, parseBaseline, readCatalog, serializeBaseline, validateRelease,
  type Catalogs, type Scope,
} from "./app-i18n-release-core";

const file = "customer-app/test.json";
const scope: Scope = { namespaces: [], shared: {}, brandKeys: {} };
const catalogs = (en: Record<string, string>, no: Record<string, string>): Catalogs =>
  new Map([[`en/${file}`, new Map(Object.entries(en))], [`no/${file}`, new Map(Object.entries(no))]]);
const fixture = (keys: string[], translated: string[]) =>
  catalogs(Object.fromEntries(keys.map(key => [key, `English ${key}`])),
    Object.fromEntries(translated.map(key => [key, `Norsk ${key}`])));
const compare = (previous: Catalogs, current: Catalogs, touched = scope, recorded = missingKeys(current)) =>
  validateRelease(current, previous, missingKeys(previous), recorded, touched).errors;

test("known untouched debt passes and a resolved entry must leave its baseline", () => {
  const previous = fixture(["one", "two"], ["one"]);
  assert.deepEqual(compare(previous, previous), []);
  const current = fixture(["one", "two"], ["one", "two"]);
  assert.deepEqual(compare(previous, current), []);
  assert.match(compare(previous, current, scope, missingKeys(previous)).join("\n"), /Remove resolved/);
});

test("new debt fails even when the total falls", () => {
  const previous = fixture(["one", "two", "three"], ["one"]);
  const current = fixture(["one", "two", "three"], ["two", "three"]);
  assert.match(compare(previous, current).join("\n"), /New missing key.*one/);
});

test("a ratcheted key cannot return", () => {
  const historical = fixture(["one"], []);
  const ratcheted = fixture(["one"], ["one"]);
  assert.match(compare(ratcheted, historical).join("\n"), /New missing key.*one/);
  assert.match(compare(ratcheted, historical).join("\n"), /Baseline expansion/);
});

test("deleting an English source key as well as both translations fails", () => {
  const previous = fixture(["one", "two"], ["one", "two"]);
  assert.match(compare(previous, fixture(["one"], ["one"])).join("\n"), /Removed dictionary key.*two/);
});

test("an obsolete locale leaf may become the English nested object", () => {
  const nested = (en: Record<string, unknown>, no: Record<string, unknown>): Catalogs =>
    new Map([
      [`en/${file}`, new Map(Object.entries(en).flatMap(([key, value]) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.entries(value as Record<string, string>).map(([child, text]) => [`${key}.${child}`, text])
          : [[key, value]]))],
      [`no/${file}`, new Map(Object.entries(no).flatMap(([key, value]) =>
        value && typeof value === "object" && !Array.isArray(value)
          ? Object.entries(value as Record<string, string>).map(([child, text]) => [`${key}.${child}`, text])
          : [[key, value]]))],
    ]);
  const previous = nested({ inviteTeam: { title: "Invite team" } }, { inviteTeam: "Invite additional team members." });
  const current = nested({ inviteTeam: { title: "Invite team" } }, { inviteTeam: { title: "Inviter teamet" } });
  assert.deepEqual(compare(previous, current), []);
  const incomplete = nested({ inviteTeam: { title: "Invite team" } }, { inviteTeam: { title: "Inviter teamet" } });
  incomplete.get(`no/${file}`)!.delete("inviteTeam.title");
  assert.match(compare(previous, incomplete).join("\n"), /New missing key|Removed dictionary key/);
});

test("missing locale or split fails", () => {
  const previous = fixture(["one"], ["one"]);
  const current = new Map(previous);
  current.delete(`no/${file}`);
  assert.match(compare(previous, current).join("\n"), /Removed dictionary/);
});

test("placeholder substitutions, extra and malformed tokens fail", () => {
  const previous = catalogs({ price: "{amount} per month" }, { price: "{amount} per måned" });
  for (const text of ["{total} per måned", "{amount} {amount} per måned", "{{amount} per måned"]) {
    const current = catalogs({ price: "{amount} per month" }, { price: text });
    assert.match(compare(previous, current).join("\n"), /Invalid placeholders/);
  }
});

test("touched namespace and shared key reject even recorded debt", () => {
  const previous = fixture(["one", "two"], ["one"]);
  assert.match(compare(previous, previous, { ...scope, namespaces: [file] }).join("\n"), /Incomplete touched translation/);
  assert.match(compare(previous, previous, { ...scope, shared: { [file]: ["two"] } }).join("\n"), /Incomplete touched translation/);
  const edited = catalogs({ one: "English edited", two: "English two" }, { one: "Norsk one" });
  assert.match(compare(previous, edited).join("\n"), /Incomplete touched translation/);
});

test("empty translations and added English copies fail", () => {
  const previous = fixture(["one"], ["one"]);
  for (const value of ["", "English one"]) {
    const current = catalogs({ one: "English one" }, { one: value });
    assert.match(compare(previous, current).join("\n"), /Incomplete touched translation|English copy/);
  }
});

test("baseline metadata, shape, canonical form and malformed catalogs fail closed", () => {
  const missing = missingKeys(fixture(["one"], []));
  const source = "a".repeat(40);
  const hash = debtHash(missing);
  const canonical = serializeBaseline(missing, source, hash);
  assert.deepEqual(parseBaseline(canonical, source, hash, ["en", "no"], [file]), missing);
  assert.throws(() => parseBaseline(canonical, source, "b".repeat(64), ["en", "no"], [file]), /metadata/);
  assert.throws(() => parseBaseline(canonical.trim(), source, hash, ["en", "no"], [file]), /canonical/);
  assert.throws(() => parseBaseline(canonical, source, hash, ["en"], [file]), /locale/);
  assert.throws(() => readCatalog("{", file), SyntaxError);
  assert.throws(() => readCatalog('{"one":1,"one":2}', file), /duplicate JSON key/);
  assert.throws(() => readCatalog('{"one.two":1,"one":{"two":2}}', file), /duplicate flattened/);
});
