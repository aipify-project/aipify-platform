export const AIPIFY_RENTAL_SECTIONS = [
  { key: "overview", href: "/app/rental" },
  { key: "calendar", href: "/app/rental/calendar" },
  { key: "reservations", href: "/app/rental/reservations" },
  { key: "assets", href: "/app/rental/assets" },
  { key: "handover", href: "/app/rental/handover" },
  { key: "maintenance", href: "/app/rental/maintenance" },
  { key: "payments", href: "/app/rental/payments" },
  { key: "policies", href: "/app/rental/policies" },
  { key: "reports", href: "/app/rental/reports" },
  { key: "connect", href: "/app/rental/connect" },
] as const;

export type AipifyRentalSection = (typeof AIPIFY_RENTAL_SECTIONS)[number]["key"];

export function getAipifyRentalActiveSection(pathname: string): AipifyRentalSection {
  if (pathname === "/app/rental" || pathname === "/app/rental/") {
    return "overview";
  }
  const match = AIPIFY_RENTAL_SECTIONS.find(
    (s) => s.key !== "overview" && pathname.startsWith(s.href),
  );
  return match?.key ?? "overview";
}
