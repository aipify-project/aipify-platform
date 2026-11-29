import Link from "next/link";
import { SkillsMarketplaceExperiencePanel } from "@/components/shared/skills-marketplace";
import { LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS } from "@/lib/platform/legacy-skills-marketplace";
import { buildSkillsMarketplaceLabels } from "@/lib/skills-marketplace";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

/**
 * Direct route preserved. Primary Platform nav hides this marketplace (V19)
 * to reduce legacy admin clutter — routes/auth/registry remain intact.
 */
export default async function PlatformSkillsPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["platform"]);
  const t = createTranslator(dict);

  return (
    <div className="space-y-4">
      <section
        className="rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-950"
        role="status"
      >
        <p className="font-medium">
          {t("platform.skillsMarketplace.legacyNavHiddenTitle")}
        </p>
        <p className="mt-1 text-amber-900/90">
          {t("platform.skillsMarketplace.legacyNavHiddenBody")}
        </p>
        <ul className="mt-3 flex flex-wrap gap-3 text-sm font-medium">
          <li>
            <Link
              href={LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS.productCenter}
              className="text-violet-700 underline hover:text-violet-900"
            >
              {t("platform.skillsMarketplace.legacyLinkProduct")}
            </Link>
          </li>
          <li>
            <Link
              href={LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS.approvals}
              className="text-violet-700 underline hover:text-violet-900"
            >
              {t("platform.skillsMarketplace.legacyLinkApprovals")}
            </Link>
          </li>
          <li>
            <Link
              href={LEGACY_SKILLS_MARKETPLACE_CANONICAL_LINKS.systemStatus}
              className="text-violet-700 underline hover:text-violet-900"
            >
              {t("platform.skillsMarketplace.legacyLinkSystem")}
            </Link>
          </li>
        </ul>
      </section>
      <SkillsMarketplaceExperiencePanel
        scope="platform"
        skillsBasePath="/platform/skills"
        showGovernance
        labels={buildSkillsMarketplaceLabels(t, "platform")}
      />
    </div>
  );
}
