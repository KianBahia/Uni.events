// i18next initialisation — mirrors the multi-language support in the Kotlin app.
// English is the source language. All other languages are stubs to be translated.
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as Localization from 'expo-localization';
import { AppLanguage } from './model/enums/AppLanguage';

import en from './locales/en/translation.json';
import fr from './locales/fr/translation.json';
import de from './locales/de/translation.json';
import it from './locales/it/translation.json';
import es from './locales/es/translation.json';
import ja from './locales/ja/translation.json';

const resources = {
  en: { translation: en },
  fr: { translation: fr },
  de: { translation: de },
  it: { translation: it },
  es: { translation: es },
  ja: { translation: ja },
};

const deviceLanguageTag = Localization.getLocales()[0]?.languageTag ?? 'en';
const deviceLang = deviceLanguageTag.split('-')[0];
const supportedLanguages: string[] = Object.keys(resources);
const fallbackLng = 'en';

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: supportedLanguages.includes(deviceLang) ? deviceLang : fallbackLng,
    fallbackLng,
    interpolation: {
      escapeValue: false,
    },
  });

export function changeLanguage(language: AppLanguage) {
  if (language === AppLanguage.SYSTEM) {
    const tag = deviceLanguageTag.split('-')[0];
    i18n.changeLanguage(supportedLanguages.includes(tag) ? tag : fallbackLng);
  } else {
    i18n.changeLanguage(language);
  }
}

export default i18n;
