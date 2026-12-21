import Link from "next/link";
import { Suspense } from "react";
import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { TwoFactorSetupPanel } from "@/components/app/two-factor";
import { AipifyLoadingState } from "@/components/ui/aipify-loading-state";
import { AppLayoutClasses } from "@/lib/design/app-layout";
import { getCustomerAppDictionaryForModule, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { lookupDictionaryString } from "@/lib/i18n/lookup-dictionary-string";
import { createTranslator } from "@/lib/i18n/translate";

export default async function TwoFactorSettingsPage() {
  const locale = await getLocale();
  const dict = await getCustomerAppDictionaryForModule(locale, "twoFactor", ["portalStructure"]);
  const authDict = await getDictionary(locale, ["auth"]);
  const t = createTranslator(dict);
  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");
  const tAuth = createTranslator(authDict);
  const p = "customerApp.twoFactor";
  const settingsLabel =
    lookupDictionaryString(dict, "customerApp.securityHub.breadcrumbSettings") ??
    t(`${p}.backToSettings`);
  const securityLabel =
    lookupDictionaryString(dict, "customerApp.securityHub.title") ?? settingsLabel;

  return (
    <div className={`${AppLayoutClasses.page} space-y-6`}>
      <div className="flex justify-end">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${t(`${p}.title`)}`}
        />
      </div>
      <div>
        <p className="text-sm font-medium text-aipify-text-secondary">
          <Link href="/app/settings" className="hover:text-violet-700">
            {settingsLabel}
          </Link>
          <span className="mx-1.5">/</span>
          <Link href="/app/settings/security" className="hover:text-violet-700">
            {securityLabel}
          </Link>
          <span className="mx-1.5">/</span>
          <span>{t(`${p}.title`)}</span>
        </p>
      </div>
      <Suspense
        fallback={
          <AipifyLoadingState message={t(`${p}.loading`)} centered showStatusIndicator={false} />
        }
      >
        <TwoFactorSetupPanel
          labels={{
            title: t(`${p}.title`),
            subtitle: t(`${p}.subtitle`),
            cardDescription: t(`${p}.cardDescription`),
            whyExplanation: t(`${p}.whyExplanation`),
            authenticatorNote: t(`${p}.authenticatorNote`),
            requiredNotice: t(`${p}.requiredNotice`),
            statusEnabled: t(`${p}.statusEnabled`),
            statusDisabled: t(`${p}.statusDisabled`),
            enableTitle: t(`${p}.enableTitle`),
            qrScanLabel: t(`${p}.qrScanLabel`),
            supportedApps: t(`${p}.supportedApps`),
            enableStepScan: t(`${p}.enableStepScan`),
            enableStepConfirm: t(`${p}.enableStepConfirm`),
            manualKey: t(`${p}.manualKey`),
            copyKey: t(`${p}.copyKey`),
            copiedKey: t(`${p}.copiedKey`),
            confirmPassword: t(`${p}.confirmPassword`),
            confirmPasswordHint: t(`${p}.confirmPasswordHint`),
            confirmCode: t(`${p}.confirmCode`),
            codeFromAppTitle: t(`${p}.codeFromAppTitle`),
            codeFromAppBody: t(`${p}.codeFromAppBody`),
            codeFromAppStep1: t(`${p}.codeFromAppStep1`),
            codeFromAppStep2: t(`${p}.codeFromAppStep2`),
            codeFromAppStep3: t(`${p}.codeFromAppStep3`),
            applePasswordsTip: t(`${p}.applePasswordsTip`),
            openInAuthenticator: t(`${p}.openInAuthenticator`),
            googleAuthenticatorHint: t(`${p}.googleAuthenticatorHint`),
            resetEnrollment: t(`${p}.resetEnrollment`),
            invalidCodeHelp: t(`${p}.invalidCodeHelp`),
            enable: t(`${p}.enable`),
            disable: t(`${p}.disable`),
            disablePasswordHint: t(`${p}.disablePasswordHint`),
            regenerate: t(`${p}.regenerate`),
            viewRecoveryCodes: t(`${p}.viewRecoveryCodes`),
            viewRecoveryCodesHint: t(`${p}.viewRecoveryCodesHint`),
            enabledSuccessTitle: t(`${p}.enabledSuccessTitle`),
            enabledSuccessBody: t(`${p}.enabledSuccessBody`),
            enabledDate: t(`${p}.enabledDate`),
            verificationMethod: t(`${p}.verificationMethod`),
            verificationMethodValue: t(`${p}.verificationMethodValue`),
            recoveryCodesStatus: t(`${p}.recoveryCodesStatus`),
            recoveryCodesGenerated: t(`${p}.recoveryCodesGenerated`),
            recoveryCodesNone: t(`${p}.recoveryCodesNone`),
            recoveryTitle: t(`${p}.recoveryTitle`),
            recoveryNotice: t(`${p}.recoveryNotice`),
            recoveryRemaining: t(`${p}.recoveryRemaining`),
            saveCodes: t(`${p}.saveCodes`),
            copyCodes: t(`${p}.copyCodes`),
            downloadCodes: t(`${p}.downloadCodes`),
            printCodes: t(`${p}.printCodes`),
            copiedCodes: t(`${p}.copiedCodes`),
            loading: t(`${p}.loading`),
            saving: t(`${p}.saving`),
            done: t(`${p}.done`),
            backToSettings: t(`${p}.backToSettings`),
            errors: {
              generic: t(`${p}.errors.generic`),
              invalidCode: t(`${p}.errors.invalidCode`),
              invalidPassword: t(`${p}.errors.invalidPassword`),
              passwordRequired: t(`${p}.errors.passwordRequired`),
              codeRequired: t(`${p}.errors.codeRequired`),
              noPendingEnrollment: t(`${p}.errors.noPendingEnrollment`),
              notEnabled: t(`${p}.errors.notEnabled`),
              requiredByPolicy: t(`${p}.errors.requiredByPolicy`),
              configError: t(`${p}.errors.configError`),
            },
            verificationCode: {
              groupLabel: tAuth("auth.verificationCode.groupLabel"),
              digitLabel: tAuth("auth.verificationCode.digitLabel"),
            },
          }}
        />
      </Suspense>
    </div>
  );
}
