import Link from "next/link";
import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  products: GrowthPartnersPageRedesignLabels["products"];
};

export default function GrowthPartnerProductsSection({ products }: Props) {
  if (!products?.title) return null;
  const items = Array.isArray(products.items) ? products.items : [];

  return (
    <section aria-labelledby="seller-products-title" className={`${PublicMarketingClasses.section} py-16 sm:py-20`}>
      <div className="w-full">
        <div className="mx-auto max-w-3xl text-center">
          <h2 id="seller-products-title" className={PublicMarketingClasses.sectionHeading}>
            {products.title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-aipify-text-secondary sm:text-lg">{products.body}</p>
        </div>
        {items.length > 0 ? (
          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.name}
                className="flex h-full flex-col rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
              >
                <h3 className="text-lg font-semibold text-aipify-text">{item.name}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-aipify-text-secondary">{item.body}</p>
                {item.href ? (
                  <Link
                    href={item.href}
                    className="mt-4 text-sm font-semibold text-[#7C3AED] hover:underline"
                    {...marketingDataAttr("cta_click", "seller_recruitment_product_link")}
                  >
                    {item.name}
                  </Link>
                ) : null}
              </article>
            ))}
          </div>
        ) : null}
        {products.footnote ? (
          <p className="mx-auto mt-8 max-w-3xl text-center text-sm leading-relaxed text-aipify-text-muted">
            {products.footnote}
          </p>
        ) : null}
      </div>
    </section>
  );
}
