import { AIPIFY_APP_ICONS } from "./app-icons";
import { AIPIFY_PRODUCT_ICONS } from "./product-icons";
import { AIPIFY_STATUS_ICONS } from "./status-icons";

/** Complete inventory for tooling; import the relevant group on customer surfaces. */
export const AIPIFY_ICONS = {
  ...AIPIFY_PRODUCT_ICONS,
  ...AIPIFY_APP_ICONS,
  ...AIPIFY_STATUS_ICONS,
} as const;

export type AipifyIconId = keyof typeof AIPIFY_ICONS;
