import type { Translator } from "@/lib/i18n/translate";
import type { KompisBedriftSubnavLabels } from "@/components/app/kompis-bedrift/KompisBedriftSubnav";
import { hubT } from "./hub-copy";

export function buildKompisBedriftSubnavLabels(t: Translator): KompisBedriftSubnavLabels {
  return {
    dashboard: t("customerApp.portalStructure.nav.kompisBedriftDashboard"),
    employees: t("customerApp.portalStructure.nav.kompisBedriftEmployees"),
    documents: t("customerApp.portalStructure.nav.kompisBedriftDocuments"),
    knowledge: t("customerApp.portalStructure.nav.kompisBedriftFaq"),
    communications: t("customerApp.portalStructure.nav.kompisBedriftComms"),
    meetings: t("customerApp.portalStructure.nav.kompisBedriftMeetings"),
    modules: t("customerApp.portalStructure.nav.kompisBedriftModules"),
    connection: t("customerApp.portalStructure.nav.kompisBedriftConnection"),
    settings: t("customerApp.portalStructure.nav.kompisBedriftSettings"),
    ariaLabel: hubT(t, "bedrift.subnavAria"),
  };
}
