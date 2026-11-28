"use client";

/**
 * APP presence producer — mounts only when APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE is true.
 * Fail-closed: silent no-op when gated off or heartbeat returns not_measured.
 * Non-blocking: never delays navigation. No PII / URL / content in payload.
 */

import { useEffect } from "react";
import {
  createLivePresenceClientInstanceId,
  sendLivePresenceHeartbeat,
  PLATFORM_LIVE_PRESENCE_HEARTBEAT_MIN_INTERVAL_MS,
} from "@/lib/platform-portal/live-presence/client-heartbeat";
import { APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE } from "@/lib/app/live-presence-producer-gate";

export function AppLivePresenceProducer() {
  useEffect(() => {
    if (!APP_LIVE_PRESENCE_PRODUCER_MOUNT_LIVE) {
      return;
    }

    const clientInstanceId = createLivePresenceClientInstanceId();
    const controller = new AbortController();
    let cancelled = false;

    const beat = () => {
      if (cancelled) return;
      void sendLivePresenceHeartbeat({
        portal: "app_customer",
        clientInstanceId,
        signal: controller.signal,
      }).catch(() => {
        /* fail-closed: never throw into UI */
      });
    };

    beat();
    const timer = window.setInterval(beat, PLATFORM_LIVE_PRESENCE_HEARTBEAT_MIN_INTERVAL_MS);

    return () => {
      cancelled = true;
      controller.abort();
      window.clearInterval(timer);
    };
  }, []);

  return null;
}
