import { AipifyIcon } from "@/components/ui/aipify-icon";
import { AIPIFY_INFORMATION_ICON } from "@/lib/design/icons/app-icons";
import { AIPIFY_STATUS_ICONS, type AipifyStatusIconId } from "@/lib/design/icons/status-icons";
import type { AipifyStatusIconTone } from "@/lib/design/icons/types";
import {
  getAipifyStatusPresentation,
  type AipifyStatusKind,
} from "@/lib/design/status-system";

const statusClasses = {
  success: "text-emerald-800 bg-emerald-50 ring-emerald-200",
  warning: "text-amber-900 bg-amber-50 ring-amber-200",
  danger: "text-red-800 bg-red-50 ring-red-200",
  neutral: "text-aipify-text-secondary bg-aipify-surface-muted ring-aipify-border",
  info: "text-aipify-accent bg-aipify-accent-soft ring-aipify-accent-muted",
} satisfies Record<AipifyStatusIconTone, string>;

type Props = {
  label: string;
  className?: string;
} & (
  | { kind: AipifyStatusKind; status?: never }
  | { kind?: never; status: AipifyStatusIconId }
);

/** A visible, localized label accompanies the decorative status icon. */
export function AipifyStatusBadge({ kind, status, label, className = "" }: Props) {
  const legacy = kind ? getAipifyStatusPresentation(kind) : undefined;
  const id = legacy?.icon ?? status ?? "status.unknown";
  const icon = id === "action.info" ? AIPIFY_INFORMATION_ICON : AIPIFY_STATUS_ICONS[id];
  const badgeClass = legacy?.className ?? statusClasses[AIPIFY_STATUS_ICONS[status ?? "status.unknown"].tone];

  return (
    <span
      className={`inline-flex min-w-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${badgeClass} ${className}`}
    >
      <AipifyIcon icon={icon} size={16} />
      <span className="min-w-0 break-words">{label}</span>
    </span>
  );
}
