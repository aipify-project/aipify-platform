import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE,
  WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE,
  resolveWebsiteKompisAppearanceWriterGate,
} from "./activation-gate";
import {
  buildWebsiteKompisAppearancePreview,
  defaultWebsiteKompisAppearancePreview,
} from "./preview";
import {
  readWebsiteKompisAppearanceSettings,
  writeWebsiteKompisAppearanceSettings,
} from "./server";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";
import { WEBSITE_KOMPIS_SITE_PROVISION_LIVE } from "@/lib/website-kompis-connection/provision-gate";
import { isProductMediaUploadEnabled } from "@/lib/product-catalog/product-media-upload-gate";
import { AGENT_CONTRACT_RULES } from "@/lib/commercial-billing-sales/agent-contracts";

async function main() {
  assert.equal(WEBSITE_KOMPIS_APPEARANCE_WRITER_LIVE, false);
  assert.equal(resolveWebsiteKompisAppearanceWriterGate().writerLive, false);
  assert.equal(WEBSITE_KOMPIS_SITE_PROVISION_LIVE, false);
  assert.equal(APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE, false);
  assert.equal(isProductMediaUploadEnabled(), false);
  assert.equal(AGENT_CONTRACT_RULES.agent2.purchaseCtaFromThisModule, false);

  const schemaSql = readFileSync(
    join(process.cwd(), WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.path),
    "utf8",
  );
  const schemaDigest = createHash("sha256").update(schemaSql).digest("hex");
  assert.equal(schemaDigest, WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.sha256);

  const grantsSql = readFileSync(
    join(process.cwd(), WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.grantsPath),
    "utf8",
  );
  const grantsDigest = createHash("sha256").update(grantsSql).digest("hex");
  assert.equal(grantsDigest, WEBSITE_KOMPIS_APPEARANCE_SQL_CANDIDATE.grantsSha256);
  assert.match(grantsSql, /APPLY_BLOCKED_UNTIL_OWNER_YES/);
  assert.match(grantsSql, /grant execute on function public\.get_website_kompis_appearance_settings/);

  const preview = defaultWebsiteKompisAppearancePreview();
  assert.equal(preview.bindsPublicWidgetRuntime, false);
  assert.equal(preview.publicChainMutation, false);
  assert.equal(
    buildWebsiteKompisAppearancePreview({
      accentToken: "neon",
      welcomeMessage: null,
      showBranding: true,
    }).ok,
    false,
  );

  const read = await readWebsiteKompisAppearanceSettings();
  assert.equal(read.kind, "writer_unavailable");

  const write = await writeWebsiteKompisAppearanceSettings({
    accentToken: "companion_purple",
    welcomeMessage: "Hi",
    showBranding: true,
    idempotencyKey: "test-key-01",
  });
  assert.equal(write.ok, false);
  if (!write.ok) {
    assert.equal(write.reason, "writer_unavailable");
  }

  const api = readFileSync(
    join(process.cwd(), "app/api/app/website-kompis/appearance/route.ts"),
    "utf8",
  );
  assert.match(api, /writer_unavailable/);
  assert.match(api, /saved: false/);
  assert.match(api, /resolveWebsiteKompisAppearanceWriterGate/);

  const layout = readFileSync(join(process.cwd(), "app/app/layout.tsx"), "utf8");
  assert.match(layout, /AppLivePresenceProducer/);

  const appearancePage = readFileSync(
    join(process.cwd(), "app/app/website-kompis/appearance/page.tsx"),
    "utf8",
  );
  assert.match(appearancePage, /readWebsiteKompisAppearanceSettings/);
  assert.match(appearancePage, /appearancePreviewLocalTitle/);
  assert.doesNotMatch(appearancePage, /fakeSuccess/);

  const frozen = readFileSync(
    join(process.cwd(), "docs/integrations/website-kompis-public-chain-frozen-manifest.json"),
    "utf8",
  );
  assert.ok(frozen.includes("sha256"));

  console.log("activation-v6.test.ts: ok");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
