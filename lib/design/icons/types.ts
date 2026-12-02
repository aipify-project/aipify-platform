import type { LucideIcon } from "lucide-react";

export type AipifyIconSize = 16 | 20 | 24 | 32;
export type AipifyStatusIconTone = "success" | "warning" | "danger" | "neutral" | "info";

export type AipifyIconDefinition = Readonly<{
  glyph: string;
  component: LucideIcon;
  loading?: true;
}>;

export type AipifyStatusIconDefinition = AipifyIconDefinition &
  Readonly<{ tone: AipifyStatusIconTone }>;
