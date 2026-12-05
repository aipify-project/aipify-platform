/**
 * Tenant-scoped connection model (Phase B).
 * Credentials stay server-side references only — never returned to UI.
 */

import type { CicConnectionStatus, CicProviderId } from "./types";

export type CicConnectionRecord = {
  id: string;
  tenantId: string;
  programId: string;
  providerId: CicProviderId;
  externalAccountId: string;
  externalAccountLabel: string;
  domain: string | null;
  environment: "test" | "live";
  status: CicConnectionStatus;
  /** Opaque vault reference — never a secret. */
  credentialRef: string | null;
  scopes: readonly string[];
  verifiedAt: string | null;
  lastSuccessAt: string | null;
  nextSyncAt: string | null;
  errorClass: string | null;
  syncCursor: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Safe client projection — no credentialRef. */
export type CicConnectionPublicView = Omit<CicConnectionRecord, "credentialRef"> & {
  credentialStored: boolean;
};

export function toCicConnectionPublicView(
  row: CicConnectionRecord,
): CicConnectionPublicView {
  const { credentialRef, ...rest } = row;
  return {
    ...rest,
    credentialStored: Boolean(credentialRef),
  };
}

export type CicConnectionKpis = {
  importedProducts: number;
  activeSalesProducts: number;
  registeredSales: number;
  pendingApproval: number;
};

/** Verified empty KPIs — never dash placeholders. */
export function emptyCicConnectionKpis(): CicConnectionKpis {
  return {
    importedProducts: 0,
    activeSalesProducts: 0,
    registeredSales: 0,
    pendingApproval: 0,
  };
}

export function assertConnectionTenantBound(
  row: CicConnectionRecord,
  tenantId: string,
  programId: string,
): boolean {
  return row.tenantId === tenantId && row.programId === programId;
}
