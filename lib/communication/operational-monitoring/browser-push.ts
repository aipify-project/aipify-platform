/**
 * Browser/device push permission contract.
 * Reuses Presence channel_mobile_push preference. No VAPID send without separate activation.
 * Never put sensitive financial amounts in push preview text.
 */

export const BROWSER_PUSH_PERMISSION_STATES = [
  "unsupported",
  "default",
  "granted",
  "denied",
] as const;

export type BrowserPushPermissionState = (typeof BROWSER_PUSH_PERMISSION_STATES)[number];

/** Compile-time: push provider send remains disarmed until owner YES. */
export const OPERATIONAL_BROWSER_PUSH_SEND_ARMED = false as const;

export function readBrowserPushPermission(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  notificationApi: { permission?: string } | null | undefined,
): BrowserPushPermissionState {
  if (!notificationApi || typeof notificationApi.permission !== "string") {
    return "unsupported";
  }
  const p = notificationApi.permission;
  if (p === "granted" || p === "denied" || p === "default") return p;
  return "unsupported";
}

export type OperationalPushPreview = {
  title: string;
  body: string;
  href: string;
};

/** Strip currency amounts and long numbers from push previews. */
export function sanitizeOperationalPushPreview(input: {
  title: string;
  body: string;
  href: string;
}): OperationalPushPreview {
  const scrub = (s: string) =>
    s
      .replace(/(?:USD|EUR|NOK|SEK|DKK|GBP|PLN|UAH)\s*[\d.,]+/gi, "[amount]")
      .replace(/[\d.,]+\s*(?:USD|EUR|NOK|SEK|DKK|GBP|PLN|UAH)/gi, "[amount]")
      .replace(/\b\d{6,}\b/g, "[ref]")
      .slice(0, 180);
  return {
    title: scrub(input.title).slice(0, 80),
    body: scrub(input.body),
    href: input.href.startsWith("/") ? input.href.slice(0, 256) : "/platform",
  };
}

export function assertOperationalPushSendDisarmed(): void {
  if (OPERATIONAL_BROWSER_PUSH_SEND_ARMED) {
    throw new Error("operational_browser_push_unexpectedly_armed");
  }
}
