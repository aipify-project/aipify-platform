/**
 * Pure detectors for APP commercial / seller intents — no server I/O.
 */

/** Modules / products the customer can order, buy, or activate. */
export function isAppCommercialDiscoveryQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;

  const mentionsCatalog =
    /\b(moduler?|modules?|produkter?|products?|pakker?|packages?|add[- ]?ons?|tillegg|upgrades?|oppgrader)\b/.test(
      q,
    );
  const mentionsOrder =
    /\b(bestille|bestill|order|buy|kjøp|köp|køb|purchase|subscribe|abonnement|kan jeg få|can i (get|order|buy)|what can i (order|buy)|which .+ can i (order|buy))\b/.test(
      q,
    );

  if (mentionsCatalog && mentionsOrder) return true;

  if (
    /^(hvilke?n?\s+moduler?\s+kan\s+jeg\s+bestille|which\s+modules?\s+can\s+i\s+(order|buy)|what\s+modules?\s+can\s+i\s+(order|buy))$/.test(
      q,
    )
  ) {
    return true;
  }

  return false;
}

/** Sell Aipify products / become seller vs buy Sales Partner for own org. */
export function isAppSellerEligibilityQuery(message: string): boolean {
  const q = message.trim().toLowerCase().replace(/[?!.]+$/g, "");
  if (!q) return false;

  if (
    /\b(kan jeg selge|can i sell|may i sell|kan jag sälja|kan jeg sælge|czy mogę sprzedawać|чи можу я продавати|puedo vender)\b/.test(
      q,
    ) &&
    /\b(aipify|produkter?|products?)\b/.test(q)
  ) {
    return true;
  }

  if (
    /\b(selge|sell|sälja|sælge|sprzeda|продава)\b/.test(q) &&
    /\b(aipify)\b/.test(q) &&
    /\b(produkter?|products?|produkt)\b/.test(q)
  ) {
    return true;
  }

  if (
    /\b(bli\s+(en\s+)?(aipify\s+)?selger|become\s+(an\s+)?(aipify\s+)?seller|seller program|selgerprogram)\b/.test(
      q,
    )
  ) {
    return true;
  }

  if (
    /\b(sales\s*partner)\b/.test(q) &&
    /\b(vs|versus|eller|or|forskjell|difference|difference between|skillnad)\b/.test(q)
  ) {
    return true;
  }

  return false;
}
