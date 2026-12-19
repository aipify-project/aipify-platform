import AuthLayout from "@/components/auth/AuthLayout";
import { FreeAccountRegisterForm } from "@/components/auth/FreeAccountRegisterForm";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function RegisterPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) {
    redirect("/app");
  }

  const locale = await getLocale();
  const dict = await getDictionary(locale, ["common", "auth"]);
  const t = createTranslator(dict);

  return (
    <AuthLayout
      appName={t("common.appName")}
      title={t("auth.freeAccount.title")}
      subtitle={t("auth.freeAccount.subtitle")}
      trustNote={t("auth.wizard.trustNote")}
    >
      <FreeAccountRegisterForm
        labels={{
          fullName: t("auth.freeAccount.fullName"),
          email: t("auth.freeAccount.email"),
          password: t("auth.freeAccount.password"),
          confirmPassword: t("auth.freeAccount.confirmPassword"),
          acceptTerms: t("auth.freeAccount.acceptTerms"),
          termsLink: t("auth.freeAccount.termsLink"),
          privacyLink: t("auth.freeAccount.privacyLink"),
          createAccount: t("auth.freeAccount.createAccount"),
          hasAccount: t("auth.freeAccount.hasAccount"),
          signIn: t("auth.freeAccount.signIn"),
          checkEmail: t("auth.freeAccount.checkEmail"),
          continueWorkspace: t("auth.freeAccount.continueWorkspace"),
          match: t("auth.wizard.passwordStrength.match"),
          mismatch: t("auth.wizard.passwordStrength.mismatch"),
          errors: {
            requiredFields: t("auth.errors.requiredFields"),
            emailInvalid: t("auth.freeAccount.errors.emailInvalid"),
            passwordTooShort: t("auth.errors.passwordTooShort"),
            passwordMismatch: t("auth.errors.passwordMismatch"),
            termsRequired: t("auth.freeAccount.errors.termsRequired"),
            emailAlreadyRegistered: t("auth.errors.emailAlreadyRegistered"),
            rateLimit: t("auth.freeAccount.errors.rateLimit"),
            generic: t("auth.errors.generic"),
          },
        }}
      />
    </AuthLayout>
  );
}
