/**
 * Aipify Booking / Rental / Calendar / Connect — Final Operational Completion V5
 * Reuses V4 shared Core + appointment-booking-engine v2. No parallel engines.
 */

export * from "./booking-product";
export * from "./rental-product";
export * from "./calendar-views";
export * from "./kompis-receptionist";
export * from "./page-studio-runtime";
export * from "./connect-completion";
export * from "./commercial-activation";
export * from "./a3-comms-handoff";
export * from "./operational-runtime";

export const V5_COMPLETION_CONTRACT = {
  id: "AIPIFY_ENTERPRISE_BOOKING_RENTAL_CALENDAR_CONNECT_FINAL_OPERATIONAL_COMPLETION_V5",
  version: "1.0.0",
  preservesPr990: true,
  parallelEnginesForbidden: true,
  checkoutOpenDefault: false,
  websiteKompisPublicChainFrozen: true,
} as const;
