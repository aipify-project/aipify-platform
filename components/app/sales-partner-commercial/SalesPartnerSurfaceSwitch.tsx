"use client";

import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_APP_ICONS } from "@/lib/design/icons/app-icons";
import { AIPIFY_PRODUCT_ICONS } from "@/lib/design/icons/product-icons";
import type { AipifyIconDefinition } from "@/lib/design/icons/types";

import {
  SALES_PARTNER_SURFACE_COOKIE,
  type SalesPartnerSurfaceChoice,
} from "@/lib/sales-partner-commercial-product/sales-partner-surface";

type SalesPartnerSurfaceSwitchProps = {
  current: SalesPartnerSurfaceChoice;
  title: string;
  sellerLabel: string;
  commercialLabel: string;
};

function persistSurface(choice: SalesPartnerSurfaceChoice) {
  document.cookie = `${SALES_PARTNER_SURFACE_COOKIE}=${choice}; Path=/; SameSite=Lax`;
}

export function SalesPartnerSurfaceSwitch({
  current,
  title,
  sellerLabel,
  commercialLabel,
}: SalesPartnerSurfaceSwitchProps) {
  const options: Array<{
    id: SalesPartnerSurfaceChoice;
    href: string;
    label: string;
    icon: AipifyIconDefinition;
  }> = [
    {
      id: "seller",
      href: "/app/sales-partner?surface=seller",
      label: sellerLabel,
      icon: AIPIFY_APP_ICONS["nav.sellers"],
    },
    {
      id: "commercial",
      href: "/app/sales-partner?surface=commercial",
      label: commercialLabel,
      icon: AIPIFY_PRODUCT_ICONS["product.sales_partner"],
    },
  ];

  return (
    <div className="rounded-2xl border border-[color:var(--aipify-border)] bg-white p-3">
      <p className="mb-2 text-sm font-medium text-[color:var(--aipify-text-primary)]">{title}</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label={title}>
        {options.map((option) => {
          const active = current === option.id;
          return (
            <a
              key={option.id}
              href={option.href}
              onClick={() => persistSurface(option.id)}
              aria-current={active ? "page" : undefined}
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-medium ${
                active
                  ? "border-2 border-[#16A34A] bg-white text-[color:var(--aipify-text-primary)]"
                  : "border border-[color:var(--aipify-border)] bg-white text-[color:var(--aipify-text-secondary)]"
              }`}
            >
              <AipifyIcon icon={option.icon} size={16} />
              {option.label}
            </a>
          );
        })}
      </div>
    </div>
  );
}
