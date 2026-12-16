import type { CatalogProduct } from "./model";
import type { AipifyProductIconId } from "@/lib/design/icons/product-icons";

const productIcons = {
  kompisWeb: "product.kompis_web",
  kompisBedrift: "product.kompis_business",
  salesPartner: "product.sales_partner",
  designPack: "product.design_pack",
  aipifyBooking: "product.generic",
  aipifyRental: "product.generic",
  aipifyStorage: "product.generic",
  faqSpacePack: "product.generic",
  productSpacePack: "product.generic",
  extraDomain: "product.generic",
  extraEmployee: "product.generic",
} satisfies Record<NonNullable<CatalogProduct["titleKey"]>, AipifyProductIconId>;

/** Known cards are identified by the catalog. New products can use their published icon metadata. */
export function resolveAppStoreProductIconId(
  product: Pick<CatalogProduct, "id" | "titleKey" | "iconId">,
): string {
  return (product.titleKey && productIcons[product.titleKey]) || product.iconId || "product.generic";
}
