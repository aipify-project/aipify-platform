import { createHash } from "node:crypto";
import ts from "typescript";

export type Catalogs = Map<string, Map<string, unknown>>;
export type Missing = [locale: string, file: string, key: string];
type Group = [file: string, locales: string[], keys: string[]];

export type Baseline = {
  version: 1;
  sourceCommit: string;
  sourceHash: string;
  groups: Group[];
};

export type Scope = {
  namespaces: string[];
  shared: Record<string, string[]>;
  brandKeys: Record<string, string>;
};

export function readCatalog(data: string, file: string): Map<string, unknown> {
  const parsed: unknown = JSON.parse(data);
  const syntax = ts.parseJsonText(file, data);
  const values = new Map<string, unknown>();
  const visit = (node: ts.Node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const names = new Set<string>();
      for (const property of node.properties) {
        if (!ts.isPropertyAssignment(property) || !ts.isStringLiteral(property.name)) continue;
        const name = property.name.text;
        if (names.has(name)) throw new Error(`${file}: duplicate JSON key ${name}`);
        names.add(name);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(syntax);
  const flatten = (obj: Record<string, unknown>, prefix: string) => {
    for (const [key, value] of Object.entries(obj)) {
      const name = prefix + key;
      if (value && typeof value === "object" && !Array.isArray(value)) {
        flatten(value as Record<string, unknown>, name + ".");
      } else {
        if (values.has(name)) throw new Error(`${file}: duplicate flattened key ${name}`);
        values.set(name, value);
      }
    }
  };
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${file}: expected a JSON dictionary`);
  }
  flatten(parsed as Record<string, unknown>, "");
  return values;
}

export function missingKeys(catalogs: Catalogs): Set<string> {
  const missing = new Set<string>();
  for (const [path, keys] of catalogs) {
    const slash = path.indexOf("/");
    const locale = path.slice(0, slash);
    const file = path.slice(slash + 1);
    if (locale === "en") continue;
    for (const key of catalogs.get(`en/${file}`)!.keys()) {
      if (!keys.has(key)) missing.add(JSON.stringify([locale, file, key]));
    }
  }
  return missing;
}

export function debtHash(missing: Set<string>): string {
  return createHash("sha256").update([...missing].sort().join("\n")).digest("hex");
}

export function serializeBaseline(missing: Set<string>, sourceCommit: string, sourceHash: string): string {
  const localesByKey = new Map<string, string[]>();
  for (const identity of [...missing].sort()) {
    const [locale, file, key] = JSON.parse(identity) as Missing;
    const id = JSON.stringify([file, key]);
    const locales = localesByKey.get(id) ?? [];
    locales.push(locale);
    localesByKey.set(id, locales);
  }
  const grouped = new Map<string, Group>();
  for (const [id, locales] of localesByKey) {
    const [file, key] = JSON.parse(id) as [string, string];
    const groupId = JSON.stringify([file, locales]);
    const group = grouped.get(groupId) ?? [file, locales, []];
    group[2].push(key);
    grouped.set(groupId, group);
  }
  const rows = [...grouped].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([, [file, locales, keys]]) =>
    `    [${JSON.stringify(file)}, ${JSON.stringify(locales)}, [\n${keys.sort().map(key => `      ${JSON.stringify(key)}`).join(",\n")}\n    ]]`
  );
  return `{\n  "version": 1,\n  "sourceCommit": "${sourceCommit}",\n  "sourceHash": "${sourceHash}",\n  "groups": [${rows.length ? "\n" + rows.join(",\n") + "\n  " : ""}]\n}\n`;
}

export function parseBaseline(
  raw: string, sourceCommit: string, sourceHash: string, locales: readonly string[], files: readonly string[],
): Set<string> {
  const parsed = JSON.parse(raw) as Baseline;
  if (!parsed || parsed.version !== 1 || parsed.sourceCommit !== sourceCommit || parsed.sourceHash !== sourceHash || !Array.isArray(parsed.groups)) {
    throw new Error("Invalid APP i18n baseline metadata");
  }
  const result = new Set<string>();
  for (const group of parsed.groups) {
    if (!Array.isArray(group) || group.length !== 3) throw new Error("Invalid APP i18n baseline group");
    const [file, members, keys] = group;
    if (!files.includes(file) || !Array.isArray(members) || !members.length || !Array.isArray(keys) || !keys.length) {
      throw new Error("Invalid APP i18n baseline dictionary or group");
    }
    for (const locale of members) {
      if (locale === "en" || !locales.includes(locale)) throw new Error("Invalid APP i18n baseline locale");
      for (const key of keys) {
        if (typeof key !== "string" || !key.trim()) throw new Error("Invalid APP i18n baseline key");
        const id = JSON.stringify([locale, file, key]);
        if (result.has(id)) throw new Error("Duplicate APP i18n baseline entry");
        result.add(id);
      }
    }
  }
  if (serializeBaseline(result, sourceCommit, sourceHash) !== raw) {
    throw new Error("APP i18n baseline is not in canonical form");
  }
  return result;
}

const PLACEHOLDER = /(?<!\{)\{\{[A-Za-z_][\w.-]*\}\}(?!\})|(?<!\{)\{[A-Za-z_][\w.-]*\}(?!\})/g;
const MALFORMED_PLACEHOLDER = /\{\{+\s*[A-Za-z_][\w.-]*|(?<!\{)\{[A-Za-z_][\w.-]*(?:\s*\}|$|(?=[,;!?]))/;

function placeholders(value: string): string | null {
  if (MALFORMED_PLACEHOLDER.test(value.replace(PLACEHOLDER, ""))) return null;
  return (value.match(PLACEHOLDER) ?? []).sort().join("\0");
}

export function validateRelease(current: Catalogs, previous: Catalogs, allowed: Set<string>, recorded: Set<string>, scope: Scope) {
  const errors: string[] = [];
  const missing = missingKeys(current);
  for (const entry of missing) {
    if (!allowed.has(entry)) errors.push(`New missing key: ${entry}`);
    if (!recorded.has(entry)) errors.push(`Unrecorded debt: ${entry}`);
  }
  for (const entry of recorded) {
    if (!allowed.has(entry)) errors.push(`Baseline expansion: ${entry}`);
    if (!missing.has(entry)) errors.push(`Remove resolved or invalid baseline entry: ${entry}`);
  }
  for (const [file, keys] of previous) {
    const candidate = current.get(file);
    if (!candidate) errors.push(`Removed dictionary: ${file}`);
    else {
      const slash = file.indexOf("/");
      const english = current.get(`en/${file.slice(slash + 1)}`);
      for (const key of keys.keys()) {
        if (candidate.has(key)) continue;
        // Locale catalogs may still hold an obsolete string where English now
        // publishes a nested object. Allow that leaf to be replaced only when
        // every current English descendant key is present in the candidate.
        const prefix = `${key}.`;
        const englishHasLeaf = Boolean(english?.has(key));
        const englishDescendants = english ? [...english.keys()].filter(item => item.startsWith(prefix)) : [];
        const alignedToEnglishObject = !englishHasLeaf && englishDescendants.length > 0 &&
          englishDescendants.every(item => candidate.has(item));
        if (!alignedToEnglishObject) errors.push(`Removed dictionary key: ${file}:${key}`);
      }
    }
  }

  const namespaces = new Set(scope.namespaces);
  for (const [path, keys] of current) {
    if (!path.startsWith("en/")) continue;
    for (const [key, source] of keys) {
      if (typeof source === "string" && placeholders(source) === null) {
        errors.push(`Invalid English placeholders: ${path}:${key}`);
      }
    }
    const old = previous.get(path);
    if (!old || [...keys].some(([key, value]) => !old.has(key) || JSON.stringify(old.get(key)) !== JSON.stringify(value))) {
      namespaces.add(path.slice(3));
    }
  }
  for (const file of [...namespaces, ...Object.keys(scope.shared)]) {
    const en = current.get(`en/${file}`);
    if (!en) { errors.push(`Unknown touched dictionary: ${file}`); continue; }
    for (const key of scope.shared[file] ?? []) {
      if (!en.has(key)) errors.push(`Unknown shared translation key: ${file}:${key}`);
    }
  }

  for (const [path, localized] of current) {
    const slash = path.indexOf("/");
    const locale = path.slice(0, slash);
    const file = path.slice(slash + 1);
    if (locale === "en") continue;
    const english = current.get(`en/${file}`)!;
    const shared = new Set(scope.shared[file] ?? []);
    const oldLocale = previous.get(path);
    for (const [key, source] of english) {
      const target = localized.get(key);
      if (localized.has(key) && typeof source === "string" && (typeof target !== "string" || placeholders(target) === null || placeholders(target) !== placeholders(source))) {
        errors.push(`Invalid placeholders or value type: ${path}:${key}`);
      }
      const touched = namespaces.has(file) || shared.has(key);
      const changed = localized.has(key) && JSON.stringify(oldLocale?.get(key)) !== JSON.stringify(target);
      if (touched || changed) {
        if (typeof source === "string" && (typeof target !== "string" || (source.trim() && !target.trim()))) {
          errors.push(`Incomplete touched translation: ${path}:${key}`);
        } else if (!localized.has(key)) {
          errors.push(`Incomplete touched translation: ${path}:${key}`);
        } else if (typeof source === "string" && source === target && /\p{L}/u.test(source) && scope.brandKeys[`${file}:${key}`] !== source &&
          !(key.endsWith(".href") && /^(?:\/(?!\/)|https?:\/\/)\S+$/.test(source))) {
          errors.push(`English copy in touched translation: ${path}:${key}`);
        }
      }
    }
  }
  return { missing, errors };
}
