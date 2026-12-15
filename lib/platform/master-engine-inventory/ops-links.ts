/**
 * Deep links into existing Platform ops — Language, Email, Health.
 * No parallel monitoring product.
 */

import type { MasterEngineOpsLink } from "./types";

export const MASTER_ENGINE_OPS_LINKS: readonly MasterEngineOpsLink[] = [
  {
    id: "languageCenter",
    href: "/platform/language-center",
    labelKey: "opsLinks.languageCenter",
  },
  {
    id: "emailStudio",
    href: "/platform/communications/email-studio",
    labelKey: "opsLinks.emailStudio",
  },
  {
    id: "communications",
    href: "/platform/communications",
    labelKey: "opsLinks.communications",
  },
  {
    id: "platformHealth",
    href: "/platform/operations/platform-health",
    labelKey: "opsLinks.platformHealth",
  },
] as const;
