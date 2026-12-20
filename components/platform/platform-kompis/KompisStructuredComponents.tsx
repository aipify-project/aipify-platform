"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, Images, Table2 } from "lucide-react";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import type { KompisStructuredComponent } from "@/lib/platform-kompis/structured-components";

type CalendarView = "agenda" | "day" | "week" | "month";

type Props = {
  components: KompisStructuredComponent[];
  labels: PlatformKompisAssistantLabels;
  locale: string;
  wide: boolean;
};

export function KompisStructuredComponents({ components, labels, locale, wide }: Props) {
  if (components.length === 0) return null;
  return (
    <div className={`mt-3 space-y-3 ${wide ? "w-full" : ""}`}>
      {components.map((component, index) => {
        if (component.type === "calendar") {
          return (
            <CalendarBlock
              key={`calendar-${index}`}
              component={component}
              labels={labels}
              locale={locale}
            />
          );
        }
        if (component.type === "image_gallery") {
          return (
            <GalleryBlock
              key={`gallery-${index}`}
              component={component}
              labels={labels}
              wide={wide}
            />
          );
        }
        if (component.type === "data_table") {
          return (
            <TableBlock key={`table-${index}`} component={component} labels={labels} wide={wide} />
          );
        }
        return null;
      })}
    </div>
  );
}

function CalendarBlock({
  component,
  labels,
  locale,
}: {
  component: Extract<KompisStructuredComponent, { type: "calendar" }>;
  labels: PlatformKompisAssistantLabels;
  locale: string;
}) {
  const [view, setView] = useState<CalendarView>("agenda");
  const timeZone = safeTimeZone(component.timezone);
  const grouped = useMemo(
    () => groupEvents(component.events, locale, view, timeZone),
    [component.events, locale, view, timeZone],
  );
  return (
    <section className="rounded-xl border border-[#e5e1ef] bg-[#faf8ff] p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <CalendarDays className="size-4 text-[#7430ef]" aria-hidden />
          <span>{component.title || labels.calendarTitle}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {([
            ["agenda", labels.calendarAgenda],
            ["day", labels.calendarDay],
            ["week", labels.calendarWeek],
            ["month", labels.calendarMonth],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`rounded-lg px-2 py-1 text-xs font-medium ${
                view === key ? "bg-white text-[#7430ef] ring-1 ring-emerald-500" : "text-slate-600"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="mb-2 text-xs text-slate-500">{timeZone}</p>
      {component.state === "ready" ? (
        <div className="space-y-3">
          {grouped.map((group) => (
            <div key={group.key}>
              <p className="mb-1 text-xs font-semibold text-slate-500">{group.label}</p>
              <ul className="space-y-2">
                {group.events.map((event) => (
                  <li
                    key={event.id}
                    className="rounded-lg border border-white bg-white px-3 py-2 text-sm text-slate-800"
                  >
                    {event.href ? (
                      <Link href={event.href} className="font-medium text-violet-800 hover:underline">
                        {event.title}
                      </Link>
                    ) : (
                      <p className="font-medium">{event.title}</p>
                    )}
                    <p className="mt-0.5 text-xs text-slate-500">
                      {formatEventTime(event.startsAt, locale, timeZone)} · {event.durationMinutes}{" "}
                      {labels.duration}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-600">
          {component.state === "empty"
            ? labels.calendarEmpty
            : component.state === "forbidden"
              ? labels.calendarForbidden
              : labels.calendarUnavailable}
        </p>
      )}
      {component.href ? (
        <Link
          href={component.href}
          className="mt-3 inline-flex h-9 items-center rounded-lg border border-violet-200 bg-white px-3 text-xs font-medium text-violet-800"
        >
          {labels.calendarOpenMeetings}
        </Link>
      ) : null}
    </section>
  );
}

function GalleryBlock({
  component,
  labels,
  wide,
}: {
  component: Extract<KompisStructuredComponent, { type: "image_gallery" }>;
  labels: PlatformKompisAssistantLabels;
  wide: boolean;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = component.items.find((item) => item.id === activeId) ?? null;
  return (
    <section className="rounded-xl border border-[#e5e1ef] bg-white p-3">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Images className="size-4 text-[#7430ef]" aria-hidden />
        <span>{component.title || labels.galleryTitle}</span>
      </div>
      {component.state === "ready" && component.items.length > 0 ? (
        <ul className={`grid gap-2 ${wide ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
          {component.items.map((item) => (
            <li key={item.id} className="overflow-hidden rounded-lg border border-slate-200">
              <button
                type="button"
                className="block w-full text-left"
                onClick={() => setActiveId(item.id)}
              >
                {/* Authorized thumbnail only — never invent image bytes. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.thumbnailUrl} alt={item.alt} className="h-24 w-full object-cover" />
                <p className="truncate px-2 py-1 text-xs text-slate-600">{item.alt}</p>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">
          {component.state === "empty" ? labels.galleryEmpty : labels.galleryUnavailable}
        </p>
      )}
      {active ? (
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={active.thumbnailUrl}
            alt={active.alt}
            className="max-h-72 w-full object-contain"
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="truncate text-xs text-slate-600">{active.alt}</p>
            <button
              type="button"
              onClick={() => setActiveId(null)}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
            >
              {labels.close}
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TableBlock({
  component,
  labels,
  wide,
}: {
  component: Extract<KompisStructuredComponent, { type: "data_table" }>;
  labels: PlatformKompisAssistantLabels;
  wide: boolean;
}) {
  if (component.state !== "ready" || component.rows.length === 0) {
    return <p className="text-sm text-slate-600">{labels.tableUnavailable}</p>;
  }
  return (
    <section className={`overflow-x-auto rounded-xl border border-[#e5e1ef] ${wide ? "w-full" : ""}`}>
      <div className="flex items-center gap-2 border-b border-[#e5e1ef] bg-[#faf8ff] px-3 py-2 text-sm font-semibold text-slate-800">
        <Table2 className="size-4 text-[#7430ef]" aria-hidden />
        <span>{component.title || labels.tableTitle}</span>
      </div>
      <table className="min-w-full text-left text-xs text-slate-700">
        <thead className="bg-white">
          <tr>
            {component.columns.map((column) => (
              <th key={column} className="px-3 py-2 font-semibold">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {component.rows.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`} className="border-t border-slate-100">
              {row.map((cell, cellIndex) => (
                <td key={`cell-${rowIndex}-${cellIndex}`} className="px-3 py-2">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function safeTimeZone(value: string): string {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date());
    return value;
  } catch {
    return "UTC";
  }
}

function formatEventTime(value: string, locale: string, timeZone: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(date);
}

function isoWeekKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const utc = new Date(Date.UTC(year, month - 1, day));
  const weekday = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - weekday);
  const weekYear = utc.getUTCFullYear();
  const yearStart = new Date(Date.UTC(weekYear, 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${weekYear}-W${String(week).padStart(2, "0")}`;
}

function groupEvents(
  events: Extract<KompisStructuredComponent, { type: "calendar" }>["events"],
  locale: string,
  view: CalendarView,
  timeZone: string,
) {
  const groups = new Map<string, { key: string; label: string; events: typeof events }>();
  for (const event of events) {
    const date = new Date(event.startsAt);
    const valid = !Number.isNaN(date.getTime());
    const key = !valid
      ? "unknown"
      : view === "month"
        ? new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit" }).format(date)
        : view === "week"
          ? isoWeekKey(date, timeZone)
          : new Intl.DateTimeFormat("en-CA", {
              timeZone,
              year: "numeric",
              month: "2-digit",
              day: "2-digit",
            }).format(date);
    const label = !valid
      ? event.startsAt
      : view === "month"
        ? new Intl.DateTimeFormat(locale, { timeZone, month: "long", year: "numeric" }).format(date)
        : view === "week"
          ? `${new Intl.DateTimeFormat(locale, { timeZone, month: "short", day: "numeric" }).format(date)} · ${isoWeekKey(date, timeZone)}`
          : new Intl.DateTimeFormat(locale, { timeZone, dateStyle: "full" }).format(date);
    const current = groups.get(key) ?? { key, label, events: [] };
    current.events.push(event);
    groups.set(key, current);
  }
  return [...groups.values()];
}
