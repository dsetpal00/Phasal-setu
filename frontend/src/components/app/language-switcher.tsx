import { useTranslation } from "react-i18next";

export function LanguageSwitcher() {
  const { i18n, t } = useTranslation();

  const language = i18n.resolvedLanguage === "hi" ? "hi" : "en";

  const changeLanguage = async (newLanguage: "en" | "hi") => {
    await i18n.changeLanguage(newLanguage);
    localStorage.setItem("phasalsetu-language", newLanguage);
    document.documentElement.lang = newLanguage;
  };

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-border bg-background p-1"
      aria-label={t("settings.applicationLanguage")}
    >
      <button
        type="button"
        onClick={() => void changeLanguage("en")}
        aria-pressed={language === "en"}
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          language === "en"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent"
        }`}
      >
        English
      </button>

      <button
        type="button"
        onClick={() => void changeLanguage("hi")}
        aria-pressed={language === "hi"}
        className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
          language === "hi"
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-accent"
        }`}
      >
        हिन्दी
      </button>
    </div>
  );
}
