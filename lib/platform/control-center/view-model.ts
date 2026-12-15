/**
 * PKG-M1 Platform Control Center — read-only view model (Agent 3).
 * Consumes sealed master registry inventory. No robot start. No parallel monitor.
 */

import {
  MASTER_REGISTRY_CONTRACT_VERSION,
  buildMasterEngineInventory,
  type MasterEngineInventoryRow,
  type MasterRuntimeOverlay,
} from "@/lib/core/master-registry";
import { SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED } from "@/lib/communication/shared-system-email-events";
import { SUPPORT_GUEST_REPLY_CORE_APPLIED } from "@/lib/platform-portal/support-center/guest-reply-portal";
import { SUPPORT_EMAIL_DELIVERY_LIVE } from "@/lib/platform-portal/support-center/email-notify-contract";
import { SUPPORT_EMAIL_TRANSPORT_ENABLED } from "@/lib/support-intake/types";
import { CONNECT_ROBOTS_ACTIVATED } from "@/lib/aipify-connect/types";

export type PlatformControlCenterGateRow = {
  id: string;
  armed: boolean;
  /** Localized via labels — raw id never shown as primary customer copy. */
  labelKey: string;
};

export type PlatformControlCenterLink = {
  href: string;
  labelKey: string;
};

export type PlatformControlCenterViewModel = {
  contractVersion: typeof MASTER_REGISTRY_CONTRACT_VERSION;
  generatedAtIso: string;
  robotsActivated: false;
  engines: MasterEngineInventoryRow[];
  communicationGates: PlatformControlCenterGateRow[];
  quickLinks: PlatformControlCenterLink[];
  /** Privileged robot controls are design-only in M1. */
  privilegedRobotControlsAvailable: false;
};

function envFlagTrue(name: string): boolean {
  const v = process.env[name];
  return v === "1" || v === "true" || v === "TRUE";
}

/** Honest overlays — never invent healthy for unverified engines. */
export function buildPlatformControlCenterOverlays(): MasterRuntimeOverlay[] {
  const supportLive =
    SUPPORT_EMAIL_TRANSPORT_ENABLED === true && SUPPORT_EMAIL_DELIVERY_LIVE === true;
  return [
    {
      id: "communication.ops",
      runtimeEvidence: supportLive ? "partial" : "unverified",
      healthClass: "unknown",
    },
    {
      id: "connect.core",
      runtimeEvidence: CONNECT_ROBOTS_ACTIVATED ? "partial" : "off",
      healthClass: CONNECT_ROBOTS_ACTIVATED ? "unknown" : "inactive",
    },
    {
      id: "presence.command_center",
      runtimeEvidence: "partial",
      healthClass: "unknown",
    },
  ];
}

export function buildPlatformControlCenterViewModel(): PlatformControlCenterViewModel {
  const inventory = buildMasterEngineInventory(buildPlatformControlCenterOverlays());
  return {
    contractVersion: inventory.contractVersion,
    generatedAtIso: inventory.generatedAt,
    robotsActivated: false,
    engines: inventory.engines,
    communicationGates: [
      {
        id: "shared_provider_send",
        armed: SHARED_SYSTEM_EMAIL_PROVIDER_SEND_ARMED === true,
        labelKey: "platform.controlCenter.gates.sharedProviderSend",
      },
      {
        id: "support_transport",
        armed: SUPPORT_EMAIL_TRANSPORT_ENABLED === true,
        labelKey: "platform.controlCenter.gates.supportTransport",
      },
      {
        id: "support_delivery_live",
        armed: SUPPORT_EMAIL_DELIVERY_LIVE === true,
        labelKey: "platform.controlCenter.gates.supportDeliveryLive",
      },
      {
        id: "guest_reply_core",
        armed: SUPPORT_GUEST_REPLY_CORE_APPLIED === true,
        labelKey: "platform.controlCenter.gates.guestReplyCore",
      },
      {
        id: "connect_robots",
        armed: CONNECT_ROBOTS_ACTIVATED === true || envFlagTrue("CONNECT_ROBOTS_ACTIVATED"),
        labelKey: "platform.controlCenter.gates.connectRobots",
      },
    ],
    quickLinks: [
      {
        href: "/platform/language-center",
        labelKey: "platform.controlCenter.links.languageCenter",
      },
      {
        href: "/platform/communications/email-studio",
        labelKey: "platform.controlCenter.links.emailStudio",
      },
      {
        href: "/platform/communications",
        labelKey: "platform.controlCenter.links.communications",
      },
      {
        href: "/platform/support",
        labelKey: "platform.controlCenter.links.support",
      },
      {
        href: "/platform/system",
        labelKey: "platform.controlCenter.links.systemStatus",
      },
    ],
    privilegedRobotControlsAvailable: false,
  };
}
