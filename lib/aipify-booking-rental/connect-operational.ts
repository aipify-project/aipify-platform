/**
 * Booking/Rental Connect operational bridge — reuses aipify-connect + CIC.
 * Completes independent V4 Connect wiring without live robot activation.
 */

import {
  CONNECT_ROBOTS_ACTIVATED,
  CONNECT_DURABLE_PERSISTENCE_VERIFIED,
  evaluateAuthorizeStage,
  evaluateVaultTestStage,
  evaluateReadinessStage,
  type ConnectPkg2StageResult,
} from "@/lib/aipify-connect";
import type { AipifyBookableProductKey, ProductEntitlementState } from "./types";
import { AIPIFY_RENTAL_PRODUCT_KEY } from "./types";
import {
  assertChannelCapability,
  type ChannelCapability,
  type ConnectChannel,
} from "./connect-channel-matrix";
import {
  CONNECT_PROVIDER_READINESS,
  type ConnectProviderKey,
  type CapabilityEvidenceState,
} from "./connect-readiness";
import { hasPermission, type AppRole } from "./permissions";

export type BookableConnectMode = "booking_direct" | "booking_connect" | "channel_manager";

export type BookableConnectOperationalState = {
  mode: BookableConnectMode;
  productKey: AipifyBookableProductKey;
  entitlementActive: boolean;
  robotsActivated: false;
  durablePersistenceVerified: false;
  providerEvidence: CapabilityEvidenceState;
  stages: {
    authorize: ConnectPkg2StageResult;
    vaultTest: ConnectPkg2StageResult;
    readiness: ConnectPkg2StageResult;
  };
  allowedChannels: readonly ConnectChannel[];
  blockedReasons: string[];
};

const DIRECT_CHANNELS: readonly ConnectChannel[] = [
  "web_widget",
  "page_studio",
  "kompis_chat",
  "calendar_sync",
  "email_confirmations",
  "mobile_deep_link",
];

const EXTERNAL_CHANNELS: readonly ConnectChannel[] = [
  "partner_api",
  "email_confirmations",
  "sms_reminders",
];

function providerEvidenceForMode(mode: BookableConnectMode): CapabilityEvidenceState {
  const provider: ConnectProviderKey =
    mode === "booking_direct"
      ? "booking_direct"
      : mode === "booking_connect"
        ? "booking_connect"
        : "channel_manager";
  return (
    CONNECT_PROVIDER_READINESS.find((r) => r.provider === provider)?.state ?? "declared"
  );
}

function directAuthorizeStage(entitlementActive: boolean): ConnectPkg2StageResult {
  if (!entitlementActive) {
    return { ok: false, stage: "authorize", reason: "entitlement_inactive" };
  }
  return { ok: true, stage: "authorize", detail: "booking_direct_authorize_ready" };
}

function directVaultStage(): ConnectPkg2StageResult {
  // Native Direct does not require merchant vault credentials.
  return { ok: true, stage: "vault_test", detail: "booking_direct_no_external_vault" };
}

function directReadinessStage(authorizeOk: boolean, vaultOk: boolean): ConnectPkg2StageResult {
  if (!authorizeOk || !vaultOk) {
    return { ok: false, stage: "readiness", reason: "prerequisites_incomplete" };
  }
  if (CONNECT_ROBOTS_ACTIVATED) {
    return { ok: false, stage: "readiness", reason: "robots_unexpectedly_active" };
  }
  if (CONNECT_DURABLE_PERSISTENCE_VERIFIED) {
    // Defense — durable claim requires SQL YES evidence path, not this module.
    return { ok: false, stage: "readiness", reason: "durable_unexpectedly_verified" };
  }
  return { ok: true, stage: "readiness", detail: "booking_direct_readiness_robots_off" };
}

/**
 * Evaluate Connect operational readiness for Booking or Rental.
 * Never flips robots on; never claims durable SQL verified.
 */
export function evaluateBookableConnectOperational(input: {
  mode: BookableConnectMode;
  entitlement: ProductEntitlementState;
  role: AppRole;
  /** Opaque vault reference — never a secret. */
  credentialRef: string | null;
  /** For booking_connect / channel_manager CIC providers only. */
  cicProviderId?: "shopify" | "woocommerce";
  oauthCompleted?: boolean;
  vaultTestPassed?: boolean;
  liveCredentialsAuthorized?: boolean;
  rotationRequired?: boolean;
  scopesSufficient?: boolean;
}): BookableConnectOperationalState {
  const blockedReasons: string[] = [];
  const productKey = input.entitlement.productKey;
  const connectPerm =
    productKey === AIPIFY_RENTAL_PRODUCT_KEY
      ? "rental.connect_channels"
      : "booking.connect_channels";

  if (!input.entitlement.active) {
    blockedReasons.push("entitlement_inactive");
  }
  if (!hasPermission(input.role, connectPerm)) {
    blockedReasons.push("permission_denied");
  }
  if (CONNECT_ROBOTS_ACTIVATED) {
    blockedReasons.push("robots_unexpectedly_active");
  }
  if (input.mode !== "booking_direct" && !input.credentialRef) {
    blockedReasons.push("credential_missing");
  }
  if (
    input.mode === "channel_manager" &&
    providerEvidenceForMode(input.mode) !== "verified_runtime"
  ) {
    blockedReasons.push("channel_manager_not_verified_runtime");
  }

  let authorize: ConnectPkg2StageResult;
  let vaultTest: ConnectPkg2StageResult;
  let readiness: ConnectPkg2StageResult;

  if (input.mode === "booking_direct") {
    authorize = directAuthorizeStage(input.entitlement.active);
    vaultTest = directVaultStage();
    readiness = directReadinessStage(authorize.ok, vaultTest.ok);
  } else {
    const providerId = input.cicProviderId ?? "shopify";
    authorize = evaluateAuthorizeStage({
      providerId,
      oauthCompleted: Boolean(input.oauthCompleted),
      credentialRefPresent: Boolean(input.credentialRef),
    });
    vaultTest = evaluateVaultTestStage({
      vaultTestPassed: Boolean(input.vaultTestPassed),
      rotationRequired: Boolean(input.rotationRequired),
      liveCredentialsAuthorized: Boolean(input.liveCredentialsAuthorized),
    });
    readiness = evaluateReadinessStage({
      authorizeOk: authorize.ok,
      vaultOk: vaultTest.ok,
      scopesSufficient: input.scopesSufficient !== false,
    });
  }

  const channels = input.mode === "booking_direct" ? DIRECT_CHANNELS : EXTERNAL_CHANNELS;

  return {
    mode: input.mode,
    productKey,
    entitlementActive: input.entitlement.active,
    robotsActivated: false,
    durablePersistenceVerified: false,
    providerEvidence: providerEvidenceForMode(input.mode),
    stages: { authorize, vaultTest, readiness },
    allowedChannels: channels,
    blockedReasons,
  };
}

export function gateBookableConnectAction(input: {
  state: BookableConnectOperationalState;
  channel: ConnectChannel;
  capability: ChannelCapability;
}): { ok: true } | { ok: false; code: string } {
  if (input.state.blockedReasons.length > 0) {
    return { ok: false, code: input.state.blockedReasons[0]! };
  }
  if (!input.state.allowedChannels.includes(input.channel)) {
    return { ok: false, code: "channel_not_allowed_for_mode" };
  }
  return assertChannelCapability({
    channel: input.channel,
    productKey: input.state.productKey,
    capability: input.capability,
    entitlementActive: input.state.entitlementActive,
  });
}

/** Independent product scopes — Booking Connect never implies Rental Connect. */
export function independentConnectScopes(input: {
  booking: ProductEntitlementState;
  rental: ProductEntitlementState;
  role: AppRole;
}): {
  bookingDirect: BookableConnectOperationalState;
  rentalDirect: BookableConnectOperationalState;
} {
  return {
    bookingDirect: evaluateBookableConnectOperational({
      mode: "booking_direct",
      entitlement: input.booking,
      role: input.role,
      credentialRef: null,
    }),
    rentalDirect: evaluateBookableConnectOperational({
      mode: "booking_direct",
      entitlement: {
        ...input.rental,
        productKey: AIPIFY_RENTAL_PRODUCT_KEY,
      },
      role: input.role,
      credentialRef: null,
    }),
  };
}
