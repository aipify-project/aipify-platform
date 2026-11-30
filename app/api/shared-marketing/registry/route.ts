import { NextResponse } from "next/server";
import {
  SHARED_MARKETING_CHANNELS,
  SHARED_MARKETING_FORMATS,
  SHARED_MARKETING_PUBLISH_ACTIVATED,
  SHARED_MARKETING_STORAGE_ACTIVATED,
  SHARED_MARKETING_WRITES_ACTIVATED,
} from "@/lib/shared-marketing";

/**
 * Read-only shared marketing registry for Agent 2 UI contracts.
 * No package writes here — gated until Core SQL YES + APP flags.
 */
export async function GET() {
  return NextResponse.json({
    channels: SHARED_MARKETING_CHANNELS,
    formats: SHARED_MARKETING_FORMATS,
    writesActivated: SHARED_MARKETING_WRITES_ACTIVATED,
    publishActivated: SHARED_MARKETING_PUBLISH_ACTIVATED,
    storageActivated: SHARED_MARKETING_STORAGE_ACTIVATED,
    notes: {
      formatReadyIsNotExternalApproval: true,
      supportsDirectPublish: false,
      stillImageDistinctFromVideo: true,
      agent2OwnsUi: true,
      agent3OwnsNotificationDelivery: true,
      agent4OwnsCoreWriters: true,
    },
  });
}
