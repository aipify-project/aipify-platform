import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  GLOBAL_ANALYTICS_PREP_SURFACES,
  assertGlobalAnalyticsPrepNotLive,
  buildRealtimeIntelligencePrepCues,
  listReusablePlatformAnalyticsKpiIds,
  mapKompisEventToPrepSurface,
} from "./global-analytics-realtime-prep";

describe("global-analytics-realtime-prep", () => {
  it("stays prep-only with SQL not authorized", () => {
    const gate = assertGlobalAnalyticsPrepNotLive();
    assert.equal(gate.ok, true);
    assert.equal(gate.status.sql, "not_authorized");
    assert.equal(gate.status.productionSql, "no");
    assert.equal(gate.status.commercialKompisRuntime, "frozen");
  });

  it("maps Kompis events to prep surfaces", () => {
    assert.equal(mapKompisEventToPrepSurface("kompis_video_start"), "kompis_knowledge_video_events");
    assert.ok(GLOBAL_ANALYTICS_PREP_SURFACES.includes("platform_analytics_overview"));
  });

  it("reuses Platform Analytics KPI ids without inventing totals", () => {
    const ids = listReusablePlatformAnalyticsKpiIds();
    assert.ok(ids.includes("mrr"));
    assert.ok(ids.includes("customers_active"));
  });

  it("emits companion-style prep cues with metadata_only evidence", () => {
    const cues = buildRealtimeIntelligencePrepCues();
    assert.ok(cues.length >= 3);
    for (const cue of cues) {
      assert.equal(cue.evidence, "metadata_only");
      assert.ok(cue.nextStep.length > 10);
    }
  });
});
