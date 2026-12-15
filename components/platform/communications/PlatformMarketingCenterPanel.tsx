"use client";

import { useMemo, useState } from "react";
import { Megaphone, Users } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { PlatformLayoutClasses } from "@/lib/design";
import {
  advanceMarketingCampaign,
  createMarketingCampaignDraft,
  marketingCampaignDeliveryEvidence,
  previewMarketingAudience,
  type MarketingCampaignKind,
  type MarketingSegmentId,
} from "@/lib/communication/marketing-center";
import type { Locale } from "@/lib/i18n/config";

type Labels = {
  title: string;
  hint: string;
  disarmed: string;
  create: string;
  audience: string;
  evidence: string;
  markReviewed: string;
  markApproved: string;
  pause: string;
  kindLabel: string;
  introLabel: string;
  eligibleSample: string;
  audienceBreakdown: string;
  localeBreakdown: string;
  lifecycleLabel: string;
  attributionLabel: string;
  productsLabel: string;
  productsNone: string;
  kinds: Record<MarketingCampaignKind, string>;
};

const KINDS: MarketingCampaignKind[] = [
  "newsletter",
  "product_recommendation",
  "upgrade",
  "cross_sell",
  "seller_announcement",
  "onboarding_nurture",
];

const SEGMENTS: MarketingSegmentId[] = [
  "app_customers_eligible",
  "growth_partners_eligible",
  "owned_module_unused",
  "capacity_near_limit",
];

function fill(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (out, [key, value]) => out.replaceAll(`{${key}}`, String(value)),
    template,
  );
}

export function PlatformMarketingCenterPanel({
  labels,
  locale,
}: {
  labels: Labels;
  locale: Locale;
}) {
  const [kind, setKind] = useState<MarketingCampaignKind>("newsletter");
  const [intro, setIntro] = useState("Authorized marketing draft — send remains gated.");
  const [draft, setDraft] = useState(() =>
    createMarketingCampaignDraft({
      kind: "newsletter",
      name: "Twice-monthly product update",
      locale,
      intro: "Authorized marketing draft — send remains gated.",
      segmentIds: ["app_customers_eligible", "growth_partners_eligible"],
    }),
  );

  const audience = useMemo(
    () =>
      previewMarketingAudience(
        [
          {
            recipientRef: "r1",
            addressKey: "a@example.com",
            locale: "en",
            segments: ["app_customers_eligible"],
            consent: {
              marketingPermission: true,
              unsubscribed: false,
              suppressed: false,
              suppressionReason: null,
            },
            isExternalMerchantSellerOnly: false,
          },
          {
            recipientRef: "r2",
            addressKey: "b@example.com",
            locale: "no",
            segments: ["growth_partners_eligible"],
            consent: {
              marketingPermission: true,
              unsubscribed: true,
              suppressed: false,
              suppressionReason: null,
            },
            isExternalMerchantSellerOnly: false,
          },
          {
            recipientRef: "r3",
            addressKey: "c@example.com",
            locale: "en",
            segments: ["seller_program_active"],
            consent: {
              marketingPermission: true,
              unsubscribed: false,
              suppressed: false,
              suppressionReason: null,
            },
            isExternalMerchantSellerOnly: true,
          },
        ],
        draft.segmentIds,
      ),
    [draft.segmentIds],
  );

  const evidence = marketingCampaignDeliveryEvidence(draft);
  const localeText =
    Object.entries(audience.localeBreakdown)
      .map(([k, v]) => `${k}:${v}`)
      .join(", ") || "0";

  return (
    <section id="marketing-center" className={`${PlatformLayoutClasses.card} mt-8`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED] ring-1 ring-[#E4D9FD]">
          <Megaphone className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{labels.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{labels.hint}</p>
        </div>
      </div>
      <div className="mt-4">
        <AipifyStatusBadge kind="restricted" label={labels.disarmed} />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <label className="text-sm text-slate-700">
          <span className="font-medium">{labels.kindLabel}</span>
          <select
            className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3"
            value={kind}
            onChange={(e) => {
              const next = e.target.value as MarketingCampaignKind;
              setKind(next);
              setDraft(
                createMarketingCampaignDraft({
                  kind: next,
                  name: draft.name,
                  locale,
                  intro,
                  segmentIds: SEGMENTS.slice(0, 2),
                }),
              );
            }}
          >
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {labels.kinds[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-700">
          <span className="font-medium">{labels.introLabel}</span>
          <input
            className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3"
            value={intro}
            onChange={(e) => {
              setIntro(e.target.value);
              setDraft({ ...draft, intro: e.target.value, lifecycle: "draft" });
            }}
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm"
          onClick={() =>
            setDraft(
              createMarketingCampaignDraft({
                kind,
                name: draft.name,
                locale,
                intro,
                segmentIds: SEGMENTS.slice(0, 2),
              }),
            )
          }
        >
          {labels.create}
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm"
          onClick={() => setDraft(advanceMarketingCampaign(draft, "reviewed"))}
        >
          {labels.markReviewed}
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-lg border border-green-600 bg-white px-3 text-sm text-green-800"
          onClick={() => setDraft(advanceMarketingCampaign(draft, "approved"))}
        >
          {labels.markApproved}
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm"
          onClick={() => setDraft(advanceMarketingCampaign(draft, "paused"))}
        >
          {labels.pause}
        </button>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-medium text-slate-900">
            <Users className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
            {labels.audience}
          </div>
          <p className="mt-2 text-slate-700">
            {fill(labels.eligibleSample, { count: audience.eligibleCount })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {fill(labels.audienceBreakdown, {
              unsubscribed: audience.excludedUnsubscribed,
              suppressed: audience.excludedSuppressed,
              noConsent: audience.excludedNoConsent,
              merchantOnly: audience.excludedMerchantSellerOnly,
              duplicates: audience.duplicatesRemoved,
            })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {fill(labels.localeBreakdown, { locales: localeText })}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <div className="font-medium text-slate-900">{labels.evidence}</div>
          <p className="mt-2 text-slate-700">
            {fill(labels.lifecycleLabel, { status: draft.lifecycle })}
          </p>
          <p className="mt-1 text-xs text-slate-500">{evidence.note}</p>
          <p className="mt-1 text-xs text-slate-500">
            {fill(labels.attributionLabel, {
              campaign: draft.attribution.utmCampaign,
              path: draft.attribution.recruitTrackPath,
            })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {fill(labels.productsLabel, {
              products: draft.productKeys.join(", ") || labels.productsNone,
            })}
          </p>
        </div>
      </div>
    </section>
  );
}
