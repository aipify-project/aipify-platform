"use client";

import { AIPIFY_ICONS } from "@/lib/design/icons";
import {
  PLATFORM_KOMPIS_AUDIENCES,
  type PlatformKompisAudience,
} from "@/lib/platform-kompis/audiences";

const AUDIENCE_ICON: Record<PlatformKompisAudience, keyof typeof AIPIFY_ICONS> = {
  public_aipify: "nav.website",
  platform_admin: "system.permissions",
  app_customer: "nav.organizations",
  growth_partner: "sales.commission",
  merchant_sales_partner: "sales.commerce",
  platform_support: "comm.support",
};

type PlatformKompisAudiencePickerProps = {
  labels: Record<PlatformKompisAudience, string>;
  selected: PlatformKompisAudience[];
  onChange: (next: PlatformKompisAudience[]) => void;
  groupLabel: string;
  disabled?: boolean;
};

export function PlatformKompisAudiencePicker({
  labels,
  selected,
  onChange,
  groupLabel,
  disabled = false,
}: PlatformKompisAudiencePickerProps) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-sm font-medium text-slate-800">{groupLabel}</legend>
      <div className="flex flex-wrap gap-2">
        {PLATFORM_KOMPIS_AUDIENCES.map((audience) => {
          const active = selected.includes(audience);
          const Icon = AIPIFY_ICONS[AUDIENCE_ICON[audience]].component;
          return (
            <button
              key={audience}
              type="button"
              className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium transition ${
                active
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900 outline outline-1 outline-emerald-500"
                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-300"
              }`}
              aria-pressed={active}
              onClick={() => {
                if (active) {
                  onChange(selected.filter((item) => item !== audience));
                } else {
                  onChange([...selected, audience]);
                }
              }}
            >
              <Icon className="size-4" aria-hidden />
              {labels[audience]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
