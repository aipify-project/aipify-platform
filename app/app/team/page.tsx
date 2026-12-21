import { HomeKompisHelpButton } from "@/components/app/foundation/HomeKompisHelpButton";
import { TeamCenterPanel } from "@/components/app/team/TeamCenterPanel";
import { getCustomerAppDictionaryForSplits, getDictionary } from "@/lib/i18n/get-dictionary";
import { getLocale } from "@/lib/i18n/get-locale";
import { createTranslator } from "@/lib/i18n/translate";

export default async function TeamPage() {
  const locale = await getLocale();
  const dict = {
    ...(await getCustomerAppDictionaryForSplits(locale, ["dashboard", "portalStructure"])),
    ...(await getDictionary(locale, ["dashboard", "branding"])),
  };
  const t = createTranslator(dict);

  const askKompis = t("customerApp.portalStructure.knowledge.askCompanion");

  return (
    <div className="space-y-4">
      <div className="flex justify-end px-6 pt-6">
        <HomeKompisHelpButton
          label={askKompis}
          query={`${askKompis}: ${t("customerApp.team.title")}`}
        />
      </div>
    <TeamCenterPanel
      locale={locale}
      labels={{
        title: t("customerApp.team.title"),
        subtitle: t("customerApp.team.subtitle"),
        loading: t("customerApp.team.loading"),
        empty: t("customerApp.team.empty"),
        pulseLabel: t("branding.pulseLabel"),
        members: t("customerApp.team.members"),
        invitations: t("customerApp.team.invitations"),
        noInvitations: t("customerApp.team.noInvitations"),
        columns: {
          name: t("customerApp.team.columns.name"),
          email: t("customerApp.team.columns.email"),
          role: t("customerApp.team.columns.role"),
          status: t("customerApp.team.columns.status"),
          actions: t("customerApp.team.columns.actions"),
        },
        roleLabels: {
          owner: t("dashboard.roles.owner"),
          admin: t("dashboard.roles.admin"),
          administrator: t("dashboard.roles.admin"),
          support: t("dashboard.roles.support"),
          support_agent: t("dashboard.roles.support"),
          staff: t("dashboard.roles.staff"),
          read_only: t("dashboard.roles.read_only"),
          manager: t("dashboard.roles.admin"),
          viewer: t("dashboard.roles.read_only"),
        },
        inviteSoon: t("customerApp.team.inviteSoon"),
        achievementBadges: t("customerApp.team.achievementBadges"),
        noAchievementBadges: t("customerApp.team.noAchievementBadges"),
        viewCertifications: t("customerApp.team.viewCertifications"),
        loadError: t("customerApp.team.loadError"),
        retry: t("customerApp.team.retry"),
        unavailable: t("customerApp.team.unavailable"),
        suspend: t("customerApp.team.suspend"),
        suspendConfirm: t("customerApp.team.suspendConfirm"),
        saveRole: t("customerApp.team.saveRole"),
        actionError: t("customerApp.team.actionError"),
        actionSaved: t("customerApp.team.actionSaved"),
        statusLabels: {
          active: t("customerApp.team.statusLabels.active"),
          pending: t("customerApp.team.statusLabels.pending"),
          invited: t("customerApp.team.statusLabels.invited"),
          inactive: t("customerApp.team.statusLabels.inactive"),
          suspended: t("customerApp.team.statusLabels.suspended"),
        },
        invitePrepareTitle: t("customerApp.team.invitePrepareTitle"),
        inviteEmail: t("customerApp.team.inviteEmail"),
        inviteName: t("customerApp.team.inviteName"),
        invitePrepare: t("customerApp.team.invitePrepare"),
        invitePrepared: t("customerApp.team.invitePrepared"),
        inviteEmailNotSent: t("customerApp.team.inviteEmailNotSent"),
        inviteSetupLink: t("customerApp.team.inviteSetupLink"),
        inviteSeatBlocked: t("customerApp.team.inviteSeatBlocked"),
        inviteAlreadyPending: t("customerApp.team.inviteAlreadyPending"),
        cancelInvite: t("customerApp.team.cancelInvite"),
        cancelInviteConfirm: t("customerApp.team.cancelInviteConfirm"),
        restore: t("customerApp.team.restore"),
        restoreConfirm: t("customerApp.team.restoreConfirm"),
        restoreBlocked: t("customerApp.team.restoreBlocked"),
        lastOwnerProtected: t("customerApp.team.lastOwnerProtected"),
        inviteExpires: t("customerApp.team.inviteExpires"),
      }}
    />
    </div>
  );
}
