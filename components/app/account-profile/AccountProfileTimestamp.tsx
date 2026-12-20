"use client";

import { useEffect, useState } from "react";
import { formatPlatformDateTimeShort } from "@/lib/platform-presentation-quality/date-time";

export function AccountProfileTimestamp({
  value,
  locale,
  emptyFallback,
  invalidFallback,
}: {
  value: string | null;
  locale: string;
  emptyFallback: string;
  invalidFallback: string;
}) {
  const [label, setLabel] = useState(() =>
    formatPlatformDateTimeShort(value, {
      locale,
      emptyFallback,
      invalidFallback,
    }),
  );

  useEffect(() => {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    setLabel(
      formatPlatformDateTimeShort(value, {
        locale,
        timeZone,
        emptyFallback,
        invalidFallback,
      }),
    );
  }, [emptyFallback, invalidFallback, locale, value]);

  return <>{label}</>;
}
