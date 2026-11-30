import type { Translator } from "@/lib/i18n/translate";

const P = "customerApp.portalStructure.productHubs";

export function hubT(t: Translator, key: string): string {
  return t(`${P}.${key}`);
}

export type HubLicenseStatusLabels = {
  active: string;
  lifetime: string;
  paused: string;
  suspended: string;
  cancelled: string;
  expired: string;
  unknown: string;
};

export function hubCommon(t: Translator) {
  return {
    home: hubT(t, "common.home"),
    breadcrumb: hubT(t, "common.breadcrumb"),
    orgFallback: hubT(t, "common.orgFallback"),
    backToBedrift: hubT(t, "common.backToBedrift"),
    backToAccount: hubT(t, "common.backToAccount"),
    statusReady: hubT(t, "common.statusReady"),
    openWorkspace: hubT(t, "common.openWorkspace"),
    licenseStatus: {
      active: hubT(t, "common.licenseStatus.active"),
      lifetime: hubT(t, "common.licenseStatus.lifetime"),
      paused: hubT(t, "common.licenseStatus.paused"),
      suspended: hubT(t, "common.licenseStatus.suspended"),
      cancelled: hubT(t, "common.licenseStatus.cancelled"),
      expired: hubT(t, "common.licenseStatus.expired"),
      unknown: hubT(t, "common.licenseStatus.unknown"),
    } satisfies HubLicenseStatusLabels,
  };
}
