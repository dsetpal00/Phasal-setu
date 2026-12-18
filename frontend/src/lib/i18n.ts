import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import en from "../locales/en/common.json";
import hi from "../locales/hi/common.json";

const getSavedLanguage = (): "en" | "hi" => {
  if (typeof window === "undefined") {
    return "en";
  }

  const savedLanguage = localStorage.getItem("phasalsetu-language");

  return savedLanguage === "hi" ? "hi" : "en";
};

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    hi: { translation: hi },
  },
  lng: getSavedLanguage(),
  fallbackLng: "en",
  interpolation: {
    escapeValue: false,
  },
  react: {
    useSuspense: false,
  },
});

if (typeof document !== "undefined") {
  document.documentElement.lang = i18n.resolvedLanguage ?? "en";
  i18n.on("languageChanged", (language) => {
    document.documentElement.lang = language;
  });
}

export default i18n;
