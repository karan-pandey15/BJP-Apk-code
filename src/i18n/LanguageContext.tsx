import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { translations, type SupportedLanguage, type TranslationKey } from './translations';

const STORAGE_KEY = 'user_language';

type LanguageContextType = {
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  t: (key: TranslationKey, defaultText?: string) => string;
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<SupportedLanguage>('English');

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((savedLang) => {
      if (
        savedLang === 'English' ||
        savedLang === 'Hindi' ||
        savedLang === 'Gujarati' ||
        savedLang === 'Marathi'
      ) {
        setLanguageState(savedLang);
      }
    });
  }, []);

  const setLanguage = async (newLang: SupportedLanguage) => {
    setLanguageState(newLang);
    await AsyncStorage.setItem(STORAGE_KEY, newLang);
  };

  const t = (key: TranslationKey, defaultText?: string): string => {
    const dict = translations[language] || translations.English;
    const value = dict[key];
    if (value) return value;
    return defaultText ?? translations.English[key] ?? String(key);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    // Fallback if component is rendered outside provider
    return {
      language: 'English',
      setLanguage: async () => {},
      t: (key: TranslationKey, defaultText?: string) =>
        translations.English[key] ?? defaultText ?? String(key),
    };
  }
  return context;
};
