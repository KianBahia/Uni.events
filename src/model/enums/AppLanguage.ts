// Mirrors AppLanguage.kt — note: Kotlin only had EN/FR; we support all 6 as per i18n spec.
export enum AppLanguage {
  SYSTEM = 'system',
  ENGLISH = 'en',
  FRENCH = 'fr',
  GERMAN = 'de',
  ITALIAN = 'it',
  SPANISH = 'es',
  JAPANESE = 'ja',
}

export function appLanguageFromTag(tag: string | null | undefined): AppLanguage {
  return (Object.values(AppLanguage).find((v) => v === tag) as AppLanguage) ?? AppLanguage.SYSTEM;
}
