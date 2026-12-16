export * from "./operational-status";
export * from "./rental-center";
export * from "./a1-purchase-menu-activation";

export const V6_OPERATIONAL_COMPLETION_CONTRACT = {
  id: "AIPIFY_AGENT_5_ENTERPRISE_BOOKING_RENTAL_CALENDAR_CONNECT_OPERATIONAL_COMPLETION_V6",
  version: "1.1.0",
  preservesPr1000: true,
  preservesPr1003: true,
  preservesPr1008: true,
  noParallelEngines: true,
  checkoutOpenDefault: false,
  productionOverlapSqlApplied: false,
  nonProductionOverlapVerified: true,
} as const;

export const V6_OVERLAP_SQL_OWNER_YES_TOKEN =
  "YES_BOOKING_RENTAL_V6_OVERLAP_SAFETY_SQL_PRODUCTION_CORE_AIPIFY_GROUP_AS" as const;
