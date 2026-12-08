"use client";

import { SettingsCard } from "@/components/settings/settings-card";
import { ActionButtonGroup } from "@/components/shared/action-button";
import { useInstallPrompt } from "@/features/account/hooks/use-install-prompt";
import { DevicePhoneMobileIcon } from "@heroicons/react/24/outline";
import { Button } from "@heroui/react";
import { useTranslations } from "next-intl";

/**
 * Installing Norish as an app: the button the browser offers where it offers
 * one, and the browser's own instructions where it does not. Phone and
 * desktop are told apart, because adding to the home screen is four taps on
 * iOS and two on Android.
 */
export default function InstallAppCard() {
  const t = useTranslations("settings.user.install");
  const state = useInstallPrompt();

  if (state.kind === "installed") {
    return (
      <SettingsCard
        description={t("installedDescription")}
        icon={DevicePhoneMobileIcon}
        title={t("title")}
      >
        <p className="text-muted text-sm" data-testid="install-installed">
          {t("installed")}
        </p>
      </SettingsCard>
    );
  }

  return (
    <SettingsCard description={t("description")} icon={DevicePhoneMobileIcon} title={t("title")}>
      {state.kind === "prompt" ? (
        <ActionButtonGroup>
          <Button data-testid="install-button" variant="primary" onPress={state.install}>
            {t("button")}
          </Button>
        </ActionButtonGroup>
      ) : (
        <p className="text-muted text-sm" data-testid="install-instructions">
          {state.phone ? t("iosInstructions") : t("desktopInstructions")}
        </p>
      )}
    </SettingsCard>
  );
}
