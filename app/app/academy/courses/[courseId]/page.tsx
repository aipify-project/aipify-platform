import { AcademyCoursePlayerPanel } from "@/components/app/academy/AcademyCoursePlayerPanel";
import { MerchantSellerWorkspaceNavLoader } from "@/components/app/sales-partner-commercial/MerchantSellerWorkspaceNavLoader";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForModule } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { sanitizeSellerAcademyReturnTo } from "@/lib/certified-sales-partner/academy/seller-academy-journey";

type PageProps = {
  params: Promise<{ courseId: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AcademyCoursePage({ params, searchParams }: PageProps) {
  const { courseId } = await params;
  const query = (await searchParams) ?? {};
  const rawReturn = typeof query.returnTo === "string" ? query.returnTo : null;
  const catalogHref = sanitizeSellerAcademyReturnTo(rawReturn) ?? "/app/academy?tab=catalog";
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "aipifyAcademy", [
    "dashboard",
    "academy",
  ]);
  const t = createTranslator(dict);
  const p = "customerApp.aipifyAcademy";

  return (
    <div className={`${AppLayoutClasses.page} ${AppLayoutClasses.sectionGap}`}>
      <MerchantSellerWorkspaceNavLoader />
      <AcademyCoursePlayerPanel
        courseId={courseId}
        locale={locale}
        catalogHref={catalogHref}
        labels={{
          loading: t(`${p}.loading`),
          loadError: t(`${p}.loadError`),
          retry: t(`${p}.retry`),
          courseUnavailable: t(`${p}.courseUnavailable`),
          contentUnavailable: t(`${p}.contentUnavailable`),
          enrollFailed: t(`${p}.enrollFailed`),
          enrollSuccess: t(`${p}.enrollSuccess`),
          completeFailed: t(`${p}.completeFailed`),
          completeSuccess: t(`${p}.completeSuccess`),
          completeCourse: t(`${p}.completeCourse`),
          startCourse: t(`${p}.startCourse`),
          continueCourse: t(`${p}.continueCourse`),
          previousLesson: t(`${p}.previousLesson`),
          completeAndContinue: t(`${p}.completeAndContinue`),
          lessonNav: t(`${p}.lessonNav`),
          closeLessonNav: t(`${p}.closeLessonNav`),
          minutes: t(`${p}.minutes`),
          issuerAipify: t(`${p}.issuerAipify`),
          backToCatalog: t(`${p}.backToCatalog`),
          askKompis: t(`${p}.askKompis`),
          kompisPrompt: t(`${p}.kompisPrompt`),
          statusCompleted: t(`${p}.statusCompleted`),
          tabMine: t(`${p}.tabMine`),
          progressSaveFailed: t(`${p}.progressSaveFailed`),
          lessonTranscript: t(`${p}.lessonTranscript`),
          lessonFiles: t(`${p}.lessonFiles`),
          lessonLinks: t(`${p}.lessonLinks`),
        }}
      />
    </div>
  );
}
