import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS, type AipifyIconId } from "@/lib/design/icons";
import { PublicMarketingClasses } from "@/lib/design/public-marketing-tokens";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  benefits: GrowthPartnersPageRedesignLabels["benefits"];
};

const FALLBACK_ICON = AIPIFY_ICONS["status.success"];

const ICON_MAP: Record<string, AipifyIconId> = {
  commission: "sales.finance",
  academy: "comm.academy",
  dashboard: "nav.dashboard",
  links: "nav.website",
  marketing: "comm.marketing",
  support: "comm.support",
  flexible: "nav.profile",
  products: "sales.orders",
};

export default function GrowthPartnerBenefitsSection({ benefits }: Props) {
  const items = Array.isArray(benefits?.items) ? benefits.items : [];
  if (!items.length) return null;

  return (
    <section aria-labelledby="seller-benefits-title" className={PublicMarketingClasses.section}>
      <div className="w-full">
        <h2 id="seller-benefits-title" className={`text-center ${PublicMarketingClasses.sectionHeading}`}>
          {benefits.title}
        </h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => {
            const iconId = ICON_MAP[item.icon] ?? "status.success";
            const icon = AIPIFY_ICONS[iconId] ?? FALLBACK_ICON;
            return (
              <article
                key={item.title}
                className="flex h-full min-h-[180px] flex-col gap-3 rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                  <AipifyIcon icon={icon} size={20} />
                </span>
                <h3 className="text-base font-semibold tracking-tight text-aipify-text">{item.title}</h3>
                <p className="text-sm leading-relaxed text-aipify-text-secondary">{item.body}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
