export type CommercialEntitlementProvisionLabels = {
  title: string;
  subtitle: string;
  product: string;
  licenseType: string;
  capacity: string;
  lifetime: string;
  reason: string;
  prepare: string;
  preparing: string;
  executeLocked: string;
};

type Translate = (key: string) => string;

export function buildCommercialEntitlementProvisionLabels(
  t: Translate,
): CommercialEntitlementProvisionLabels {
  const p = "platform.commercialEntitlementProvision";
  return {
    title: t(`${p}.title`),
    subtitle: t(`${p}.subtitle`),
    product: t(`${p}.product`),
    licenseType: t(`${p}.licenseType`),
    capacity: t(`${p}.capacity`),
    lifetime: t(`${p}.lifetime`),
    reason: t(`${p}.reason`),
    prepare: t(`${p}.prepare`),
    preparing: t(`${p}.preparing`),
    executeLocked: t(`${p}.executeLocked`),
  };
}
