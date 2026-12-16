/**
 * Localize sealed manifest capacity labels for customer Product Store display.
 * Manifest keeps English authority strings; UI never shows raw English units in NO/etc.
 */

export type CapacityLabelFamily =
  | "kompis_web"
  | "kompis_bedrift"
  | "sales_partner"
  | "aipify_booking"
  | "aipify_rental"
  | "aipify_storage"
  | "generic";

type UnitPack = {
  website: string;
  websites: string;
  seller: string;
  sellers: string;
  employee: string;
  employees: string;
  bookableObject: string;
  bookableObjects: string;
  rentalObject: string;
  rentalObjects: string;
  object: string;
  objects: string;
  asset: string;
  assets: string;
};

const UNITS: Record<string, UnitPack> = {
  en: {
    website: "website",
    websites: "websites",
    seller: "seller",
    sellers: "sellers",
    employee: "employee",
    employees: "employees",
    bookableObject: "bookable object",
    bookableObjects: "bookable objects",
    rentalObject: "rental object",
    rentalObjects: "rental objects",
    object: "object",
    objects: "objects",
    asset: "asset",
    assets: "assets",
  },
  no: {
    website: "nettsted",
    websites: "nettsteder",
    seller: "selger",
    sellers: "selgere",
    employee: "ansatt",
    employees: "ansatte",
    bookableObject: "bookbart objekt",
    bookableObjects: "bookbare objekter",
    rentalObject: "utleieobjekt",
    rentalObjects: "utleieobjekter",
    object: "objekt",
    objects: "objekter",
    asset: "utleieobjekt",
    assets: "utleieobjekter",
  },
  sv: {
    website: "webbplats",
    websites: "webbplatser",
    seller: "säljare",
    sellers: "säljare",
    employee: "anställd",
    employees: "anställda",
    bookableObject: "bokningsbart objekt",
    bookableObjects: "bokningsbara objekt",
    rentalObject: "uthyrningsobjekt",
    rentalObjects: "uthyrningsobjekt",
    object: "objekt",
    objects: "objekt",
    asset: "uthyrningsobjekt",
    assets: "uthyrningsobjekt",
  },
  da: {
    website: "websted",
    websites: "websteder",
    seller: "sælger",
    sellers: "sælgere",
    employee: "medarbejder",
    employees: "medarbejdere",
    bookableObject: "bookbart objekt",
    bookableObjects: "bookbare objekter",
    rentalObject: "udlejningsobjekt",
    rentalObjects: "udlejningsobjekter",
    object: "objekt",
    objects: "objekter",
    asset: "udlejningsobjekt",
    assets: "udlejningsobjekter",
  },
  pl: {
    website: "witryna",
    websites: "witryny",
    seller: "sprzedawca",
    sellers: "sprzedawcy",
    employee: "pracownik",
    employees: "pracownicy",
    bookableObject: "obiekt do rezerwacji",
    bookableObjects: "obiekty do rezerwacji",
    rentalObject: "obiekt wynajmu",
    rentalObjects: "obiekty wynajmu",
    object: "obiekt",
    objects: "obiekty",
    asset: "obiekt wynajmu",
    assets: "obiekty wynajmu",
  },
  uk: {
    website: "сайт",
    websites: "сайти",
    seller: "продавець",
    sellers: "продавці",
    employee: "працівник",
    employees: "працівники",
    bookableObject: "об'єкт для бронювання",
    bookableObjects: "об'єкти для бронювання",
    rentalObject: "об'єкт оренди",
    rentalObjects: "об'єкти оренди",
    object: "об'єкт",
    objects: "об'єкти",
    asset: "об'єкт оренди",
    assets: "об'єкти оренди",
  },
  es: {
    website: "sitio web",
    websites: "sitios web",
    seller: "vendedor",
    sellers: "vendedores",
    employee: "empleado",
    employees: "empleados",
    bookableObject: "objeto reservable",
    bookableObjects: "objetos reservables",
    rentalObject: "objeto de alquiler",
    rentalObjects: "objetos de alquiler",
    object: "objeto",
    objects: "objetos",
    asset: "objeto de alquiler",
    assets: "objetos de alquiler",
  },
};

function packFor(locale: string): UnitPack {
  const base = locale.split("-")[0]?.toLowerCase() ?? "en";
  return UNITS[base] ?? UNITS.en!;
}

function objectWords(
  family: CapacityLabelFamily,
  units: UnitPack,
  plural: boolean,
): { singular: string; plural: string } {
  if (family === "aipify_booking") {
    return { singular: units.bookableObject, plural: units.bookableObjects };
  }
  if (family === "aipify_rental") {
    return { singular: units.rentalObject, plural: units.rentalObjects };
  }
  return { singular: units.object, plural: units.objects };
}

/**
 * Translate sealed English capacity labels (e.g. "1 website", "5 assets", "1-5 objects").
 * Leaves GB / numeric-only / already-localized strings unchanged.
 */
export function localizeCapacityLabel(
  label: string | null | undefined,
  locale: string,
  family: CapacityLabelFamily = "generic",
): string | null {
  if (!label) return null;
  const trimmed = label.trim();
  if (!trimmed) return null;
  if (/^\d+(\.\d+)?\s*GB$/i.test(trimmed)) return trimmed;
  if (!/[A-Za-zÀ-ÿ]/.test(trimmed)) return trimmed;

  const units = packFor(locale);
  const objects = objectWords(family, units, true);

  let out = trimmed;

  out = out.replace(/\b(\d+)\s*-\s*(\d+)\s+objects?\b/gi, (_m, a, b) => `${a}–${b} ${objects.plural}`);
  // Enterprise Plus bands: "151+ bookable objects" / "151+ rental objects"
  out = out.replace(/\b(\d+)\+\s+bookable objects?\b/gi, (_m, n) => `${n}+ ${units.bookableObjects}`);
  out = out.replace(/\b(\d+)\+\s+rental objects?\b/gi, (_m, n) => `${n}+ ${units.rentalObjects}`);
  out = out.replace(/\b(\d+)\+\s+objects?\b/gi, (_m, n) => `${n}+ ${objects.plural}`);
  out = out.replace(/\b(\d+)\s+objects?\b/gi, (_m, n) => {
    const count = Number(n);
    return `${n} ${count === 1 ? objects.singular : objects.plural}`;
  });
  out = out.replace(/\b(\d+)\s+assets?\b/gi, (_m, n) => {
    const count = Number(n);
    if (family === "aipify_booking") {
      return `${n} ${count === 1 ? units.bookableObject : units.bookableObjects}`;
    }
    return `${n} ${count === 1 ? units.rentalObject : units.rentalObjects}`;
  });
  out = out.replace(/\b(\d+)\s+websites?\b/gi, (_m, n) => {
    const count = Number(n);
    return `${n} ${count === 1 ? units.website : units.websites}`;
  });
  out = out.replace(/\b(\d+)\s+sellers?\b/gi, (_m, n) => {
    const count = Number(n);
    return `${n} ${count === 1 ? units.seller : units.sellers}`;
  });
  out = out.replace(/\b(\d+)\s+employees?\b/gi, (_m, n) => {
    const count = Number(n);
    return `${n} ${count === 1 ? units.employee : units.employees}`;
  });

  return out;
}

export function capacityFamilyFromProductId(productId: string): CapacityLabelFamily {
  if (productId.includes("booking")) return "aipify_booking";
  if (productId.includes("rental")) return "aipify_rental";
  if (productId.includes("storage")) return "aipify_storage";
  if (productId.includes("sales_partner") || productId.includes("sales-partner")) {
    return "sales_partner";
  }
  if (productId.includes("bedrift") || productId.includes("business")) return "kompis_bedrift";
  if (productId.includes("kompis") || productId.includes("website")) return "kompis_web";
  return "generic";
}
