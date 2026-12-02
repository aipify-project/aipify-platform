import type {
  AipifyIconDefinition,
  AipifyIconSize,
  AipifyStatusIconTone,
} from "@/lib/design/icons/types";

const toneClass = {
  inherit: "",
  accent: "text-aipify-companion",
  success: "text-emerald-800",
  warning: "text-amber-900",
  danger: "text-red-800",
  neutral: "text-aipify-text-secondary",
  info: "text-aipify-accent",
} satisfies Record<"inherit" | "accent" | AipifyStatusIconTone, string>;

type AipifyIconProps = {
  icon: AipifyIconDefinition;
  size?: AipifyIconSize;
  tone?: keyof typeof toneClass;
  className?: string;
  /** For standalone meaningful graphics. Name an icon-only control on the control itself. */
  label?: string;
};

export function AipifyIcon({
  icon,
  size = 20,
  tone = "inherit",
  className = "",
  label,
}: AipifyIconProps) {
  const Glyph = icon.component;
  return (
    <Glyph
      size={size}
      strokeWidth={2}
      focusable="false"
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? "img" : undefined}
      className={[
        "shrink-0",
        toneClass[tone],
        icon.loading ? "motion-safe:animate-spin" : "",
        className,
      ].join(" ")}
    />
  );
}

const tileClass = {
  compact: "size-9 rounded-lg",
  standard: "size-11 rounded-xl",
  large: "size-12 rounded-xl",
} as const;

export function AipifyIconTile({
  variant = "standard",
  ...props
}: AipifyIconProps & { variant?: keyof typeof tileClass }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-aipify-accent-soft ${tileClass[variant]}`}
    >
      <AipifyIcon tone="accent" {...props} />
    </span>
  );
}
