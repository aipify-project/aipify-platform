/**
 * Approved five-agent ownership (owner decision 2026-12-15).
 * Supersedes any temporary A1–A5 swimlane labels in early M0 drafts.
 * PKG-M0 is CLOSED — this map is the permanent consumer guidance.
 */

import type { MasterEngineId } from "./types";

export const APPROVED_FOUNDATION_AGENTS = [
  "agent_1_business_commercial",
  "agent_2_master_registry_orchestration",
  "agent_3_platform_control_communication",
  "agent_4_website_page_studio",
  "agent_5_booking_calendar_connect",
] as const;

export type ApprovedFoundationAgent = (typeof APPROVED_FOUNDATION_AGENTS)[number];

export type FoundationAgentAssignment = {
  agent: ApprovedFoundationAgent;
  displayName: string;
  scope: string;
  /** Primary engine IDs this agent implements against (consumes registry; does not own shared types). */
  primaryEngineIds: readonly MasterEngineId[];
  ownsSharedCoreContracts: boolean;
};

/**
 * Canonical ownership — Agent 2 alone owns shared Core contract types.
 */
export const FOUNDATION_AGENT_ASSIGNMENTS: readonly FoundationAgentAssignment[] = [
  {
    agent: "agent_1_business_commercial",
    displayName: "Agent 1: Business & Commercial Engines",
    scope: "Commerce, billing surfaces, attribution, commercial product flows (consume registry).",
    primaryEngineIds: [
      "commerce.cic",
      "billing.stripe",
      "attribution.tracking",
      "page.studio.sales_partner",
      "commercial.packages",
      "product.catalog",
      "sales_partner.commercial",
      "global.checkout",
    ],
    ownsSharedCoreContracts: false,
  },
  {
    agent: "agent_2_master_registry_orchestration",
    displayName: "Agent 2: Master Registry, Robot Foundation & Orchestration",
    scope:
      "Shared registry, robot capability contracts, orchestration adapters, Kompis execution bridge, durable design.",
    primaryEngineIds: [
      "master.structure",
      "connect.core",
      "trust.action",
      "skills.skillos",
      "kompis.bedrift",
      "companion.runtime",
    ],
    ownsSharedCoreContracts: true,
  },
  {
    agent: "agent_3_platform_control_communication",
    displayName: "Agent 3: Platform Control Center & Communication",
    scope: "Platform inventory UI, communication/email/language ops (consume inventory APIs).",
    primaryEngineIds: ["communication.ops", "presence.command_center"],
    ownsSharedCoreContracts: false,
  },
  {
    agent: "agent_4_website_page_studio",
    displayName: "Agent 4: Website & Page Studio",
    scope: "Website CMS, Kompis public/operator, Page Studio (frozen public chain rules apply).",
    primaryEngineIds: [
      "website.cms",
      "website.kompis.public",
      "kompis.bedrift",
      "page.studio.sales_partner",
    ],
    ownsSharedCoreContracts: false,
  },
  {
    agent: "agent_5_booking_calendar_connect",
    displayName: "Agent 5: Booking, Calendar & Connect",
    scope: "Booking/calendar + Connect adapters/install sync (robots remain off until YES).",
    primaryEngineIds: [
      "booking.calendar",
      "connect.core",
      "install.engine",
      "commerce.cic",
      "academy.certifications",
    ],
    ownsSharedCoreContracts: false,
  },
] as const;

export function getFoundationAgentAssignment(
  agent: ApprovedFoundationAgent,
): FoundationAgentAssignment {
  const found = FOUNDATION_AGENT_ASSIGNMENTS.find((a) => a.agent === agent);
  if (!found) {
    throw new Error(`unknown_foundation_agent:${agent}`);
  }
  return found;
}
