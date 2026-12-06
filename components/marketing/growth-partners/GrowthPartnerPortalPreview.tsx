import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_ICONS, type AipifyIconId } from "@/lib/design/icons";
import type { GrowthPartnersPageRedesignLabels } from "./types";

type Props = {
  portal: GrowthPartnersPageRedesignLabels["portalPreview"];
};

const SECTION = "py-10 sm:py-12 lg:py-14";

const CAPABILITY_ICONS: AipifyIconId[] = [
  "nav.dashboard",
  "sales.leads",
  "sales.referral",
  "product.generic",
  "comm.marketing",
  "comm.academy",
  "sales.finance",
  "comm.support",
];

export default function GrowthPartnerPortalPreview({ portal }: Props) {
  if (!portal?.title) return null;
  const capabilities = Array.isArray(portal.capabilities) ? portal.capabilities : [];

  return (
    <section aria-labelledby="gp-portal-title" className={SECTION}>
      <div className="w-full">
        <div className="mx-auto max-w-3xl text-center">
          <h2
            id="gp-portal-title"
            className="text-2xl font-bold tracking-tight text-aipify-text sm:text-3xl"
          >
            {portal.title}
          </h2>
          <p className="mt-3 text-base leading-relaxed text-aipify-text-secondary sm:text-lg">
            {portal.subtitle}
          </p>
        </div>

        {capabilities.length > 0 ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {capabilities.map((item, index) => {
              const iconId =
                (item.icon as AipifyIconId | undefined) || CAPABILITY_ICONS[index] || "status.success";
              const icon = AIPIFY_ICONS[iconId] ?? AIPIFY_ICONS["status.success"];
              return (
                <article
                  key={item.title}
                  className="flex h-full flex-col gap-3 rounded-2xl border border-aipify-border bg-white p-5 shadow-sm"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED]">
                    <AipifyIcon icon={icon} size={20} />
                  </span>
                  <h3 className="text-base font-semibold text-aipify-text">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-aipify-text-secondary">{item.body}</p>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-2xl border border-aipify-border bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-aipify-border bg-[#F7F6F3] px-4 py-3 text-xs font-medium text-aipify-text-muted">
              <span className="h-2.5 w-2.5 rounded-full bg-[#d4d0e8]" aria-hidden="true" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#d4d0e8]" aria-hidden="true" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#d4d0e8]" aria-hidden="true" />
              <span className="ml-2">{portal.chromeLabel}</span>
            </div>
            <div className="grid gap-0 md:grid-cols-2">
              <div className="border-b border-aipify-border p-5 md:border-b-0 md:border-r">
                <h3 className="text-sm font-semibold text-aipify-text">{portal.resources.heading}</h3>
                <ul className="mt-4 space-y-2">
                  {portal.resources.items.map((item) => (
                    <li key={item} className="text-sm text-aipify-text-secondary">
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="p-5">
                <h3 className="text-sm font-semibold text-aipify-text">{portal.certification.heading}</h3>
                <ul className="mt-4 space-y-2">
                  {portal.certification.modules.map((mod) => (
                    <li key={mod.name} className="text-sm text-aipify-text-secondary">
                      {mod.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}

        {portal.illustrationCaption || portal.previewNote ? (
          <p className="mx-auto mt-5 max-w-3xl text-center text-xs text-aipify-text-muted">
            {portal.previewNote || portal.illustrationCaption}
          </p>
        ) : null}
      </div>
    </section>
  );
}
