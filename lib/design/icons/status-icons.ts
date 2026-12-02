import {
  AlertTriangle,
  Archive,
  CalendarX,
  CircleCheck,
  CircleHelp,
  CircleMinus,
  CircleX,
  Clock,
  FilePen,
  LoaderCircle,
  Lock,
  PauseCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import type { AipifyStatusIconDefinition } from "./types";

export const AIPIFY_STATUS_ICONS = {
  "status.active": { glyph: "circle-check", component: CircleCheck, tone: "success" },
  "status.pending": { glyph: "clock", component: Clock, tone: "warning" },
  "status.blocked": { glyph: "circle-x", component: CircleX, tone: "danger" },
  "status.inactive": { glyph: "circle-minus", component: CircleMinus, tone: "neutral" },
  "status.attention": { glyph: "alert-triangle", component: AlertTriangle, tone: "warning" },
  "status.verified": { glyph: "shield-check", component: ShieldCheck, tone: "success" },
  "status.locked": { glyph: "lock", component: Lock, tone: "neutral" },
  "status.syncing": { glyph: "refresh-cw", component: RefreshCw, tone: "info" },
  "status.success": { glyph: "circle-check", component: CircleCheck, tone: "success" },
  "status.error": { glyph: "circle-x", component: CircleX, tone: "danger" },
  "status.unknown": { glyph: "circle-help", component: CircleHelp, tone: "neutral" },
  "status.loading": { glyph: "loader-circle", component: LoaderCircle, tone: "neutral", loading: true },
  "status.suspended": { glyph: "pause-circle", component: PauseCircle, tone: "warning" },
  "status.expired": { glyph: "calendar-x", component: CalendarX, tone: "warning" },
  "status.draft": { glyph: "file-pen", component: FilePen, tone: "neutral" },
  "status.published": { glyph: "circle-check", component: CircleCheck, tone: "success" },
  "status.archived": { glyph: "archive", component: Archive, tone: "neutral" },
  "status.unavailable": { glyph: "circle-minus", component: CircleMinus, tone: "neutral" },
  "status.paid": { glyph: "circle-check", component: CircleCheck, tone: "success" },
  "status.overdue": { glyph: "alert-triangle", component: AlertTriangle, tone: "warning" },
} as const satisfies Readonly<Record<`status.${string}`, AipifyStatusIconDefinition>>;

export type AipifyStatusIconId = keyof typeof AIPIFY_STATUS_ICONS;
