import Image from "next/image";
import Link from "next/link";
import { marketingDataAttr } from "@/lib/marketing/analytics";

const FINAL_MASCOT = "/website-kompis/dashboard/kompis_mascot_idea_facing_in.png";

export type KompisWebSalesFinalPromoLabels = {
  title: string;
  subtitle: string;
  primary: string;
  secondary: string;
};

type Props = {
  labels: KompisWebSalesFinalPromoLabels;
  primaryHref: string;
  secondaryHref: string;
  /** Analytics event suffix, e.g. home / sales_partner / legal. */
  analyticsPrefix?: string;
  showMascot?: boolean;
};

/**
 * Shared public bottom promo band — same visual family as the homepage final CTA.
 * Reuse on sales undersides; avoid stacking when a page already mounts its own.
 */
export default function KompisWebSalesFinalPromo({
  labels,
  primaryHref,
  secondaryHref,
  analyticsPrefix = "public_final",
  showMascot = true,
}: Props) {
  return (
    <section className="kompis-web-sales-shell kompis-web-sales-section" aria-labelledby="kompis-web-sales-final-title">
      <div className="kompis-web-sales-final">
        <div>
          <h2 id="kompis-web-sales-final-title">{labels.title}</h2>
          <p>{labels.subtitle}</p>
          <div className="kompis-web-sales-cta-row">
            <Link
              href={primaryHref}
              className="kompis-web-sales-primary"
              {...marketingDataAttr("cta_click", `${analyticsPrefix}_primary`)}
            >
              {labels.primary}
            </Link>
            <Link
              href={secondaryHref}
              className="kompis-web-sales-cta-quiet"
              style={{ color: "#FFFFFF", borderColor: "rgba(255,255,255,0.55)" }}
              {...marketingDataAttr("cta_click", `${analyticsPrefix}_secondary`)}
            >
              {labels.secondary}
            </Link>
          </div>
        </div>
        {showMascot ? (
          <Image
            className="kompis-web-sales-final-mascot"
            src={FINAL_MASCOT}
            alt=""
            width={220}
            height={220}
          />
        ) : null}
      </div>
    </section>
  );
}
