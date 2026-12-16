export * from "./operational-status";
export * from "./rental-center";

export const V6_OPERATIONAL_COMPLETION_CONTRACT = {
  id: "AIPIFY_AGENT_5_ENTERPRISE_BOOKING_RENTAL_CALENDAR_CONNECT_OPERATIONAL_COMPLETION_V6",
  version: "1.0.0",
  preservesPr1000: true,
  preservesPr1003: true,
  noParallelEngines: true,
  checkoutOpenDefault: false,
} as const;
