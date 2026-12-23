import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  hidePendingSellerHelpOperationalCtas,
  isPendingSellerLearningPath,
  isPendingSellerSupportPath,
  pendingSellerGettingStartedStepOpen,
  pendingSellerSupportContentPath,
  pendingSellerOperationalRouteLocked,
  publicSellerAwaitingProgramDecision,
  sellerApplicationDisplayStatusLabel,
  sellerApplicationVisibleStatusKey,
} from "./pending-seller-route-access";

const pending = {
  partnerStatus: "certification_required",
  organizationId: "org-1",
  customerStatus: "active",
  customerMarkedRemoved: false,
};

assert.equal(sellerApplicationVisibleStatusKey("certification_required"), "pending");
assert.equal(sellerApplicationVisibleStatusKey("registered"), "pending");
assert.equal(sellerApplicationVisibleStatusKey("needs_information"), "needs_information");
assert.equal(sellerApplicationVisibleStatusKey("approved"), "approved");
assert.equal(publicSellerAwaitingProgramDecision(pending), true);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "approved" }), false);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "in_academy" }), false);
assert.equal(publicSellerAwaitingProgramDecision({ ...pending, partnerStatus: "rejected" }), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/academy", pending), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/help/contact"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/messages"), true);
assert.equal(isPendingSellerSupportPath("/app/sales-partner/links"), false);
assert.equal(isPendingSellerSupportPath("/app/support/requests"), true);
assert.equal(isPendingSellerSupportPath("/app/support/requests/case-1"), true);
assert.equal(pendingSellerOperationalRouteLocked("/app/support/requests", pending), false);
assert.equal(pendingSellerSupportContentPath("/app/sales-partner"), false);
assert.equal(pendingSellerSupportContentPath("/app/sales-partner/help"), true);
assert.equal(pendingSellerSupportContentPath("/app/sales-partner/messages"), true);
assert.equal(pendingSellerSupportContentPath("/app/sales-partner/notifications"), true);
assert.equal(pendingSellerSupportContentPath("/app/sales-partner/academy"), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/links", pending), true);
assert.equal(isPendingSellerLearningPath("/app/sales-partner/tools"), true);
assert.equal(isPendingSellerLearningPath("/app/sales-partner/materials"), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/tools", pending), false);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner/materials", pending), true);
assert.equal(pendingSellerGettingStartedStepOpen("identity"), true);
assert.equal(pendingSellerGettingStartedStepOpen("payout"), true);
assert.equal(pendingSellerGettingStartedStepOpen("academy"), false);
assert.deepEqual(
  hidePendingSellerHelpOperationalCtas([
    { id: "academy", href: "/app/sales-partner/academy", cta: "Open Academy" },
    { id: "contact", href: "/app/sales-partner/help/contact", cta: "Contact" },
  ]),
  [
    { id: "academy", href: undefined, cta: undefined },
    { id: "contact", href: "/app/sales-partner/help/contact", cta: "Contact" },
  ],
);
assert.equal(pendingSellerOperationalRouteLocked("/app/sales-partner", pending), false);
assert.equal(
  pendingSellerOperationalRouteLocked("/app/sales-partner/academy", { ...pending, partnerStatus: "approved" }),
  false,
);
assert.equal(
  pendingSellerOperationalRouteLocked("/app/sales-partner/academy", { ...pending, partnerStatus: "in_academy" }),
  false,
);

const pendingStatusByLocale = {
  en: "Application under review",
  no: "Under behandling",
  sv: "Under behandling",
  da: "Under behandling",
  es: "En revisión",
  pl: "W trakcie rozpatrywania",
  uk: "На розгляді",
} as const;

for (const [locale, expected] of Object.entries(pendingStatusByLocale)) {
  const portal = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as {
    portalStructure: {
      accountProfile: { applicationUnderReview: string };
      sellerApplication: { statuses: { pending: string; under_review: string } };
    };
  };
  const shell = JSON.parse(readFileSync(join(process.cwd(), `locales/${locale}/shell.json`), "utf8")) as {
    licenseSidebar: { sellerApplicationPendingStatus: string };
  };

  assert.equal(portal.portalStructure.accountProfile.applicationUnderReview, expected, locale);
  assert.equal(
    sellerApplicationDisplayStatusLabel("pending", (key) => {
      if (key.endsWith("applicationUnderReview")) {
        return portal.portalStructure.accountProfile.applicationUnderReview;
      }
      if (key.endsWith("statuses.pending")) return portal.portalStructure.sellerApplication.statuses.pending;
      if (key.endsWith("statuses.under_review")) {
        return portal.portalStructure.sellerApplication.statuses.under_review;
      }
      return key;
    }),
    expected,
    locale,
  );
  if (locale !== "en") {
    assert.equal(portal.portalStructure.sellerApplication.statuses.pending, expected, locale);
    assert.equal(portal.portalStructure.sellerApplication.statuses.under_review, expected, locale);
    assert.equal(shell.licenseSidebar.sellerApplicationPendingStatus, expected, locale);
  }
}

const pendingHomeCopyNeedles = {
  en: "under review",
  no: "under behandling",
  sv: "under behandling",
  da: "under behandling",
  es: "en revisión",
  pl: "w trakcie rozpatrywania",
  uk: "на розгляді",
} as const;

for (const [locale, needle] of Object.entries(pendingHomeCopyNeedles)) {
  const portal = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as {
    portalStructure: {
      sellerApplication: {
        nextPending: string;
        homeAttentionBody: string;
        homeAttentionTitle: string;
        homeStatus: string;
        profileBody: string;
      };
    };
  };
  const copy = portal.portalStructure.sellerApplication;
  assert.match(copy.homeStatus.toLowerCase(), new RegExp(needle), locale);
  if (locale === "en") {
    assert.match(copy.nextPending.toLowerCase(), /under review/);
    assert.match(copy.homeAttentionTitle.toLowerCase(), /under review/);
    assert.match(copy.homeAttentionBody.toLowerCase(), /under review|being reviewed/);
    assert.match(copy.profileBody.toLowerCase(), /under review/);
  } else {
    for (const value of [copy.nextPending, copy.homeAttentionBody, copy.homeAttentionTitle, copy.homeStatus, copy.profileBody]) {
      assert.match(value.toLowerCase(), new RegExp(needle), locale);
      assert.doesNotMatch(value, /til vurdering|granskas|weryfikacji|розглядають|being reviewed|søknaden behandles|ansökan behandlas|ansøgningen behandles/);
    }
  }
  const growth = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/growthPartners.json`), "utf8"),
  ) as Record<string, unknown>;
  const findPendingBody = (node: unknown): string | null => {
    if (!node || typeof node !== "object") return null;
    if ("applicationPendingBody" in (node as Record<string, unknown>)) {
      const value = (node as Record<string, unknown>).applicationPendingBody;
      return typeof value === "string" ? value : null;
    }
    for (const child of Object.values(node as Record<string, unknown>)) {
      const found = findPendingBody(child);
      if (found) return found;
    }
    return null;
  };
  const pendingBody = findPendingBody(growth);
  assert.ok(pendingBody, locale);
  assert.match(pendingBody.toLowerCase(), new RegExp(needle), locale);
  assert.doesNotMatch(pendingBody, /being reviewed|til vurdering|granskas/);
  const partners = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/partnersPortal.json`), "utf8"),
  ) as {
    certifiedSalesPartner: {
      academyHub: { pendingApplication: string };
      workspace: { pending: { under_review: { title: string; body: string } } };
    };
  };
  const pendingApplication = partners.certifiedSalesPartner.academyHub.pendingApplication.toLowerCase();
  assert.match(pendingApplication, new RegExp(needle), locale);
  assert.match(pendingApplication, /academy/, locale);
  assert.doesNotMatch(
    pendingApplication,
    /start training now|starte opplæringen nå|börja utbildningen nu|starte oplæringen nu|empezar la formación|rozpocząć szkolenie|розпочати навчання/,
  );
  const underReview = partners.certifiedSalesPartner.workspace.pending.under_review;
  assert.match(underReview.title.toLowerCase(), new RegExp(needle), locale);
  assert.doesNotMatch(underReview.body, /Platform|til vurdering|granskas/);
  assert.match(underReview.body.toLowerCase(), /certif|sertif|certifier|certyfik|сертиф/);
  const growthApproved = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/growthPartners.json`), "utf8"),
  ) as {
    salesPartnerCommercial: {
      approvedSeller: { workspacePendingReviewBody?: string; workspacePendingReviewTitle?: string };
    };
  };
  const workspacePending = growthApproved.salesPartnerCommercial.approvedSeller.workspacePendingReviewBody;
  const workspacePendingTitle =
    growthApproved.salesPartnerCommercial.approvedSeller.workspacePendingReviewTitle;
  assert.ok(workspacePending, locale);
  assert.ok(workspacePendingTitle, locale);
  assert.equal(workspacePendingTitle, underReview.title, locale);
  assert.match(workspacePendingTitle.toLowerCase(), new RegExp(needle), locale);
  assert.doesNotMatch(
    workspacePendingTitle,
    /til vurdering|granskas|weryfikacji|розглядають|being reviewed/,
  );
  assert.match(workspacePending.toLowerCase(), /certif|sertif|certifier|certyfik|сертиф/, locale);
  assert.doesNotMatch(
    workspacePending,
    /open once you are approved|åpnes når du er godkjent|öppnas när du är godkänd|åbnes, når du er godkendt|se abren cuando reciba la aprobación|otwierają się po zatwierdzeniu|відкриваються після схвалення/,
  );
}

const academyDeniedByLocale = {
  no: "Du har ikke tilgang til kundeakademiet.",
  sv: "Du har inte behörighet att öppna kundakademin.",
  da: "Du har ikke adgang til kundeakademiet.",
  es: "No tiene permiso para acceder a la academia de clientes.",
  pl: "Nie masz uprawnień do akademii klienta.",
  uk: "У вас немає дозволу на доступ до академії клієнта.",
} as const;

for (const [locale, expected] of Object.entries(academyDeniedByLocale)) {
  const portal = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as {
    portalStructure: {
      customerAcademy: {
        title: string;
        accessDenied: string;
        backToSupport: string;
        sections: { gettingStarted: string };
      };
      supportRequests: { back: string; filters: { status: string }; priorities: { medium: string } };
    };
  };
  assert.equal(portal.portalStructure.customerAcademy.accessDenied, expected, locale);
  assert.doesNotMatch(portal.portalStructure.customerAcademy.accessDenied, /You do not have permission/);
  assert.doesNotMatch(portal.portalStructure.customerAcademy.sections.gettingStarted, /Getting Started/);
  assert.doesNotMatch(portal.portalStructure.customerAcademy.backToSupport, /\bSupport\b/);
  assert.doesNotMatch(portal.portalStructure.customerAcademy.title, /Learning & Academy/);
  assert.doesNotMatch(portal.portalStructure.customerAcademy.title, /Customer Academy/);
  assert.doesNotMatch(portal.portalStructure.supportRequests.filters.status, /^Status$/);
  if (locale === "sv") assert.equal(portal.portalStructure.supportRequests.back, "Tillbaka");
  if (locale === "da") assert.equal(portal.portalStructure.supportRequests.back, "Tilbage");
  if (locale === "no") assert.equal(portal.portalStructure.supportRequests.back, "Tilbake");
}

const noSupport = JSON.parse(
  readFileSync(join(process.cwd(), "locales/no/customer-app/portalStructure.json"), "utf8"),
) as { portalStructure: { supportRequests: { priorities: { medium: string } } } };
assert.equal(noSupport.portalStructure.supportRequests.priorities.medium, "Vanlig");
assert.equal(
  JSON.parse(readFileSync(join(process.cwd(), "locales/no/common.json"), "utf8")).systemNotice.contactSupport,
  "Kontakt kundeservice",
);

const daSupport = JSON.parse(
  readFileSync(join(process.cwd(), "locales/da/customer-app/portalStructure.json"), "utf8"),
) as {
  portalStructure: {
    supportRequests: {
      filters: { search: string };
      card: { createdBy: string; created: string; updated: string };
      detail: { reopenCase: string; attachments: string; noAttachments: string };
      priorities: { high: string };
      priorityHints: { medium: string };
      form: { titlePlaceholder: string; productNone: string };
    };
  };
};
assert.equal(daSupport.portalStructure.supportRequests.filters.search, "Søg");
assert.equal(daSupport.portalStructure.supportRequests.card.createdBy, "Oprettet af");
assert.equal(daSupport.portalStructure.supportRequests.detail.reopenCase, "Genåbn sag");
assert.equal(daSupport.portalStructure.supportRequests.detail.noAttachments, "Ingen vedhæftninger");
assert.equal(daSupport.portalStructure.supportRequests.priorities.high, "Høj");
assert.equal(
  daSupport.portalStructure.supportRequests.priorityHints.medium,
  "Almindelig prioritet for de fleste henvendelser.",
);
assert.doesNotMatch(daSupport.portalStructure.supportRequests.card.createdBy, /Opprettet/);
assert.doesNotMatch(daSupport.portalStructure.supportRequests.form.titlePlaceholder, /oppsummering/);

const svSupport = JSON.parse(
  readFileSync(join(process.cwd(), "locales/sv/customer-app/portalStructure.json"), "utf8"),
) as {
  portalStructure: {
    supportRequests: {
      detail: { description: string; reopenCase: string; noAttachments: string };
    };
  };
};
assert.equal(svSupport.portalStructure.supportRequests.detail.description, "Beskrivning");
assert.equal(svSupport.portalStructure.supportRequests.detail.reopenCase, "Återöppna ärende");
assert.equal(svSupport.portalStructure.supportRequests.detail.noAttachments, "Inga bilagor");

const gettingStartedFaqByLocale = {
  no: "Vanlige spørsmål om Kom i gang",
  sv: "Vanliga frågor om Kom igång",
  da: "Ofte stillede spørgsmål om Kom i gang",
  es: "Preguntas frecuentes de Primeros pasos",
  pl: "Najczęstsze pytania o Pierwsze kroki",
  uk: "Поширені запитання про початок роботи",
} as const;

for (const [locale, expected] of Object.entries(gettingStartedFaqByLocale)) {
  const portal = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/customer-app/portalStructure.json`), "utf8"),
  ) as {
    portalStructure: {
      gettingStarted: {
        faq: { title: string; whatIs: string; whatIsAnswer: string; revisitAnswer: string };
      };
    };
  };
  assert.equal(portal.portalStructure.gettingStarted.faq.title, expected, locale);
  assert.doesNotMatch(portal.portalStructure.gettingStarted.faq.title, /Getting Started/);
  assert.doesNotMatch(portal.portalStructure.gettingStarted.faq.whatIs, /What is Getting Started/);
  assert.doesNotMatch(portal.portalStructure.gettingStarted.faq.whatIsAnswer, /helps organizations/);
  assert.doesNotMatch(portal.portalStructure.gettingStarted.faq.revisitAnswer, /^Yes\./);
}


const sellerRoleByLocale = {
  en: "Sales Partner",
  no: "Salgspartner",
  sv: "Försäljningspartner",
  da: "Salgspartner",
  es: "Sales Partner",
  pl: "Partner sprzedaży",
  uk: "Партнер з продажів",
} as const;

for (const [locale, expected] of Object.entries(sellerRoleByLocale)) {
  const shell = JSON.parse(readFileSync(join(process.cwd(), `locales/${locale}/shell.json`), "utf8")) as {
    licenseSidebar: { sellerProgram: string; sellerRoleGrowthPartner: string };
  };
  assert.equal(shell.licenseSidebar.sellerProgram, expected, locale);
  if (locale !== "en") {
    assert.equal(shell.licenseSidebar.sellerRoleGrowthPartner, expected, locale);
    assert.doesNotMatch(shell.licenseSidebar.sellerRoleGrowthPartner, /Growth Partner/);
  }
}

const layoutLabels = readFileSync(join(process.cwd(), "lib/app/layout-shell-labels.ts"), "utf8");
assert.match(layoutLabels, /sellerRoleGrowthPartner: t\(`\$\{p\}\.sellerProgram`\)/);

const pendingCopyNeedles = [
  /sales links and commissions open once you are approved/i,
  /create sales links once you are approved/i,
  /salgslenker og provisjon åpnes når du er godkjent/i,
  /lage salgslenker når du er godkjent/i,
  /försäljningslänkar och provision öppnas när du är godkänd/i,
  /skapa försäljningslänkar när du är godkänd/i,
  /salgslinks og provision åbnes, når du er godkendt/i,
  /oprette salgslinks, når du er godkendt/i,
  /linki sprzedażowe i prowizje zostaną odblokowane po zatwierdzeniu/i,
  /tworzyć linki sprzedażowe/i,
  /посилання для продажів і комісії відкриються після схвалення/i,
  /створювати посилання для продажу/i,
  /enlaces de venta y las comisiones se abren cuando seas aprobado/i,
  /crear enlaces de venta cuando te aprueben/i,
] as const;

for (const locale of ["en", "no", "sv", "da", "pl", "uk", "es"] as const) {
  const partners = JSON.parse(
    readFileSync(join(process.cwd(), `locales/${locale}/partnersPortal.json`), "utf8"),
  ) as {
    certifiedSalesPartner: {
      workspace: { pending: { under_review: { body: string } } };
      overview: { nextBody: { awaiting_approval: string } };
    };
  };
  const pendingBody = partners.certifiedSalesPartner.workspace.pending.under_review.body;
  const nextBody = partners.certifiedSalesPartner.overview.nextBody.awaiting_approval;
  const certificationWord = /certif|sertif|certyfik|сертиф/i;
  assert.match(pendingBody, certificationWord, `${locale} pending body names certification`);
  assert.match(nextBody, certificationWord, `${locale} next step names certification`);
  for (const needle of pendingCopyNeedles) {
    assert.doesNotMatch(pendingBody, needle, `${locale} pending body`);
    assert.doesNotMatch(nextBody, needle, `${locale} next step`);
  }
}

console.log("pending-seller-route-access.test.ts: ok");
