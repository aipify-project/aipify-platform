#!/usr/bin/env node
/**
 * Load .env.paid-proof.local without printing secrets, then run paid proof.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const envPath = path.resolve(".env.paid-proof.local");
if (!fs.existsSync(envPath)) {
  console.error(JSON.stringify({ ok: false, error: "missing_env_file" }));
  process.exit(1);
}

const env = { ...process.env };
for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eq = trimmed.indexOf("=");
  if (eq <= 0) continue;
  const key = trimmed.slice(0, eq);
  let value = trimmed.slice(eq + 1);
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1);
  }
  env[key] = value;
}

env.AIPIFY_KC_DOC_PAID_TRANSLATION_PROOF_V1 = "true";

const keyPresent = Boolean(
  (env.AIPIFY_OPENAI_API_KEY && env.AIPIFY_OPENAI_API_KEY.trim()) ||
    (env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim()) ||
    (env.AIPIFY_KOMPIS_AI_API_KEY && env.AIPIFY_KOMPIS_AI_API_KEY.trim()),
);
console.log(JSON.stringify({ keyPresent, arm: true }));

const result = spawnSync(process.execPath, ["scripts/kc-doc-paid-translation-proof.mjs"], {
  env,
  encoding: "utf8",
});
process.stdout.write(result.stdout || "");
process.stderr.write(result.stderr || "");
process.exit(result.status ?? 1);
