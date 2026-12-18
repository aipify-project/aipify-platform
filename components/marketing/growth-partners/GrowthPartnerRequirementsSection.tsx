import Link from "next/link";
import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS, type AipifyIconId } from "@/lib/design/icons";
import { marketingDataAttr } from "@/lib/marketing/analytics";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  requirements: GrowthPartnersPageRedesignLabels["requirements"];
  support: GrowthPartnersPageRedesignLabels["support"];
  distinctFromSalesPartner: string;
  contactHref: string;
};

const SECTION = "py-10 sm:py-12 lg:py-14";

const CARD_ICONS: AipifyIconId[] = [
  "product.kompis_business",
  "status.verified",
  "nav.security",
];

export default function GrowthPartnerRequirementsSection({
  requirements,
  support,
  distinctFromSalesPartner,
  contactHref,
}: Props) {
  return (
    <section aria-labelledby="gp-requirements-title" className={SECTION}>
      <div className="w-full">
        <h2
          id="gp-requirements-title"
          className="text-center text-2xl font-bold tracking-tight text-aipify-text sm:text-3xl"
        >
          {requirements.title}
        </h2>
        <p className="mx-auto mt-3 max-w-3xl text-center text-base leading-relaxed text-aipify-text-secondary">
          {requirements.copy}
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {requirements.cards.map((card, index) => {
            const iconId =
              (card.icon as AipifyIconId | undefined) || CARD_ICONS[index] || "status.success";
            const icon = AIPIFY_ICONS[iconId] ?? AIPIFY_ICONS["status.success"];
            return (
              <article
                key={card.title}
                className="flex h-full flex-col gap-3 rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                  <AipifyIcon icon={icon} size={20} />
                </span>
                <h3 className="text-base font-semibold text-aipify-text">{card.title}</h3>
                <p className="text-sm leading-relaxed text-aipify-text-secondary">{card.body}</p>
              </article>
            );
          })}
        </div>

        <div className="mx-auto mt-10 max-w-3xl rounded-2xl border border-aipify-border bg-white p-6 text-center shadow-sm">
          <h3 className="text-lg font-semibold text-aipify-text">{support.title}</h3>
          <p className="mt-3 text-sm leading-relaxed text-aipify-text-secondary sm:text-base">
            {support.body}
          </p>
          <Link
            href={contactHref || support.href || "/contact/support"}
            className="kompis-web-sales-secondary mt-5 inline-flex"
            {...marketingDataAttr("cta_click", "seller_recruitment_support")}
          >
            {support.cta}
          </Link>
          <p className="mt-5 text-xs leading-relaxed text-aipify-text-muted">{distinctFromSalesPartner}</p>
        </div>
      </div>
    </section>
  );
}
