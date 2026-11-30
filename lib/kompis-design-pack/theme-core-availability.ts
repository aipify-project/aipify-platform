/**
 * Agent 1 theme_core_v1 contract availability probe for Agent 2 UI.
 * Do not invent theme tokens or cherry-pick #752. Flip only when
 * lib/kompis-design-pack/theme-core-contract-v1.ts lands on main.
 */

export const THEME_CORE_CONTRACT_ON_MAIN = false as const;

export const THEME_CORE_INTERFACE_GAP = {
  status: "INTERFACE_GAP" as const,
  expectedPath: "lib/kompis-design-pack/theme-core-contract-v1.ts",
  agent1Pr: 752,
  note:
    "Agent 1 #752 is OPEN draft (Preview-ready, no Production merge). Agent 2 continues with presentation previews only; no new theme registry.",
} as const;
