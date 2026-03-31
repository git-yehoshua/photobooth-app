import * as Localization from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { resources } from './resources';

const supportedLanguages = ['en', 'ko', 'fil'] as const;

function getInitialLanguage(): (typeof supportedLanguages)[number] {
  const primaryLocale = Localization.getLocales()[0];
  const languageCode = primaryLocale?.languageCode?.toLowerCase();

  if (languageCode && supportedLanguages.includes(languageCode as (typeof supportedLanguages)[number])) {
    return languageCode as (typeof supportedLanguages)[number];
  }

  return 'en';
}

const i18n = createInstance();

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    compatibilityJSON: 'v4',
    resources,
    lng: getInitialLanguage(),
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
  });
}

export default i18n;
