"use client";

import { useEffect, useState } from "react";
import { formatPlatformDateTimeClock } from "@/lib/platform-presentation-quality";

export function LocalLastUpdated({
  value,
  locale,
  emptyFallback,
}: {
  value: string | null;
  locale: string;
  emptyFallback: string;
}) {
  const [label, setLabel] = useState(emptyFallback);

  useEffect(() => {
    setLabel(
      formatPlatformDateTimeClock(value, {
        locale,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        emptyFallback,
        invalidFallback: emptyFallback,
      }),
    );
  }, [emptyFallback, locale, value]);

  return <>{label}</>;
}
