import Image from "next/image";
import Link from "next/link";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  products: GrowthPartnersPageRedesignLabels["products"];
  locale: string;
};

function withPublicLocale(path: string, locale: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path;
  const hashIndex = path.indexOf("#");
  const hash = hashIndex >= 0 ? path.slice(hashIndex) : "";
  const base = hashIndex >= 0 ? path.slice(0, hashIndex) : path;
  if (base.includes("lang=")) return path;
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}lang=${encodeURIComponent(locale)}${hash}`;
}

const SECTION = "py-10 sm:py-12 lg:py-14";

const PRODUCT_IMAGES: Record<string, string> = {
  "kompis-web": "/brand/kompis-web-product-visual.svg",
  "buddy-web": "/brand/kompis-web-product-visual.svg",
  "sales-partner": "/brand/sales-partner-product-visual.svg",
  default: "/brand/design-pack-product-visual.svg",
};

function resolveImage(item: GrowthPartnersPageRedesignLabels["products"]["items"][number]): string {
  if (item.imageSrc) return item.imageSrc;
  const key = (item.imageKey || item.name || "").toLowerCase();
  if (key.includes("sales partner") || key.includes("sales-partner")) {
    return PRODUCT_IMAGES["sales-partner"]!;
  }
  if (key.includes("kompis") || key.includes("buddy") || key.includes("web")) {
    return PRODUCT_IMAGES["kompis-web"]!;
  }
  return PRODUCT_IMAGES.default!;
}

export default function GrowthPartnerProductsSection({ products, locale }: Props) {
  if (!products?.title) return null;
  const items = Array.isArray(products.items) ? products.items : [];

  return (
    <section aria-labelledby="seller-products-title" className={SECTION}>
      <div className="w-full">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="seller-products-title"
            className="text-2xl font-bold tracking-tight text-aipify-text sm:text-3xl"
          >
            {products.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-aipify-text-secondary sm:text-lg">
            {products.body}
          </p>
        </div>
        {items.length > 0 ? (
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {items.map((item) => (
              <article
                key={item.name}
                className="flex h-full flex-col overflow-hidden rounded-2xl border border-aipify-border bg-white shadow-sm"
              >
                <div className="relative aspect-video w-full bg-[#F7F6F3]">
                  <Image
                    src={resolveImage(item)}
                    alt={item.imageAlt || item.name}
                    fill
                    className="object-cover"
                    sizes="(max-width: 768px) 100vw, 50vw"
                  />
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="text-lg font-semibold text-aipify-text">{item.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-aipify-text-secondary">{item.body}</p>
                  {item.audience ? (
                    <p className="mt-3 text-sm text-aipify-text-secondary">
                      <span className="font-semibold text-aipify-text">{products.audienceLabel}: </span>
                      {item.audience}
                    </p>
                  ) : null}
                  {item.benefits ? (
                    <p className="mt-2 text-sm text-aipify-text-secondary">
                      <span className="font-semibold text-aipify-text">{products.benefitsLabel}: </span>
                      {item.benefits}
                    </p>
                  ) : null}
                  {item.href ? (
                    <Link
                      href={withPublicLocale(item.href, locale)}
                      className="mt-auto pt-5 text-sm font-semibold text-[#7C3AED] hover:underline"
                      {...marketingDataAttr("cta_click", "seller_recruitment_product_link")}
                    >
                      {item.cta || products.learnMoreLabel || item.name}
                    </Link>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        ) : null}
        {products.footnote ? (
          <p className="mx-auto mt-6 max-w-3xl text-center text-sm leading-relaxed text-aipify-text-muted">
            {products.footnote}
          </p>
        ) : null}
      </div>
    </section>
  );
}
