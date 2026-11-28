import {
  MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY,
  MARKETING_MATERIALS_ENTERPRISE_PROGRAMS_ACTIVATED,
} from "./constants";

/**
 * Program / tenant isolation adapter.
 * Aipify internal Partner program is the default.
 * Licensed enterprise Sales Partner programs stay fail-closed until Agent 1 proves contract.
 */
export type MarketingMaterialsProgramContext = {
  programKey: string;
  kind: "aipify_internal" | "enterprise_licensed";
  organizationId: string | null;
  ready: boolean;
  reason: string | null;
};

export function resolveMarketingMaterialsProgram(input?: {
  organizationId?: string | null;
  requestedProgramKey?: string | null;
}): MarketingMaterialsProgramContext {
  const requested = input?.requestedProgramKey?.trim() || null;
  const organizationId = input?.organizationId?.trim() || null;

  if (!requested || requested === MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY) {
    return {
      programKey: MARKETING_MATERIALS_AIPIFY_PROGRAM_KEY,
      kind: "aipify_internal",
      organizationId: null,
      ready: true,
      reason: null,
    };
  }

  if (!MARKETING_MATERIALS_ENTERPRISE_PROGRAMS_ACTIVATED) {
    return {
      programKey: requested,
      kind: "enterprise_licensed",
      organizationId,
      ready: false,
      reason: "enterprise_program_contract_not_ready",
    };
  }

  if (!organizationId) {
    return {
      programKey: requested,
      kind: "enterprise_licensed",
      organizationId: null,
      ready: false,
      reason: "organization_required",
    };
  }

  return {
    programKey: requested,
    kind: "enterprise_licensed",
    organizationId,
    ready: true,
    reason: null,
  };
}
