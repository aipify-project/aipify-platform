/**
 * Agent 5 uses existing install/diagnostic contracts for contextual guidance.
 * Agent 2 owns the wizard; Agent 3 owns Support follow-up.
 * No SSRF, no secret display, no Support secret-store access.
 */

export const KOMPIS_INSTALL_DIAGNOSTIC_CHECKS = [
  "domain_registered",
  "license_active",
  "install_code_present",
  "runtime_connected",
  "widget_operative",
  "security_or_consent_block",
] as const;

export type KompisInstallDiagnosticCheck =
  (typeof KOMPIS_INSTALL_DIAGNOSTIC_CHECKS)[number];

export type KompisInstallDiagnosticResult = {
  check: KompisInstallDiagnosticCheck;
  status: "pass" | "fail" | "unknown";
  /** Safe, non-secret explanation for Kompis / Support. */
  explanation: string;
};

export type KompisInstallGuidanceBundle = {
  diagnostics: KompisInstallDiagnosticResult[];
  /** Code found ≠ operative widget. */
  codeFoundDistinctFromWidgetOperative: true;
  secretsExposed: false;
  supportSecretStoreAccessible: false;
  paidInstallHrefSource: "product_center_dynamic";
  hardCodedPriceForbidden: true;
  autoOrderForbidden: true;
};

export function buildKompisInstallGuidanceBundle(
  diagnostics: KompisInstallDiagnosticResult[],
): KompisInstallGuidanceBundle {
  return {
    diagnostics: diagnostics.map((row) => ({
      ...row,
      explanation: row.explanation.slice(0, 280),
    })),
    codeFoundDistinctFromWidgetOperative: true,
    secretsExposed: false,
    supportSecretStoreAccessible: false,
    paidInstallHrefSource: "product_center_dynamic",
    hardCodedPriceForbidden: true,
    autoOrderForbidden: true,
  };
}

export function sanitizeDiagnosticsForSupport(
  diagnostics: readonly KompisInstallDiagnosticResult[],
): KompisInstallDiagnosticResult[] {
  return diagnostics.map((row) => ({
    check: row.check,
    status: row.status,
    explanation: row.explanation
      .replace(/\b(?:sk|pk|rk|api)[_-][a-z0-9]{8,}\b/gi, "[redacted]")
      .replace(/\bBearer\s+\S+/gi, "[redacted]")
      .slice(0, 280),
  }));
}
