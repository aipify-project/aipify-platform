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
  confirmActivate: string;
  confirming: string;
  revoke: string;
  revoking: string;
  assignTitle: string;
  productsHeading: string;
  durationHeading: string;
  duration14: string;
  duration30: string;
  duration90: string;
  duration365: string;
  durationLifetime: string;
  freeGrantNote: string;
  previewHeading: string;
  confirmationHeading: string;
  confirmationProduct: string;
  confirmationDuration: string;
  confirmationCapacity: string;
  confirmationExpiry: string;
  confirmationAmount: string;
  confirmationAmountZero: string;
  confirmationReason: string;
  confirmationPlan: string;
  capacityUnitSites: string;
  capacityUnitSeats: string;
  capacityUnitEmployees: string;
  capacityUnitGeneric: string;
  planHeading: string;
  statusGrantable: string;
  statusSiteScoped: string;
  statusDependency: string;
  statusCoreExtension: string;
  statusNotApplicable: string;
  successGranted: string;
  successRevoked: string;
  catalogLoading: string;
  catalogUnavailable: string;
  selectPlan: string;
  dependsOn: string;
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
    confirmActivate: t(`${p}.confirmActivate`),
    confirming: t(`${p}.confirming`),
    revoke: t(`${p}.revoke`),
    revoking: t(`${p}.revoking`),
    assignTitle: t(`${p}.assignTitle`),
    productsHeading: t(`${p}.productsHeading`),
    durationHeading: t(`${p}.durationHeading`),
    duration14: t(`${p}.duration14`),
    duration30: t(`${p}.duration30`),
    duration90: t(`${p}.duration90`),
    duration365: t(`${p}.duration365`),
    durationLifetime: t(`${p}.durationLifetime`),
    freeGrantNote: t(`${p}.freeGrantNote`),
    previewHeading: t(`${p}.previewHeading`),
    confirmationHeading: t(`${p}.confirmationHeading`),
    confirmationProduct: t(`${p}.confirmationProduct`),
    confirmationDuration: t(`${p}.confirmationDuration`),
    confirmationCapacity: t(`${p}.confirmationCapacity`),
    confirmationExpiry: t(`${p}.confirmationExpiry`),
    confirmationAmount: t(`${p}.confirmationAmount`),
    confirmationAmountZero: t(`${p}.confirmationAmountZero`),
    confirmationReason: t(`${p}.confirmationReason`),
    confirmationPlan: t(`${p}.confirmationPlan`),
    capacityUnitSites: t(`${p}.capacityUnitSites`),
    capacityUnitSeats: t(`${p}.capacityUnitSeats`),
    capacityUnitEmployees: t(`${p}.capacityUnitEmployees`),
    capacityUnitGeneric: t(`${p}.capacityUnitGeneric`),
    planHeading: t(`${p}.planHeading`),
    statusGrantable: t(`${p}.statusGrantable`),
    statusSiteScoped: t(`${p}.statusSiteScoped`),
    statusDependency: t(`${p}.statusDependency`),
    statusCoreExtension: t(`${p}.statusCoreExtension`),
    statusNotApplicable: t(`${p}.statusNotApplicable`),
    successGranted: t(`${p}.successGranted`),
    successRevoked: t(`${p}.successRevoked`),
    catalogLoading: t(`${p}.catalogLoading`),
    catalogUnavailable: t(`${p}.catalogUnavailable`),
    selectPlan: t(`${p}.selectPlan`),
    dependsOn: t(`${p}.dependsOn`),
  };
}
