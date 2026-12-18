"use client";

import { AipifyLoadingState, type AipifyLoadingStateProps } from "@/components/ui/aipify-loading-state";
import { AIPIFY_LOADER_DEFAULT_LABEL } from "@/lib/loading/aipify-loader-assets";

type LoaderSize = "xs" | "sm" | "md" | "lg";

export type AipifyLoaderProps = {
  label?: string;
  accessibilityLabel?: string;
  size?: LoaderSize;
  centered?: boolean;
  fullPage?: boolean;
  subtle?: boolean;
  className?: string;
  showActivePulse?: boolean;
  showStatusIndicator?: boolean;
  preset?: AipifyLoadingStateProps["preset"];
};

export function AipifyLoader({
  label,
  accessibilityLabel,
  size = "md",
  centered = true,
  fullPage = false,
  className = "",
  showActivePulse = true,
  showStatusIndicator = false,
  preset = "workspace",
}: AipifyLoaderProps) {
  // Animation-first: omit visible copy unless callers pass an explicit label.
  // Accessibility text falls back inside AipifyLoadingState via sr-only.
  void AIPIFY_LOADER_DEFAULT_LABEL;
  return (
    <AipifyLoadingState
      message={label}
      accessibilityLabel={accessibilityLabel}
      preset={preset}
      size={size}
      centered={centered}
      fullPage={fullPage}
      className={className}
      showActivePulse={showActivePulse}
      showStatusIndicator={showStatusIndicator}
    />
  );
}
