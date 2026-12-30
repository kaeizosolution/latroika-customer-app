import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import * as RNLocalize from 'react-native-localize';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Import translations
import en from './locales/en.json';
import fr from './locales/fr.json';

// Get device language
const getDeviceLanguage = () => {
  const locales = RNLocalize.getLocales();
  return locales[0].languageCode; // Example: "en", "fr"
};

const LANG_STORAGE_KEY = 'app_language';

i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
    },
    lng: getDeviceLanguage(), // Set default language
    fallbackLng: 'en', // Fallback language
    interpolation: {
      escapeValue: false,
    },
  });

// Restore saved language selection (if any)
(async () => {
  try {
    const saved = await AsyncStorage.getItem(LANG_STORAGE_KEY);
    const lang = String(saved || '').trim();
    if (lang) {
      await i18n.changeLanguage(lang);
    }
  } catch (e) {}
})();

export default i18n;