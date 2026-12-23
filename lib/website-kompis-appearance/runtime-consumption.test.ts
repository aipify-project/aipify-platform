import assert from "node:assert/strict";
import {
  APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET,
  WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION,
  projectAppearanceForAppPreview,
  resolveAppearanceRuntimeBindStatus,
} from "./runtime-consumption";

assert.equal(
  WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION.publicVisitorWidgetReadsCoreSettings,
  true,
);
assert.equal(WEBSITE_KOMPIS_APPEARANCE_RUNTIME_CONSUMPTION.appPreviewUsesSameSchema, true);
assert.equal(resolveAppearanceRuntimeBindStatus({ settingsPersisted: false }), "app_preview_only");
assert.equal(
  resolveAppearanceRuntimeBindStatus({ settingsPersisted: true }),
  "visitor_bound",
);

const preview = projectAppearanceForAppPreview(null);
assert.equal(preview.bindsPublicWidgetRuntime, true);
assert.equal(preview.bindStatus, "app_preview_only");

assert.equal(APPEARANCE_VISITOR_BIND_FREEZE_YES_PACKET.requiresNamedApproval, "Website Kompis Public Chain");

console.log("runtime-consumption.test.ts: ok");
