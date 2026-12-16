import type { CatalogProduct } from "./model";
import type { AipifyProductIconId } from "@/lib/design/icons/product-icons";

const productIcons = {
  kompisWeb: "product.kompis_web",
  kompisBedrift: "product.kompis_business",
  salesPartner: "product.sales_partner",
  designPack: "product.design_pack",
  aipifyBooking: "product.booking",
  aipifyRental: "product.rental",
  aipifyStorage: "product.storage",
  faqSpacePack: "product.faq_space",
  productSpacePack: "product.product_space",
  extraDomain: "product.extra_domain",
  extraEmployee: "product.extra_employee",
} satisfies Record<NonNullable<CatalogProduct["titleKey"]>, AipifyProductIconId>;

/** Distinct Lucide product icons for all eleven launch catalog entries. */
export function resolveAppStoreProductIconId(
  product: Pick<CatalogProduct, "id" | "titleKey" | "iconId">,
): string {
  return (product.titleKey && productIcons[product.titleKey]) || product.iconId || "product.generic";
}
