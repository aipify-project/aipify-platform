"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AIPIFY_RENTAL_SECTIONS,
  getAipifyRentalActiveSection,
  type AipifyRentalSection,
} from "@/lib/aipify-rental-engine/config";

type Props = {
  labels: Record<AipifyRentalSection, string>;
};

export function AipifyRentalNav({ labels }: Props) {
  const pathname = usePathname();
  const active = getAipifyRentalActiveSection(pathname);

  return (
    <nav
      aria-label="Aipify Rental"
      className="flex flex-wrap gap-2 border-b border-aipify-border pb-4"
    >
      {AIPIFY_RENTAL_SECTIONS.map((item) => {
        const isActive = active === item.key;
        return (
          <Link
            key={item.key}
            href={item.href}
            className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "border-2 border-[#16A34A] bg-[#7C3AED] text-white"
                : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900"
            }`}
          >
            {labels[item.key]}
          </Link>
        );
      })}
    </nav>
  );
}
