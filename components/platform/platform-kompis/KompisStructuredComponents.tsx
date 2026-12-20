"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Images, Table2 } from "lucide-react";
import type { PlatformKompisAssistantLabels } from "@/lib/platform-kompis/labels";
import type { KompisStructuredComponent } from "@/lib/platform-kompis/structured-components";
import {
  dateKeyInTimeZone,
  formatDateKeyLabel,
  monthGridKeys,
  parseDateKey,
  shiftDateKey,
  shiftMonth,
  todayKeyInTimeZone,
  weekDayKeys,
  type KompisCalendarView,
} from "@/lib/platform-kompis/calendar-view";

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
              wide={wide}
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
  wide,
}: {
  component: Extract<KompisStructuredComponent, { type: "calendar" }>;
  labels: PlatformKompisAssistantLabels;
  locale: string;
  wide: boolean;
}) {
  const timeZone = safeTimeZone(component.timezone);
  const today = todayKeyInTimeZone(timeZone);
  const [view, setView] = useState<KompisCalendarView>(wide ? "month" : "agenda");
  const [anchor, setAnchor] = useState(today);
  const eventsByDay = useMemo(() => {
    const map = new Map<string, typeof component.events>();
    for (const event of component.events) {
      const key = dateKeyInTimeZone(event.startsAt, timeZone) ?? "unknown";
      const current = map.get(key) ?? [];
      current.push(event);
      map.set(key, current);
    }
    return map;
  }, [component, timeZone]);
  const parsedAnchor = parseDateKey(anchor) ?? parseDateKey(today)!;
  const monthCells = monthGridKeys(parsedAnchor.year, parsedAnchor.month);
  const weekCells = weekDayKeys(anchor);
  const dayEvents = eventsByDay.get(anchor) ?? [];

  function shiftAnchor(delta: number) {
    if (view === "month") {
      const next = shiftMonth(parsedAnchor.year, parsedAnchor.month, delta);
      setAnchor(`${next.year}-${String(next.month).padStart(2, "0")}-01`);
      return;
    }
    setAnchor(shiftDateKey(anchor, view === "week" ? delta * 7 : delta));
  }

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
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">{timeZone}</p>
        {view !== "agenda" ? (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftAnchor(-1)}
              className="rounded-lg border border-violet-200 bg-white p-1 text-violet-800"
              aria-label={labels.calendarPrev}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => shiftAnchor(1)}
              className="rounded-lg border border-violet-200 bg-white p-1 text-violet-800"
              aria-label={labels.calendarNext}
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
      {component.state === "ready" ? (
        view === "agenda" ? (
          <AgendaList events={component.events} locale={locale} timeZone={timeZone} labels={labels} />
        ) : view === "month" ? (
          <div className={`grid grid-cols-7 gap-1 ${wide ? "" : "overflow-x-auto"}`}>
            {monthCells.map((key) => {
              const inMonth = key.startsWith(
                `${parsedAnchor.year}-${String(parsedAnchor.month).padStart(2, "0")}`,
              );
              const count = eventsByDay.get(key)?.length ?? 0;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setAnchor(key);
                    setView("day");
                  }}
                  className={`min-h-12 rounded-lg border px-1 py-1 text-left text-[11px] ${
                    key === anchor
                      ? "border-emerald-500 bg-white"
                      : "border-white bg-white/70"
                  } ${inMonth ? "text-slate-800" : "text-slate-400"}`}
                >
                  <span className="block font-medium">{key.slice(8)}</span>
                  {count > 0 ? <span className="text-[#7430ef]">{count}</span> : null}
                </button>
              );
            })}
          </div>
        ) : view === "week" ? (
          <div className="grid gap-2 sm:grid-cols-7">
            {weekCells.map((key) => (
              <div key={key} className="rounded-lg border border-white bg-white p-2">
                <p className="text-xs font-semibold text-slate-500">
                  {formatDateKeyLabel(key, locale, timeZone)}
                </p>
                <EventList
                  events={eventsByDay.get(key) ?? []}
                  locale={locale}
                  timeZone={timeZone}
                  labels={labels}
                />
              </div>
            ))}
          </div>
        ) : (
          <div>
            <p className="mb-2 text-xs font-semibold text-slate-500">
              {formatDateKeyLabel(anchor, locale, timeZone)}
            </p>
            <EventList events={dayEvents} locale={locale} timeZone={timeZone} labels={labels} />
          </div>
        )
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

function AgendaList({
  events,
  locale,
  timeZone,
  labels,
}: {
  events: Extract<KompisStructuredComponent, { type: "calendar" }>["events"];
  locale: string;
  timeZone: string;
  labels: PlatformKompisAssistantLabels;
}) {
  const groups = new Map<string, typeof events>();
  for (const event of events) {
    const key = dateKeyInTimeZone(event.startsAt, timeZone) ?? event.startsAt;
    const current = groups.get(key) ?? [];
    current.push(event);
    groups.set(key, current);
  }
  return (
    <div className="space-y-3">
      {[...groups.entries()].map(([key, group]) => (
        <div key={key}>
          <p className="mb-1 text-xs font-semibold text-slate-500">
            {formatDateKeyLabel(key, locale, timeZone)}
          </p>
          <EventList events={group} locale={locale} timeZone={timeZone} labels={labels} />
        </div>
      ))}
    </div>
  );
}

function EventList({
  events,
  locale,
  timeZone,
  labels,
}: {
  events: Extract<KompisStructuredComponent, { type: "calendar" }>["events"];
  locale: string;
  timeZone: string;
  labels: PlatformKompisAssistantLabels;
}) {
  if (events.length === 0) {
    return <p className="mt-1 text-xs text-slate-500">{labels.calendarEmpty}</p>;
  }
  return (
    <ul className="mt-1 space-y-2">
      {events.map((event) => (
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
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const active = activeIndex == null ? null : component.items[activeIndex] ?? null;
  return (
    <section className="rounded-xl border border-[#e5e1ef] bg-white p-3">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Images className="size-4 text-[#7430ef]" aria-hidden />
        <span>{component.title || labels.galleryTitle}</span>
      </div>
      {component.state === "ready" && component.items.length > 0 ? (
        <ul className={`grid gap-2 ${wide ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"}`}>
          {component.items.map((item, index) => (
            <li key={item.id} className="overflow-hidden rounded-lg border border-slate-200">
              <button
                type="button"
                className="block w-full text-left"
                onClick={() => setActiveIndex(index)}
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
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((current) =>
                    current == null ? 0 : (current - 1 + component.items.length) % component.items.length,
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
              >
                {labels.galleryPrev}
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveIndex((current) =>
                    current == null ? 0 : (current + 1) % component.items.length,
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
              >
                {labels.galleryNext}
              </button>
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
              >
                {labels.close}
              </button>
            </div>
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
