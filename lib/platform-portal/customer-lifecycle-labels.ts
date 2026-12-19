import type { Translator } from "@/lib/i18n/translate";

export type PlatformCustomerLifecycleLabels = {
  title: string;
  reasonLabel: string;
  reasonPlaceholder: string;
  confirm: string;
  cancel: string;
  suspend: string;
  reactivate: string;
  close: string;
  archive: string;
  restore: string;
  suspendConsequence: string;
  reactivateConsequence: string;
  closeConsequence: string;
  archiveConsequence: string;
  restoreConsequence: string;
  success: string;
  errorGeneric: string;
  errorPending: string;
  errorProtected: string;
};

export function buildPlatformCustomerLifecycleLabels(
  t: Translator,
): PlatformCustomerLifecycleLabels {
  const d = "platform.customers.detail.lifecycle";
  return {
    title: t(`${d}.title`),
    reasonLabel: t(`${d}.reasonLabel`),
    reasonPlaceholder: t(`${d}.reasonPlaceholder`),
    confirm: t(`${d}.confirm`),
    cancel: t(`${d}.cancel`),
    suspend: t(`${d}.suspend`),
    reactivate: t(`${d}.reactivate`),
    close: t(`${d}.close`),
    archive: t(`${d}.archive`),
    restore: t(`${d}.restore`),
    suspendConsequence: t(`${d}.suspendConsequence`),
    reactivateConsequence: t(`${d}.reactivateConsequence`),
    closeConsequence: t(`${d}.closeConsequence`),
    archiveConsequence: t(`${d}.archiveConsequence`),
    restoreConsequence: t(`${d}.restoreConsequence`),
    success: t(`${d}.success`),
    errorGeneric: t(`${d}.errorGeneric`),
    errorPending: t(`${d}.errorPending`),
    errorProtected: t(`${d}.errorProtected`),
  };
}
