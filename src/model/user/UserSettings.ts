// Mirrors UserSettings.kt
import { AppLanguage } from '../enums/AppLanguage';

export interface UserSettings {
  readonly isDarkMode: boolean;
  readonly language: AppLanguage;
}

export const defaultUserSettings: UserSettings = {
  isDarkMode: false,
  language: AppLanguage.SYSTEM,
};
