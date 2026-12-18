
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Switch } from "@/components/ui/switch";
import { PageHeader, Panel } from "@/components/app/page-header";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { useTheme } from "@/components/app/theme-provider";
import { useStore } from "@/lib/store";

import {
  Bell,
  Info,
  Sprout,
  User,
  Languages,
  Sun,
  Moon,
  ShieldCheck,
  Palette,
} from "lucide-react";

export const Route = createFileRoute("/_app/settings")({
  head: () => ({
    meta: [
      { title: "Settings — PhasalSetu" },
      {
        name: "description",
        content: "Manage your PhasalSetu application settings.",
      },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const [reminders, setReminders] = useState(true);

  const farmer = useStore((s) => s.farmer);
  const { theme, setTheme } = useTheme();
  const { t } = useTranslation();

  const darkMode = theme === "dark";

  const panelClass = darkMode
    ? "border-white/10 bg-[#172b20]/95 text-white shadow-lg shadow-black/10 backdrop-blur-md"
    : "border-green-200/80 bg-white/90 text-gray-900 shadow-sm backdrop-blur-md";

  const sectionHeadingClass = darkMode
    ? "text-white"
    : "text-green-950";

  const secondaryTextClass = darkMode
    ? "text-white/65"
    : "text-gray-500";

  const iconBoxClass = darkMode
    ? "bg-green-900/60 text-green-300"
    : "bg-green-100 text-green-800";

  return (
    <div
      className="relative isolate -m-4 min-h-screen bg-cover bg-center bg-fixed p-4 transition-colors duration-300 sm:-m-6 sm:p-6"
      style={{
        backgroundImage: "url('/images/wheat-background.png')",
      }}
    >
      {/* Theme-aware background overlay */}
      <div
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-[2px] transition-colors duration-300 ${
          darkMode ? "bg-[#07160d]/85" : "bg-[#f4f7ee]/80"
        }`}
      />

      <div className="mx-auto max-w-5xl space-y-7 pb-10">

        {/* Page Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <PageHeader
            title={t("settings.title")}
            description={t("settings.subtitle")}
          />
          <LanguageSwitcher />
        </div>

        {/* Introduction */}
        <div
          className={`rounded-2xl border p-6 transition-colors duration-300 ${panelClass}`}
        >
          <div className="flex items-center gap-4">
            <div className={`rounded-xl p-3 ${iconBoxClass}`}>
              <Palette size={24} />
            </div>

            <div>
              <h2 className={`text-lg font-semibold ${sectionHeadingClass}`}>
                {t("settings.applicationPreferences")}
              </h2>

              <p className={`mt-1 text-sm ${secondaryTextClass}`}>
                {t("settings.preferencesDescription")}
              </p>
            </div>
          </div>
        </div>

        {/* Account Information */}
        <section className="space-y-3">
          <h2
            className={`flex items-center gap-2 text-lg font-semibold ${sectionHeadingClass}`}
          >
            <User size={19} />
            {t("settings.accountInformation")}
          </h2>

          <Panel className={`space-y-5 p-5 ${panelClass}`}>
            <div className="flex items-center gap-3">
              <div className={`rounded-lg p-2.5 ${iconBoxClass}`}>
                <User size={20} />
              </div>

              <div>
                <p className="font-semibold">
                  {t("settings.profileDetails")}
                </p>

                <p className={`text-sm ${secondaryTextClass}`}>
                  {t("settings.accountDescription")}
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className={`text-xs font-medium ${secondaryTextClass}`}>
                  {t("profile.fullName")}
                </p>

                <p className="mt-1 font-medium">
                  {farmer?.name || t("settings.notAvailable")}
                </p>
              </div>

              <div>
                <p className={`text-xs font-medium ${secondaryTextClass}`}>
                  {t("settings.emailAddress")}
                </p>

                <p className="mt-1 break-all font-medium">
                  {farmer?.email || t("settings.notAvailable")}
                </p>
              </div>
            </div>
          </Panel>
        </section>

        {/* Language */}
        <section className="space-y-3">
          <h2
            className={`flex items-center gap-2 text-lg font-semibold ${sectionHeadingClass}`}
          >
            <Languages size={19} />
            {t("settings.language")}
          </h2>

          <Panel
            className={`flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between ${panelClass}`}
          >
            <div>
              <p className="font-semibold">
                {t("settings.applicationLanguage")}
              </p>

              <p className={`mt-1 text-sm ${secondaryTextClass}`}>
                {t("settings.languageDescription")}
              </p>
            </div>

            <LanguageSwitcher />
          </Panel>
        </section>

        {/* Appearance */}
        <section className="space-y-3">
          <h2
            className={`flex items-center gap-2 text-lg font-semibold ${sectionHeadingClass}`}
          >
            <Palette size={19} />
            {t("settings.appearance")}
          </h2>

          <Panel className={`space-y-4 p-5 ${panelClass}`}>
            <div>
              <p className="font-semibold">
                {t("settings.displayTheme")}
              </p>

              <p className={`mt-1 text-sm ${secondaryTextClass}`}>
                {t("settings.themeDescription")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-pressed={!darkMode}
                className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-semibold transition ${
                  !darkMode
                    ? "border-green-700 bg-green-50 text-green-900 ring-2 ring-green-700/15"
                    : "border-gray-300 bg-white/5 text-current hover:border-green-500"
                }`}
              >
                <Sun size={19} />
                {t("settings.lightMode")}
              </button>

              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-pressed={darkMode}
                className={`flex items-center justify-center gap-2 rounded-xl border p-4 text-sm font-semibold transition ${
                  darkMode
                    ? "border-green-400 bg-green-900/50 text-green-100 ring-2 ring-green-400/20"
                    : "border-gray-300 bg-white/5 text-current hover:border-green-500"
                }`}
              >
                <Moon size={19} />
                {t("settings.darkMode")}
              </button>
            </div>

            <p className={`text-xs ${secondaryTextClass}`}>
              {t("settings.themeSaved")}
            </p>
          </Panel>
        </section>

        {/* Weekly Visit Reminder */}
        <section className="space-y-3">
          <h2
            className={`flex items-center gap-2 text-lg font-semibold ${sectionHeadingClass}`}
          >
            <Bell size={19} />
            {t("settings.weeklyVisitReminder")}
          </h2>

          <Panel
            className={`flex items-center justify-between gap-4 p-5 ${panelClass}`}
          >
            <div className="flex items-start gap-3">
              <div className={`rounded-lg p-2.5 ${iconBoxClass}`}>
                <Bell size={20} />
              </div>

              <div>
                <p className="font-semibold">
                  {t("settings.fieldVisitReminder")}
                </p>

                <p className={`mt-1 text-sm ${secondaryTextClass}`}>
                  {t("settings.reminderDescription")}
                </p>

                <p className={`mt-2 text-xs ${secondaryTextClass}`}>
                  {t("settings.notificationsDisabled")}
                </p>
              </div>
            </div>

            <Switch
              checked={reminders}
              onCheckedChange={setReminders}
              aria-label={t("settings.weeklyVisitReminder")}
            />
          </Panel>
        </section>

        {/* About PhasalSetu */}
        <section className="space-y-3">
          <h2
            className={`flex items-center gap-2 text-lg font-semibold ${sectionHeadingClass}`}
          >
            <Info size={19} />
            {t("settings.about")}
          </h2>

          <Panel className={`p-5 ${panelClass}`}>
            <div className="flex items-center gap-3">
              <div className={`rounded-xl p-3 ${iconBoxClass}`}>
                <Sprout size={23} />
              </div>

              <div>
                <p className="font-bold">PhasalSetu</p>

                <p className={`text-xs ${secondaryTextClass}`}>
                  {t("settings.appDescription")}
                </p>
              </div>
            </div>

            <p className={`mt-4 text-sm leading-6 ${secondaryTextClass}`}>
              {t("settings.aboutDescription")}
            </p>

            <div
              className={`mt-4 flex items-center gap-2 border-t pt-4 text-xs ${
                darkMode
                  ? "border-white/10 text-white/60"
                  : "border-gray-100 text-gray-500"
              }`}
            >
              <ShieldCheck size={15} className="text-green-600" />
              {t("settings.tagline")}
            </div>
          </Panel>
        </section>

      </div>
    </div>
  );
}
