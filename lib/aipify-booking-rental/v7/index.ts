export * from "./durable-runtime";
export * from "./durable-repository";
export * from "./rental-center";
export * from "./a1-family-readiness";

export const V7_DURABLE_RUNTIME_CONTRACT = {
  id: "AIPIFY_AGENT_5_BOOKING_RENTAL_CALENDAR_CONNECT_DURABLE_RUNTIME_ACTIVATION_V7",
  version: "1.0.0",
  preservesPr1010: true,
  productionOverlapApplied: true,
  checkoutOpenDefault: false,
  noFixtureAsLive: true,
} as const;
