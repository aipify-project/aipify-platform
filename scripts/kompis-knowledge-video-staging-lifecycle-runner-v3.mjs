#!/usr/bin/env node
/**
 * V3 Staging lifecycle runner CLI — HOLD / superseded by V4 executable harness.
 * V3 YES token is not authorized for Staging writes.
 * Use: scripts/kompis-knowledge-video-staging-lifecycle-runner-v4.mjs
 */
console.error(
  "BLOCKED V3_CLI_HOLD — superseded by V4 executable runner. V3 YES is not authorized. Use scripts/kompis-knowledge-video-staging-lifecycle-runner-v4.mjs (default dry-run; live requires V4 YES + EXECUTE + sessions + Staging binding).",
);
process.exit(2);
