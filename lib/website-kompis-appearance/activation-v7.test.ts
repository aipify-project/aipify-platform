import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE,
  WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE,
  resolveWebsiteKompisAppearanceWriterGate,
} from "./activation-gate";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { isProductMediaUploadEnabled } from "@/lib/product-catalog/product-media-upload-gate";
import { AGENT_CONTRACT_RULES } from "@/lib/commercial-billing-sales/agent-contracts";

assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
assert.equal(isProductMediaUploadEnabled(), false);
assert.equal(AGENT_CONTRACT_RULES.agent2.purchaseCtaFromThisModule, false);

assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "production",
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "staging",
  }).writerLive,
  false,
);
assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "production",
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "staging",
  }).reason,
  "production_activation_required",
);
assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "production",
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "production",
  }).writerLive,
  true,
);
assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "production",
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "production",
  }).reason,
  "production_live",
);
assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "preview",
    AIPIFY_CORE_ENV: "production",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "production",
  }).writerLive,
  false,
);
assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "production",
    AIPIFY_CORE_ENV: "staging",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "staging",
  }).writerLive,
  false,
);

assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "preview",
    AIPIFY_CORE_ENV: "staging",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "staging",
  }).writerLive,
  true,
);
assert.equal(
  resolveWebsiteKompisAppearanceWriterGate({
    VERCEL_ENV: "preview",
    AIPIFY_CORE_ENV: "staging",
    WEBSITE_KOMPIS_APPEARANCE_WRITER_ACTIVATION: "",
  }).reason,
  "staging_activation_required",
);

const schemaSql = readFileSync(
  join(process.cwd(), WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.path),
  "utf8",
);
assert.equal(
  createHash("sha256").update(schemaSql).digest("hex"),
  WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.sha256,
);
const grantsSql = readFileSync(
  join(process.cwd(), WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.grantsPath),
  "utf8",
);
assert.equal(
  createHash("sha256").update(grantsSql).digest("hex"),
  WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.grantsSha256,
);

const page = readFileSync(
  join(process.cwd(), "app/app/website-kompis/appearance/page.tsx"),
  "utf8",
);
assert.match(page, /WebsiteKompisAppearanceEditor/);
assert.match(page, /resolveWebsiteKompisAppearanceWriterGate/);
assert.doesNotMatch(page, /fakeSuccess/);

const editor = readFileSync(
  join(process.cwd(), "components/app/website-kompis/WebsiteKompisAppearanceEditor.tsx"),
  "utf8",
);
assert.match(editor, /saved !== true/);
assert.match(editor, /\/api\/app\/website-kompis\/appearance/);

console.log("activation-v7.test.ts: ok");
