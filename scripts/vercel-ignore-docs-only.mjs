#!/usr/bin/env node
/**
 * Vercel Ignored Build Step.
 * Exit 0 = skip build. Exit 1 = continue build.
 * Skip only when every changed path is documentation. Uncertainty always builds.
 */

import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DOCUMENTATION_PREFIXES = ["docs/", ".cursor/"];
const DOCUMENTATION_EXTENSIONS = new Set([".md", ".mdc", ".markdown", ".text"]);

export function isDocumentationPath(filePath) {
  const normalized = String(filePath || "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "");
  if (!normalized || normalized.endsWith("/")) return false;
  if (DOCUMENTATION_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return true;
  }
  const ext = path.posix.extname(normalized).toLowerCase();
  if (!DOCUMENTATION_EXTENSIONS.has(ext)) return false;
  // Runtime knowledge corpus and locale/source text must still build.
  if (normalized.startsWith("aipify-core/")) return false;
  if (normalized.startsWith("locales/")) return false;
  if (normalized.startsWith("lib/") || normalized.startsWith("app/")) return false;
  if (normalized.startsWith("components/") || normalized.startsWith("scripts/")) {
    return false;
  }
  return true;
}

export function shouldSkipDocsOnlyBuild(files) {
  if (!Array.isArray(files) || files.length === 0) return false;
  return files.every((file) => isDocumentationPath(file));
}

function changedFilesFromGit() {
  const previous = process.env.VERCEL_GIT_PREVIOUS_SHA?.trim();
  const current = process.env.VERCEL_GIT_COMMIT_SHA?.trim() || "HEAD";
  if (!previous) return null;
  const output = execFileSync("git", ["diff", "--name-only", previous, current], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function main() {
  try {
    const files = changedFilesFromGit();
    if (!files) {
      console.log("Build continues: previous deployment SHA is unavailable.");
      process.exit(1);
    }
    if (shouldSkipDocsOnlyBuild(files)) {
      console.log(
        `Skipping Vercel build: documentation-only change (${files.length} file(s)).`,
      );
      process.exit(0);
    }
    console.log("Build continues: non-documentation files changed.");
    process.exit(1);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    console.log(`Build continues: ignore-step could not classify the diff (${message}).`);
    process.exit(1);
  }
}

const invokedDirectly =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main();
}
