/**
 * Seller Kompis guidance — Aipify own seller (growth_partner) vs tenant merchant seller.
 * Never invents commission amounts, settlement balances, or exam answers.
 * Economic outcomes require Core ledger evidence (Agent 1 contracts).
 */

import type { PlatformKompisWorkspace } from "./scope";

export type SellerGuidanceAnswer = {
  ok: true;
  answer: string;
  confidence: "moderate";
  sourceId: string;
  sourceLabel: string;
  actionKeys: string[];
};

/** Sealed Agent 1 own-seller commission timing — rule text only, not a balance claim. */
export const AIPIFY_OWN_SELLER_COMMISSION_RULES_EN =
  "Aipify own-seller commission timing (Core contract): monthly plans earn after the second paid period; annual and one-time earn on the first confirmed payment; renewals do not create new commission. Open Commission / Settlement in your seller portal for live pending, earned, and settled status — never rely on chat estimates.";

export function isSellerOperationsQuery(message: string): boolean {
  const q = message.trim().toLowerCase();
  if (!q) return false;
  const sellerCue =
    /\b(selger\w*|seller|sertifisert|certified|salg\w*|sales)\b/.test(q) ||
    /provisjon\w*/.test(q) ||
    /\bcommission\b/.test(q);
  const sellerOps =
    /\b(commission|provision|settlement|oppgjør|payout|sales\s*links?|salgslenk\w*|referral|henvisning|product\s*links?)\b/.test(
      q,
    ) ||
    /provisjon\w*/.test(q) ||
    /\butbetal\w*/.test(q) ||
    (/\b(pending|earned|settled)\b/.test(q) && sellerCue);
  const sellerSupport =
    /\b(katalog|catalog|marketing|salgsmateriell|academy|opplæring|training)\b/.test(q) && sellerCue;
  return (
    sellerOps ||
    sellerSupport ||
    /\b(how|hvordan|where|hvor).+\b(earn|tjene\w*|commission|provisjon\w*|links?|lenke[r]?)\b/.test(q)
  );
}

/** Personal address / profile edit in Selgerpanel (Agent 1 canonical /app/profile). */
export function isSellerAddressChangeQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;
  return (
    /\b(adresse\w*|address\w*|adres\w*|адрес\w*|direcci[oó]n)\b/.test(q) &&
    /\b(endre|change|edit|update|ändra|ændre|zmien|змінити|cambiar|kan jeg|can i|may i)\b/.test(q)
  );
}

export function buildSellerAddressGuidanceAnswer(locale: string): SellerGuidanceAnswer {
  const isNo = locale === "no" || locale === "nb";
  const isSv = locale === "sv";
  const isDa = locale === "da";
  const answer = isNo
    ? "Ja — du kan endre personlig adresse i Min profil. Åpne Profil, oppdater adressen og lagre. Når adressen er fullstendig lagret, kan den låses; da ber du om retting for å låse opp. Utbetalingsinformasjon ligger under fanen Utbetaling på samme profilside."
    : isSv
      ? "Ja — du kan ändra personlig adress i Min profil. Öppna Profil, uppdatera adressen och spara. När adressen är komplett sparad kan den låsas; då begär du rättelse för att låsa upp. Utbetalningsuppgifter finns under fliken Utbetalning på samma profilsida."
      : isDa
        ? "Ja — du kan ændre personlig adresse i Min profil. Åbn Profil, opdater adressen og gem. Når adressen er fuldstændigt gemt, kan den låses; så anmoder du om rettelse for at låse op. Udbetalingsoplysninger ligger under fanen Udbetaling på samme profilside."
        : "Yes — you can change your personal address in My profile. Open Profile, update the address, and save. When the address is fully saved it may lock; then request a correction to unlock. Payout details are under the Payout tab on the same profile page.";

  return {
    ok: true,
    answer,
    confidence: "moderate",
    sourceId: "seller-profile-address",
    sourceLabel: "Profile",
    actionKeys: ["sellerProfile"],
  };
}

export function buildSellerWorkspaceGuidanceAnswer(input: {
  workspace: Extract<PlatformKompisWorkspace, "growth_partner" | "merchant_sales_partner">;
  locale: string;
  message: string;
}): SellerGuidanceAnswer | null {
  if (!isSellerOperationsQuery(input.message)) return null;

  const isNo = input.locale === "no" || input.locale === "nb";
  const isSv = input.locale === "sv";
  const isDa = input.locale === "da";
  const own = input.workspace === "growth_partner";

  if (own) {
    const answer = isNo
      ? "I Aipify Seller-portalen finner du produkter, salgslenker, materiell og provisjonsstatus for ditt Aipify-selgerprogram.\n\nProvisjonsregler (kontrakt, ikke saldo): månedlige planer tjenes etter andre betalte periode; årlig/engangs ved første bekreftede betaling; fornyelser gir ikke ny provisjon.\n\nÅpne Produkter, Salgslenker og Provisjon/Oppgjør i portalen for pending/earned/settled — jeg oppgir ikke beløp uten Core-bevis. Eksamen/svar nøkler deles aldri."
      : isSv
        ? "I Aipify Seller-portalen hittar du produkter, säljlänkar, material och provisionsstatus för ditt Aipify-säljarprogram.\n\nProvisionsregler (kontrakt, inte saldo): månadsplaner tjänas efter andra betalda perioden; årlig/engång vid första bekräftade betalningen; förnyelser ger ingen ny provision.\n\nÖppna Produkter, Säljlänkar och Provision/Avräkning för pending/earned/settled — jag anger inga belopp utan Core-bevis. Examenssvar delas aldrig."
        : isDa
          ? "I Aipify Seller-portalen finder du produkter, salgslinks, materiale og provisionsstatus for dit Aipify-sælgerprogram.\n\nProvisionsregler (kontrakt, ikke saldo): månedsplaner tjenes efter anden betalte periode; årlig/engangs ved første bekræftede betaling; fornyelser giver ikke ny provision.\n\nÅbn Produkter, Salgslinks og Provision/Afregning for pending/earned/settled — jeg angiver ikke beløb uden Core-bevis. Eksamenssvar deles aldrig."
          : `In the Aipify Seller portal you can open products, sales links, materials, and commission status for your Aipify seller program.\n\n${AIPIFY_OWN_SELLER_COMMISSION_RULES_EN}\n\nExam answer keys are never shared here.`;

    return {
      ok: true,
      answer,
      confidence: "moderate",
      sourceId: "aipify-own-seller-guidance",
      sourceLabel: "Aipify Seller",
      actionKeys: [],
    };
  }

  const answer = isNo
    ? "I merchant Sales Partner-portalen ser du kun produkter, lenker og provisjon for din leietakers program — ikke Aipify sitt eget selgerprogram og ikke andre kunder.\n\nProvisjonsregler og satser kommer fra leietakers Core-konfigurasjon. Pending/earned/settled leses fra provisjons-/oppgjørsflatene i portalen. Jeg oppgir ikke beløp eller utfall uten Core-bevis, og deler ikke eksamenssvar."
    : isSv
      ? "I merchant Sales Partner-portalen ser du endast produkter, länkar och provision för hyresgästens program — inte Aipifys eget säljarprogram och inte andra kunder.\n\nProvisionsregler kommer från hyresgästens Core-konfiguration. Pending/earned/settled läses i portalens provisions-/avräkningsytor. Jag anger inga belopp utan Core-bevis och delar aldrig examenssvar."
      : isDa
        ? "I merchant Sales Partner-portalen ser du kun produkter, links og provision for lejerens program — ikke Aipifys eget sælgerprogram og ikke andre kunder.\n\nProvisionsregler kommer fra lejerens Core-konfiguration. Pending/earned/settled læses i portalens provisions-/afregningsflader. Jeg angiver ikke beløb uden Core-bevis og deler aldrig eksamenssvar."
        : "In the merchant Sales Partner portal you only see products, links, and commission for your tenant’s seller program — never Aipify’s own seller program and never another tenant’s data.\n\nCommission rules and rates come from the tenant’s Core configuration. Pending, earned, and settled status must be read from the portal commission/settlement surfaces. I will not invent amounts or outcomes without Core evidence, and exam answer keys are never shared.";

  return {
    ok: true,
    answer,
    confidence: "moderate",
    sourceId: "merchant-sales-partner-guidance",
    sourceLabel: "Sales Partner",
    actionKeys: [],
  };
}
