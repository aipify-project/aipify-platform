import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { APP_LOCALES } from "../lib/i18n/app-locales";
import { CUSTOMER_APP_SPLIT_NAMES } from "../lib/i18n/customer-app-split-config";
import {
  debtHash, missingKeys, parseBaseline, readCatalog, serializeBaseline, validateRelease,
  type Catalogs, type Scope,
} from "./app-i18n-release-core";

const SOURCE = "8958bc8cdc61ce40480bbde217a188c9ee1d8bf5";
const SOURCE_HASH = "9042752f359f3aac41ed02b4e745bdf532a2248f436361e150772abac1cc4678";
const BASELINE = "scripts/app-i18n-release-baseline.json";
const SCOPE = "scripts/app-i18n-release-scope.json";
const filesFor = (splits: readonly string[]) => ["common.json", "shell.json", ...splits.map(name => `customer-app/${name}.json`)];
const git = (...args: string[]) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 12 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
const show = (sha: string, file: string) => git("show", `${sha}:${file}`);

function priorRegistry(sha: string, file: string, name: string): string[] {
  const declaration = show(sha, file).match(new RegExp(`\\b${name}\\s*=\\s*\\[([^\\]]*)\\] as const`));
  if (!declaration) throw new Error(`Cannot read the verified main registry: ${file}`);
  const values = [...declaration[1].matchAll(/"(\w+)"/g)].map(([, value]) => value);
  if (!values.length || new Set(values).size !== values.length) throw new Error(`Invalid verified main registry: ${file}`);
  return values;
}

function catalogs(locales: readonly string[], files: readonly string[], read: (path: string) => string): Catalogs {
  const entries: Catalogs = new Map();
  for (const locale of locales) {
    for (const file of files) {
      const id = `${locale}/${file}`;
      const path = `locales/${id}`;
      entries.set(id, readCatalog(read(path), path));
    }
  }
  return entries;
}

function scope(): Scope {
  const parsed = JSON.parse(readFileSync(SCOPE, "utf8")) as Scope;
  const strings = (value: unknown): value is string[] =>
    Array.isArray(value) && value.length > 0 && value.every(item => typeof item === "string" && item.trim());
  if (!parsed || !strings(parsed.namespaces) || !parsed.shared || Array.isArray(parsed.shared) ||
      typeof parsed.shared !== "object" || !Object.values(parsed.shared).every(strings) ||
      !parsed.brandKeys || Array.isArray(parsed.brandKeys) || typeof parsed.brandKeys !== "object" ||
      !Object.values(parsed.brandKeys).every(value => typeof value === "string" && value.trim())) {
    throw new Error("Invalid APP i18n release scope");
  }
  return parsed;
}

function main() {
  const [flag, base, option, extra] = process.argv.slice(2);
  if (flag !== "--base" || !/^[0-9a-f]{40}$/.test(base ?? "") || (option && option !== "--ratchet") || extra) {
    throw new Error("Usage: npm run validate:app-i18n:release -- --base <verified origin/main SHA> [--ratchet]");
  }
  if (git("rev-parse", "--verify", "refs/remotes/origin/main").trim() !== base) {
    throw new Error("The supplied base must equal the local origin/main ref. Verify it against GitHub before release.");
  }
  git("merge-base", "--is-ancestor", base, "HEAD");
  const oldLocales = priorRegistry(base, "lib/i18n/customer-active-locale-registry.ts", "CUSTOMER_ACTIVE_LOCALE_ORDER");
  const oldFiles = filesFor(priorRegistry(base, "lib/i18n/customer-app-split-config.ts", "CUSTOMER_APP_SPLIT_NAMES"));
  const newFiles = filesFor(CUSTOMER_APP_SPLIT_NAMES);
  const previous = catalogs(oldLocales, oldFiles, (file) => show(base, file));
  const current = catalogs(APP_LOCALES, newFiles, (file) => readFileSync(file, "utf8"));
  const previousMissing = missingKeys(previous);
  let allowed: Set<string>;
  if (base === SOURCE) {
    if (debtHash(previousMissing) !== SOURCE_HASH) throw new Error("Approved source baseline hash mismatch");
    allowed = previousMissing;
  } else {
    allowed = parseBaseline(show(base, BASELINE), SOURCE, SOURCE_HASH, oldLocales, oldFiles);
    if (debtHash(allowed) !== debtHash(previousMissing)) throw new Error("origin/main baseline does not match its catalog debt");
  }
  const candidate = missingKeys(current);
  const existing = existsSync(BASELINE) ? parseBaseline(readFileSync(BASELINE, "utf8"), SOURCE, SOURCE_HASH, APP_LOCALES, newFiles) : null;
  if (!existing && (option !== "--ratchet" || base !== SOURCE)) throw new Error("Missing tracked APP i18n baseline");
  if (existing && [...existing].some(entry => !allowed.has(entry))) throw new Error("Candidate baseline expands verified origin/main debt");
  const limit = option === "--ratchet" && existing ? existing : allowed;
  const { missing, errors } = validateRelease(current, previous, limit, option === "--ratchet" ? candidate : existing!, scope());
  if (errors.length) {
    for (const error of errors.slice(0, 60)) console.error(error);
    throw new Error(`${errors.length} APP i18n release errors`);
  }
  if (option === "--ratchet") writeFileSync(BASELINE, serializeBaseline(missing, SOURCE, SOURCE_HASH));
  const counts = new Map<string, number>();
  for (const identity of missing) {
    const [locale, file] = JSON.parse(identity) as [string, string];
    const group = `${locale} ${file}`;
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  console.log(`APP i18n release: PASS · ${missing.size} known missing keys · 0 new · ${allowed.size - missing.size} resolved`);
  console.log(`Global APP completion: ${missing.size ? "FAIL (existing debt)" : "PASS"} · debt SHA256 ${debtHash(missing)}`);
  for (const [group, count] of [...counts].sort()) console.log(`  ${group}: ${count}`);
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
