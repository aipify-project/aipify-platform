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
  assignTitle: string;
  productsHeading: string;
  durationHeading: string;
  productKompisWeb: string;
  productKompisBedrift: string;
  productSalesPartner: string;
  productDesignPack: string;
  duration14: string;
  duration30: string;
  duration90: string;
  duration365: string;
  durationLifetime: string;
  freeGrantNote: string;
  previewHeading: string;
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
    assignTitle: t(`${p}.assignTitle`),
    productsHeading: t(`${p}.productsHeading`),
    durationHeading: t(`${p}.durationHeading`),
    productKompisWeb: t(`${p}.productKompisWeb`),
    productKompisBedrift: t(`${p}.productKompisBedrift`),
    productSalesPartner: t(`${p}.productSalesPartner`),
    productDesignPack: t(`${p}.productDesignPack`),
    duration14: t(`${p}.duration14`),
    duration30: t(`${p}.duration30`),
    duration90: t(`${p}.duration90`),
    duration365: t(`${p}.duration365`),
    durationLifetime: t(`${p}.durationLifetime`),
    freeGrantNote: t(`${p}.freeGrantNote`),
    previewHeading: t(`${p}.previewHeading`),
  };
}
