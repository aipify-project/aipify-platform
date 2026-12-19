import { Suspense } from "react";
import AuthLayout from "@/components/auth/AuthLayout";
import { EmployeeSetupPanel } from "@/components/auth/EmployeeSetupPanel";
import { AipifyLoader } from "@/components/ui/aipify-loader";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function EmployeeSetupPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale, ["common", "auth"]);
  const t = createTranslator(dict);

  return (
    <AuthLayout
      appName={t("common.appName")}
      title={t("auth.setup.title")}
      subtitle={t("auth.setup.subtitle")}
    >
      <Suspense
        fallback={
          <div className="flex min-h-[96px] items-center justify-center">
            <AipifyLoader centered />
          </div>
        }
      >
        <EmployeeSetupPanel
          labels={{
            continueCta: t("auth.setup.continueCta"),
            signIn: t("auth.setup.signIn"),
            invalid: t("auth.setup.invalid"),
            mismatch: t("auth.setup.mismatch"),
            pending: t("auth.setup.pending"),
            unavailable: t("auth.setup.unavailable"),
          }}
        />
      </Suspense>
    </AuthLayout>
  );
}
