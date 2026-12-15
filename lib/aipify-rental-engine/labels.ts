import type { Translator } from "@/lib/i18n/translate";
import type { AipifyRentalSection } from "./config";

export type AipifyRentalLabels = {
  title: string;
  subtitle: string;
  loading: string;
  empty: string;
  refresh: string;
  principle: string;
  privacyNote: string;
  merchantPaymentNote: string;
  noRecords: string;
  companionRecommendations: string;
  capacityTitle: string;
  sections: Record<AipifyRentalSection, string>;
  stats: {
    activeReservations: string;
    assets: string;
    returnDue: string;
    maintenance: string;
    capacityUsed: string;
  };
  status: {
    draft: string;
    requested: string;
    held: string;
    pending_approval: string;
    confirmed: string;
    handover_ready: string;
    in_use: string;
    return_due: string;
    returned: string;
    maintenance: string;
    completed: string;
    cancelled: string;
    expired: string;
    extension_conflict: string;
  };
  pageStudio: {
    rentalTitle: string;
    rentalDescription: string;
  };
};

export function buildAipifyRentalLabels(t: Translator): AipifyRentalLabels {
  const p = "customerApp.aipifyRental";

  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    loading: t(`${p}.loading`),
    empty: t(`${p}.empty`),
    refresh: t(`${p}.refresh`),
    principle: t(`${p}.principle`),
    privacyNote: t(`${p}.privacyNote`),
    merchantPaymentNote: t(`${p}.merchantPaymentNote`),
    noRecords: t(`${p}.noRecords`),
    companionRecommendations: t(`${p}.companionRecommendations`),
    capacityTitle: t(`${p}.capacityTitle`),
    sections: {
      overview: t(`${p}.sections.overview`),
      calendar: t(`${p}.sections.calendar`),
      reservations: t(`${p}.sections.reservations`),
      assets: t(`${p}.sections.assets`),
      handover: t(`${p}.sections.handover`),
      maintenance: t(`${p}.sections.maintenance`),
      payments: t(`${p}.sections.payments`),
      policies: t(`${p}.sections.policies`),
      reports: t(`${p}.sections.reports`),
      connect: t(`${p}.sections.connect`),
    },
    stats: {
      activeReservations: t(`${p}.stats.activeReservations`),
      assets: t(`${p}.stats.assets`),
      returnDue: t(`${p}.stats.returnDue`),
      maintenance: t(`${p}.stats.maintenance`),
      capacityUsed: t(`${p}.stats.capacityUsed`),
    },
    status: {
      draft: t(`${p}.status.draft`),
      requested: t(`${p}.status.requested`),
      held: t(`${p}.status.held`),
      pending_approval: t(`${p}.status.pendingApproval`),
      confirmed: t(`${p}.status.confirmed`),
      handover_ready: t(`${p}.status.handoverReady`),
      in_use: t(`${p}.status.inUse`),
      return_due: t(`${p}.status.returnDue`),
      returned: t(`${p}.status.returned`),
      maintenance: t(`${p}.status.maintenance`),
      completed: t(`${p}.status.completed`),
      cancelled: t(`${p}.status.cancelled`),
      expired: t(`${p}.status.expired`),
      extension_conflict: t(`${p}.status.extensionConflict`),
    },
    pageStudio: {
      rentalTitle: t(`${p}.pageStudio.rentalTitle`),
      rentalDescription: t(`${p}.pageStudio.rentalDescription`),
    },
  };
}
