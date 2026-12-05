import { AlertTriangle, CheckCircle2, CircleDashed, XCircle } from "lucide-react";
import { STATUS_VISUAL } from "@/lib/payment-providers";

type ProviderStatusBadgeProps = {
  statusKey: string;
  label: string;
};

function statusIcon(statusKey: string) {
  switch (statusKey) {
    case "operational":
    case "connected":
    case "active":
      return CheckCircle2;
    case "degraded":
    case "attention":
    case "warning":
      return AlertTriangle;
    case "failed":
    case "error":
    case "disconnected":
      return XCircle;
    default:
      return CircleDashed;
  }
}

export function ProviderStatusBadge({ statusKey, label }: ProviderStatusBadgeProps) {
  const visual = STATUS_VISUAL[statusKey] ?? STATUS_VISUAL.pending_setup;
  const Icon = statusIcon(statusKey);

  return (
    <span
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ring-1 ${visual.badge}`}
      role="status"
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
      {label}
    </span>
  );
}
