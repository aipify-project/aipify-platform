import { redirect } from "next/navigation";

/** Legacy deep link — canonical Language Center is `/platform/language-center`. */
export default function PlatformTranslationManagementRedirectPage() {
  redirect("/platform/language-center?tab=translations");
}
