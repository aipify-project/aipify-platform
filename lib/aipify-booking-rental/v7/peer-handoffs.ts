/**
 * V7 peer coordination — Agent 1 (purchase/menu), Agent 2 (Kompis), Agent 4 (Page Studio).
 * No Website Kompis public-chain edits from this lane.
 */

import { buildAgent1FamilyReadinessHandoff } from "./a1-family-readiness";
import {
  BOOKING_V2_DURABLE_WRITERS_APPLIED,
  RENTAL_DURABLE_SCHEMA_APPLIED,
  bookingWritersReady,
  buildV7RuntimeFlags,
  rentalDurableReady,
} from "./durable-runtime";
import { buildConnectWixOperationalMatrix } from "./connect-wix-readiness";

export function buildAgent2KompisWorkflowHandoff() {
  return {
    contractId: "a5_to_a2_kompis_booking_rental_workflows_v7" as const,
    publicChainFrozen: true as const,
    doNotEditWebsiteKompisPublicChain: true as const,
    customerWorkflowsRequested: [
      {
        id: "booking_create_hold",
        surface: "kompis_customer_app",
        requires: "booking_writers_ready",
        ready: bookingWritersReady(),
        apiHint: "POST /api/booking/v2/reservations",
      },
      {
        id: "rental_hold_and_handover",
        surface: "kompis_customer_app",
        requires: "rental_durable_schema",
        ready: rentalDurableReady(),
        apiHint: "POST /api/rental/v1/reservations",
      },
      {
        id: "shared_calendar_busy_blocks",
        surface: "kompis_customer_app",
        requires: "booking_or_rental_durable",
        ready: bookingWritersReady() || rentalDurableReady(),
        apiHint: "GET /api/booking-rental/calendar",
      },
    ],
    blockers: [
      ...(BOOKING_V2_DURABLE_WRITERS_APPLIED ? [] : ["booking_writers_flag"]),
      ...(RENTAL_DURABLE_SCHEMA_APPLIED ? [] : ["rental_schema_pending_yes"]),
      "entitlement_inactive",
      "authorized_customer_workflow_smoke_pending",
    ],
    note: "Agent 2 wires Kompis actions to these APIs after entitlement; Agent 5 owns durable Core writers.",
  };
}

export function buildAgent4PageStudioHandoff() {
  return {
    contractId: "a5_to_a4_page_studio_booking_rental_v7" as const,
    pageStudioSurfacesRequested: [
      {
        id: "booking_service_page_block",
        productKey: "aipify_booking",
        readyWhen: "entitlement_and_booking_writers",
        writersReady: bookingWritersReady(),
      },
      {
        id: "rental_asset_catalog_block",
        productKey: "aipify_rental",
        readyWhen: "entitlement_and_rental_schema",
        schemaReady: rentalDurableReady(),
      },
      {
        id: "shared_availability_calendar_embed",
        productKey: "aipify_booking_rental_calendar",
        readyWhen: "shared_calendar_projection",
        projectionCodeReady: true,
        runtimeVerified: false,
      },
    ],
    blockers: [
      "page_studio_publish_requires_a4",
      "no_fixture_as_live_embed",
      ...(RENTAL_DURABLE_SCHEMA_APPLIED ? [] : ["rental_schema_pending_yes"]),
    ],
    note: "Agent 4 owns Page Studio blocks; Agent 5 provides fail-closed calendar + reservation contracts.",
  };
}

export function buildConsolidatedPeerPacket() {
  return {
    agent1: buildAgent1FamilyReadinessHandoff(),
    agent2: buildAgent2KompisWorkflowHandoff(),
    agent4: buildAgent4PageStudioHandoff(),
    connectWix: buildConnectWixOperationalMatrix(),
    runtime: buildV7RuntimeFlags(),
  };
}
