import { redirect } from "next/navigation";

/**
 * Product Center lives at /platform/sellers/products (locale editor, benefits, media, channels).
 * Keep this route as a stable redirect so legacy nav and bookmarks still resolve.
 */
export default function PlatformProductManagementPage() {
  redirect("/platform/sellers/products");
}
