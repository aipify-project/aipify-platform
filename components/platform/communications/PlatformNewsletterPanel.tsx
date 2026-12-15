"use client";

import { useMemo, useState } from "react";
import { CalendarClock, PauseCircle, Newspaper } from "lucide-react";
import { AipifyStatusBadge } from "@/components/ui/aipify-status-badge";
import { PlatformLayoutClasses } from "@/lib/design";
import {
  advanceNewsletterLifecycle,
  buildNewsletterAudienceSnapshot,
  createNewsletterCampaignDraft,
  newsletterScheduleReadModel,
  previewNewsletterCampaign,
  selectNewsletterCrossSell,
  buildNewsletterProductCatalogCards,
} from "@/lib/communication/newsletter-management";
import type { Locale } from "@/lib/i18n/config";

type Labels = {
  title: string;
  hint: string;
  scheduleTitle: string;
  audienceTitle: string;
  productsTitle: string;
  introLabel: string;
  previewTitle: string;
  markReviewed: string;
  markApproved: string;
  pause: string;
  disarmed: string;
  unverifiedCount: string;
  nextOccurrence: string;
};

export function PlatformNewsletterPanel({
  labels,
  locale,
}: {
  labels: Labels;
  locale: Locale;
}) {
  const schedule = useMemo(() => newsletterScheduleReadModel(), []);
  const audience = useMemo(
    () =>
      buildNewsletterAudienceSnapshot({
        sampleRecipients: [
          { recipientRef: "r1", addressKey: "a@example.com" },
          { recipientRef: "r1", addressKey: "a@example.com" },
          { recipientRef: "r2", addressKey: "b@example.com" },
        ],
      }),
    [],
  );
  const catalog = useMemo(() => buildNewsletterProductCatalogCards(), []);
  const crossSell = useMemo(() => selectNewsletterCrossSell(catalog), [catalog]);

  const [intro, setIntro] = useState(
    "Here is what is new in Aipify — product updates selected for eligible customers and Growth Partners.",
  );
  const [draft, setDraft] = useState(() =>
    createNewsletterCampaignDraft({ locale, intro }),
  );

  const preview = previewNewsletterCampaign({ ...draft, intro });

  return (
    <section id="newsletter" className={`${PlatformLayoutClasses.card} mt-8`}>
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0EAFE] text-[#7C3AED] ring-1 ring-[#E4D9FD]">
          <Newspaper className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{labels.title}</h2>
          <p className="mt-1 text-sm text-slate-600">{labels.hint}</p>
        </div>
      </div>
      <div className="mt-4">
        <AipifyStatusBadge kind="restricted" label={labels.disarmed} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <div className="flex items-center gap-2 font-medium text-slate-900">
            <CalendarClock className="h-4 w-4 text-[#7C3AED]" aria-hidden="true" />
            {labels.scheduleTitle}
          </div>
          <p className="mt-2 text-slate-700">
            {labels.nextOccurrence}: {schedule.nextOccurrenceKey}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {schedule.proposed.daysOfMonth.join(" / ")} · {schedule.proposed.hour}:
            {String(schedule.proposed.minute).padStart(2, "0")} {schedule.proposed.timeZone}
          </p>
          <p className="mt-1 text-xs text-slate-500">{schedule.note}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <div className="font-medium text-slate-900">{labels.audienceTitle}</div>
          <p className="mt-2 text-slate-700">{labels.unverifiedCount}</p>
          <p className="mt-1 text-xs text-slate-500">
            Dedupe sample: {audience.dedupedSampleSize} · merchant sellers excluded by default
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm">
          <div className="font-medium text-slate-900">{labels.productsTitle}</div>
          <ul className="mt-2 space-y-1 text-xs text-slate-600">
            {crossSell.map((row) => (
              <li key={row.productKey}>
                {row.productKey} · {row.reason}
                {row.buyCtaAllowed ? "" : " · no buy CTA"}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <label className="mt-6 block text-sm text-slate-700">
        <span className="font-medium">{labels.introLabel}</span>
        <textarea
          className="mt-1 min-h-[100px] w-full rounded-lg border border-slate-200 px-3 py-2"
          value={intro}
          onChange={(e) => {
            setIntro(e.target.value);
            setDraft(createNewsletterCampaignDraft({ locale, intro: e.target.value }));
          }}
        />
      </label>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-lg border border-slate-200 bg-white px-3 text-sm"
          onClick={() => setDraft(advanceNewsletterLifecycle(draft, "reviewed"))}
        >
          {labels.markReviewed}
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center rounded-lg border border-green-600 bg-white px-3 text-sm text-green-800"
          onClick={() => setDraft(advanceNewsletterLifecycle({ ...draft, intro }, "approved"))}
        >
          {labels.markApproved}
        </button>
        <button
          type="button"
          className="inline-flex h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm"
          onClick={() => setDraft(advanceNewsletterLifecycle({ ...draft, intro }, "paused"))}
        >
          <PauseCircle className="h-4 w-4" aria-hidden="true" />
          {labels.pause}
        </button>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-slate-900">{labels.previewTitle}</h3>
        <p className="mt-1 text-xs text-slate-500">
          Lifecycle: {draft.lifecycle} · products: {draft.products.length}
        </p>
        {preview.ok ? (
          <div
            className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-[#F7F6F3] p-3 text-xs"
            dangerouslySetInnerHTML={{ __html: preview.html }}
          />
        ) : (
          <p className="mt-3 text-sm text-amber-800">{preview.reason}</p>
        )}
      </div>
    </section>
  );
}
