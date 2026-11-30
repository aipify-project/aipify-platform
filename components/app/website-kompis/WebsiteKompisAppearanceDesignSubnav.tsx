import Link from "next/link";
import { FOUNDATION_NAV_BINDINGS } from "@/lib/app-portal/foundation-nav/bindings";

export type AppearanceDesignSubnavLabels = {
  appearance: string;
  designStudio: string;
  ariaLabel: string;
};

type Props = {
  active: "appearance" | "designStudio";
  labels: AppearanceDesignSubnavLabels;
  siteQuery?: string | null;
};

function withSite(href: string, siteQuery: string | null | undefined): string {
  if (!siteQuery?.trim()) return href;
  const q = new URLSearchParams({ site: siteQuery.trim() });
  return `${href}?${q.toString()}`;
}

export function WebsiteKompisAppearanceDesignSubnav({ active, labels, siteQuery }: Props) {
  const items: Array<{ id: "appearance" | "designStudio"; href: string; title: string }> = [
    {
      id: "appearance",
      href: withSite(FOUNDATION_NAV_BINDINGS.kompisWebAppearance, siteQuery),
      title: labels.appearance,
    },
    {
      id: "designStudio",
      href: withSite(FOUNDATION_NAV_BINDINGS.kompisWebDesignStudio, siteQuery),
      title: labels.designStudio,
    },
  ];

  return (
    <div
      className="flex gap-2 overflow-x-auto pb-1"
      role="tablist"
      aria-label={labels.ariaLabel}
    >
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <Link
            key={item.id}
            href={item.href}
            role="tab"
            aria-selected={isActive}
            aria-current={isActive ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 py-2 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] ${
              isActive
                ? "border-[var(--app-primary)] bg-[var(--app-primary)] text-white"
                : "border-[var(--app-border)] bg-white text-[var(--app-text)] hover:border-slate-300"
            }`}
          >
            {item.title}
          </Link>
        );
      })}
    </div>
  );
}
