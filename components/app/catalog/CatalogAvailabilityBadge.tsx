import { AipifyIcon } from "@/components/ui/aipify-icon";
import {
  catalogProductStatus,
  type CatalogAvailabilityPresentation,
} from "@/lib/app-portal/customer-catalog/presentation";
import type { CustomerCatalogLabels } from "@/lib/app-portal/customer-catalog/labels";
import type { CatalogProduct } from "@/lib/app-portal/customer-catalog/model";
import { AIPIFY_STATUS_ICONS } from "@/lib/design/icons/status-icons";

const AVAILABLE_CLASS =
  "bg-[#E8F7EE] text-[#278052] ring-[#278052]/25";
const ACTIVE_CLASS =
  "bg-[#E8F7EE] text-[#278052] ring-[#278052]/25";
const COMING_CLASS =
  "bg-aipify-surface-muted text-aipify-text-secondary ring-aipify-border";
const UNKNOWN_CLASS =
  "bg-aipify-surface-muted text-aipify-text-secondary ring-aipify-border";
const WARNING_CLASS = "bg-amber-50 text-amber-900 ring-amber-200";
const DANGER_CLASS = "bg-red-50 text-red-800 ring-red-200";

function toneClass(presentation: CatalogAvailabilityPresentation): string {
  switch (presentation.tone) {
    case "available":
      return AVAILABLE_CLASS;
    case "active":
      return ACTIVE_CLASS;
    case "coming_later":
      return COMING_CLASS;
    case "paused":
      return WARNING_CLASS;
    case "expired":
      return DANGER_CLASS;
    default:
      return UNKNOWN_CLASS;
  }
}

type Props = {
  product: Pick<CatalogProduct, "state" | "lifetime" | "checkoutEnabled">;
  labels: CustomerCatalogLabels;
  /** Workspace license service status — paused/expired stay accurate when owned. */
  licenseStatus?: string | null;
  className?: string;
};

/**
 * Shared Product Store availability pill (catalog cards + detail).
 * Available / Active license use pale green + check-circle; never invent ownership.
 */
export function CatalogAvailabilityBadge({
  product,
  labels,
  licenseStatus = null,
  className = "",
}: Props) {
  const presentation = catalogProductStatus(product, labels, { licenseStatus });
  const icon = AIPIFY_STATUS_ICONS[presentation.status];

  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${toneClass(presentation)} ${className}`}
      data-catalog-availability={presentation.tone}
    >
      <AipifyIcon icon={icon} size={16} className="shrink-0 text-current" />
      <span className="min-w-0 break-words">{presentation.label}</span>
    </span>
  );
}
