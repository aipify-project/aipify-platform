import type { PartnerAdvisorLabels } from "@/components/marketing/PartnerAdvisorCard";
import type { HumanVerificationLabels } from "@/lib/system-notice/types";

export type GrowthPartnerKeyPoint = { text: string };

export type GrowthPartnerFormLabels = {
  title: string;
  intro?: string;
  stepAbout: string;
  stepBusiness: string;
  stepAccount: string;
  stepCounter: string;
  continue: string;
  back: string;
  password: string;
  passwordConfirm: string;
  fullName: string;
  professionalRole: string;
  professionalRoleOptional: string;
  companyName: string;
  businessRegistrationNumber: string;
  businessRegistrationHelper: string;
  businessRegistrationHelpers: Record<string, string>;
  country: string;
  countryOptions: Record<string, string>;
  address: string;
  website: string;
  websiteOptional: string;
  market: string;
  marketOptional: string;
  experience: string;
  experienceOptional: string;
  salesBackground: string;
  salesBackgroundHelp: string;
  salesBackgroundOptional: string;
  gender: string;
  genderOptional: string;
  genderNone: string;
  genderFemale: string;
  genderMale: string;
  genderOther: string;
  genderPreferNot: string;
  genderUseNote: string;
  phoneCountryCode: string;
  phoneNumber: string;
  email: string;
  checkboxRegisteredBusiness: string;
  checkboxCertification: string;
  checkboxInfoAccurate: string;
  checkboxTerms: string;
  termsLinkLabel: string;
  submit: string;
  submitting: string;
  errorGeneric: string;
  errorPasswordMismatch: string;
  errorRequired: string;
  errorExistingAccount: string;
  signInToContinueCta: string;
  errorEmailConfirmRequired: string;
  errorSignInRequired: string;
  signedInHint: string;
  /** Shown only when the visitor is not signed in. */
  signedOutHint?: string;
  onboardingThanks: string;
  onboardingThanksFallback: string;
  onboardingSetup: string;
  onboardingKompis: string;
  onboardingRequest: string;
  onboardingRequestKompis: string;
  onboardingReceived: string;
  onboardingProgressLabel: string;
  onboardingMascotAlt: string;
  passwordStrength: {
    weak: string;
    fair: string;
    good: string;
    strong: string;
    match: string;
    mismatch: string;
  };
  legalNote: string;
  successTitle: string;
  successBody: string;
  successReferenceLabel: string;
  successNextStepsTitle: string;
  successNextSteps: string[];
  successContact: string;
  successPortalCta: string;
};

export type GrowthPartnerBenefitCard = {
  title: string;
  body: string;
  icon: string;
};

export type GrowthPartnerProductCard = {
  name: string;
  body: string;
  href: string;
  audience?: string;
  benefits?: string;
  cta?: string;
  imageSrc?: string;
  imageKey?: string;
  imageAlt?: string;
};

export type GrowthPartnersPageRedesignLabels = {
  meta: { title: string; description: string };
  hero: {
    eyebrow: string;
    headline: string;
    secondaryHeadline?: string;
    copy: string;
    freeBadge: string;
    supportingLine: string;
    primaryCta: string;
    secondaryCta: string;
    brandSignature?: string;
    keyPoints: GrowthPartnerKeyPoint[];
    trustStatus?: string[];
    whatHappensNext?: { title: string; steps: string[] };
  };
  form: GrowthPartnerFormLabels;
  benefits: {
    title: string;
    items: GrowthPartnerBenefitCard[];
  };
  /** Legacy split retained for parsers; prefer `benefits`. */
  split?: {
    youBuild: { title: string; items: string[] };
    aipifyProvides: { title: string; items: string[] };
  };
  products: {
    title: string;
    body: string;
    items: GrowthPartnerProductCard[];
    footnote: string;
    audienceLabel?: string;
    benefitsLabel?: string;
    learnMoreLabel?: string;
  };
  portalPreview: {
    title: string;
    subtitle: string;
    chromeLabel: string;
    illustrationCaption: string;
    tabs: { leads: string; commissions: string; certification: string; resources: string };
    previewNote?: string;
    capabilities?: Array<{ title: string; body: string; icon?: string }>;
    leads: { heading: string; rows: Array<{ label: string; value: string }> };
    commissions: { heading: string; rows: Array<{ label: string; value: string }> };
    certification: { heading: string; modules: Array<{ name: string; status: string }> };
    resources: { heading: string; items: string[] };
  };
  journey: {
    title: string;
    steps: Array<{ title: string; description: string; icon?: string }>;
  };
  certification?: {
    title: string;
    intro: string;
    topics: string[];
    note: string;
  };
  commission: {
    title: string;
    intro: string;
    rulesTitle: string;
    rules: string[];
    lifecycleTitle: string;
    lifecycleStages: string[];
    exampleTitle: string;
    exampleRows: Array<{ label: string; value: string }>;
    disclaimer: string;
    calculator: {
      title: string;
      salesLabel: string;
      amountLabel: string;
      monthlyTotal: string;
      annualTotal: string;
      computeHint: string;
      invalid?: string;
      disclaimer: string;
    };
  };
  requirements: {
    title: string;
    cards: Array<{ title: string; body: string; icon?: string }>;
    checklistTitle: string;
    checklistItems: string[];
    copy: string;
  };
  support: {
    title: string;
    body: string;
    cta: string;
    href: string;
  };
  businessModel?: {
    title: string;
    intro: string;
    columns: Array<{ title: string; items: string[] }>;
  };
  faq: { title: string; items: Array<{ question: string; answer: string }> };
  finalCta: {
    title: string;
    subtitle: string;
    primary: string;
    secondary: string;
    brandSignature?: string;
  };
  partnerAdvisor?: PartnerAdvisorLabels;
  footerNote: string;
  distinctFromSalesPartner: string;
};

export type GrowthPartnersPageLabels = GrowthPartnersPageRedesignLabels;

export type GrowthPartnersPageContentProps = {
  labels: GrowthPartnersPageRedesignLabels;
  verificationLabels: HumanVerificationLabels;
};
