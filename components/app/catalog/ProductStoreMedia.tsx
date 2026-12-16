"use client";

import { AipifyIconTile } from "@/components/ui/aipify-icon";
import { resolveAppStoreHeroSrc } from "@/lib/app-portal/customer-catalog/brand-assets";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { resolveAppStoreProductIconId } from "@/lib/app-portal/customer-catalog/product-card-icons";
import { resolveAipifyProductIcon } from "@/lib/design/icons/product-icons";
import { useState } from "react";

export function ProductStoreMedia({
  product,
  className = "",
}: {
  product: Pick<CatalogProduct, "id" | "titleKey" | "imagePath" | "iconId" | "approvedMedia">;
  className?: string;
}) {
  const src = product.approvedMedia?.src ?? resolveAppStoreHeroSrc({
    productId: product.id,
    imagePath: product.imagePath,
  });
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const icon = resolveAipifyProductIcon(resolveAppStoreProductIconId(product));
  return (
    <div
      className={`relative flex w-full items-center justify-center overflow-hidden bg-[color:var(--aipify-companion-purple)]/8 ${className}`}
      data-product-store-media
    >
      {src && failedSource !== src ? (
        // eslint-disable-next-line @next/next/no-img-element -- Core's approved signed media is request-scoped.
        <img
          src={src}
          alt={product.approvedMedia?.alt ?? ""}
          loading="lazy"
          className={
            src.startsWith("/brand/")
              ? "h-full w-full object-contain object-center p-2"
              : "h-full w-full object-cover object-center"
          }
          onError={() => setFailedSource(src)}
        />
      ) : (
        <div className="flex h-full min-h-[9rem] w-full items-center justify-center bg-gradient-to-br from-[color:var(--aipify-companion-purple)]/15 via-white to-[color:var(--aipify-companion-purple)]/5 p-6">
          <AipifyIconTile icon={icon} variant="large" size={32} />
        </div>
      )}
    </div>
  );
}
