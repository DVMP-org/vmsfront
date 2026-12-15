import {
  getUserPreference,
  setUserPreference,
} from "@/features/user-preferences/api";

export interface PwaInstallPromptPreference {
  dismissed: boolean;
}

const PWA_INSTALL_PROMPT_PREFERENCE_KEY = "pwa_install_prompt";

export async function getPwaInstallPromptPreference(): Promise<PwaInstallPromptPreference> {
  const preference = await getUserPreference<PwaInstallPromptPreference>(
    PWA_INSTALL_PROMPT_PREFERENCE_KEY,
  );
  return preference.value ?? { dismissed: false };
}

export async function dismissPwaInstallPrompt(): Promise<PwaInstallPromptPreference> {
  const preference = await setUserPreference(
    PWA_INSTALL_PROMPT_PREFERENCE_KEY,
    { dismissed: true },
  );
  return preference.value ?? { dismissed: true };
}
