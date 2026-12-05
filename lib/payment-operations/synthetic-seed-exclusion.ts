/**
 * Phase265 bootstrap seed fingerprints (Finance Center operative KPI exclusion).
 * Core archival YES pack removes these from operative tables; this filter keeps
 * Platform Payment Ops honest until / after that SQL is owner-approved.
 */
export const PHASE265_SYNTHETIC_SETTLEMENT_IDS = [
  "211e5011-c0a7-48b3-88ca-86f8c90fca2f",
  "54fff35a-b90f-4bf9-9b4b-890bb2c26437",
  "55c2c960-088a-4115-b511-28a7746c956d",
  "9d6aefe9-0ac9-4ac7-a7ac-07217c783675",
  "90ace4f6-60b7-44e9-934c-76ad23f7d1e4",
  "a60686f2-9be4-4386-8cb8-b6accf417ffb",
] as const;

export const PHASE265_SYNTHETIC_ALERT_IDS = [
  "7676b9b8-25bb-48a9-a7eb-2cf462c1a9ed",
  "cd2775fa-bbf2-4ce9-8542-2123934e4ea9",
  "e0d1dc40-dae4-4022-917c-bb82c754d93d",
  "f6e3707f-f0ca-414d-bae3-f3aecdb0cb48",
] as const;

export const PHASE265_SYNTHETIC_SETTLEMENT_REFERENCES = [
  "STRIPE-SETTLE-TODAY",
  "KLARNA-SETTLE-TODAY",
  "VIPPS-SETTLE-TODAY",
  "DNB-SETTLE-TODAY",
  "STRIPE-SETTLE-YDAY",
  "KLARNA-SETTLE-FAILED",
] as const;

export const PHASE265_SYNTHETIC_ALERT_TITLES = [
  "Klarna settlement delay",
  "Stripe operational",
  "Vipps webhooks receiving",
  "DNB Invoice channel active",
] as const;

const settlementIdSet = new Set<string>(PHASE265_SYNTHETIC_SETTLEMENT_IDS);
const alertIdSet = new Set<string>(PHASE265_SYNTHETIC_ALERT_IDS);
const settlementRefSet = new Set<string>(PHASE265_SYNTHETIC_SETTLEMENT_REFERENCES);
const alertTitleSet = new Set<string>(PHASE265_SYNTHETIC_ALERT_TITLES);

export function isPhase265SyntheticSettlement(row: {
  id?: string | null;
  reference?: string | null;
}): boolean {
  if (row.id && settlementIdSet.has(row.id)) return true;
  if (row.reference && settlementRefSet.has(row.reference)) return true;
  return false;
}

export function isPhase265SyntheticAlert(row: {
  id?: string | null;
  title?: string | null;
}): boolean {
  if (row.id && alertIdSet.has(row.id)) return true;
  if (row.title && alertTitleSet.has(row.title)) return true;
  return false;
}
