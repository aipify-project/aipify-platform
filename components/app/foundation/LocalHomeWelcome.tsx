"use client";

import { useEffect, useState } from "react";
import { resolveWelcomeGreetingHour } from "@/lib/app/foundation-home-attention";

export function LocalHomeWelcome({
  profileName,
  organizationName,
  labels,
}: {
  profileName: string | null;
  organizationName: string | null;
  labels: {
    welcomeNamed: string;
    welcomePersonNamed: string;
    welcomeGeneric: string;
    greetingMorning: string;
    greetingAfternoon: string;
    greetingEvening: string;
  };
}) {
  const [hour, setHour] = useState<number | null>(null);

  useEffect(() => {
    setHour(new Date().getHours());
  }, []);

  const person = profileName?.trim() || null;
  const org = organizationName?.trim() || null;
  if (person) {
    if (hour == null) return labels.welcomeGeneric;
    const period = resolveWelcomeGreetingHour(hour);
    const greeting =
      period === "morning"
        ? labels.greetingMorning
        : period === "afternoon"
          ? labels.greetingAfternoon
          : labels.greetingEvening;
    return labels.welcomePersonNamed.replace("{name}", person).replace("{greeting}", greeting);
  }
  if (org) return labels.welcomeNamed.replace("{organization}", org);
  return labels.welcomeGeneric;
}
