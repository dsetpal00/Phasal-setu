import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type { FormEvent } from "react";
import { toast } from "sonner";
import { useTranslation } from "react-i18next";
import { post, type Case } from "@/lib/api";
import { useTheme } from "@/components/app/theme-provider";
import {
  PlusCircle,
  Info,
  CheckCircle2,
  Home,
  ChevronRight,
  Wheat,
  MapPin,
  Sprout,
  Moon,
  Sun,
} from "lucide-react";

export const Route = createFileRoute("/_app/cases/new")({
  component: NewCase,
});

function NewCase() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const c = await post<Case>("/cases", Object.fromEntries(formData));

      void navigate({
        to: "/cases/$caseId/visit",
        params: { caseId: c.id },
      });
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const features = ["feature1", "feature2", "feature3", "feature4"];

  return (
    <div
      className={`relative isolate min-h-screen w-full overflow-hidden ${
        isDark ? "bg-[#091a10]" : "bg-[#edf3e9]"
      }`}
    >
      <div
        className="absolute inset-0 -z-20 bg-cover bg-center"
        style={{
          backgroundImage: "url('/images/wheat-background.png')",
        }}
      />

      <div
        className={`absolute inset-0 -z-10 backdrop-blur-[2px] ${
          isDark ? "bg-[#07130b]/85" : "bg-[#edf3e9]/75"
        }`}
      />

      <main className="relative min-h-screen w-full px-5 pb-5 pt-6 sm:px-7 lg:px-8 lg:pt-7">
        {/* Breadcrumb and theme toggle */}
        <div className="mb-3 flex items-center justify-between gap-3">
          <div
            className={`flex items-center gap-2 text-xs font-medium ${
              isDark ? "text-[#b7d0bc]" : "text-[#244b32]"
            }`}
          >
            <Home size={16} />
            <span>{t("common.home")}</span>
            <ChevronRight size={14} />
            <span>{t("newCase.pageTitle")}</span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t(isDark ? "common.switchToLightMode" : "common.switchToDarkMode")}
            title={t(isDark ? "common.switchToLightMode" : "common.switchToDarkMode")}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border shadow-sm transition ${
              isDark
                ? "border-[#45624b] bg-[#183523] text-[#f2d58b] hover:bg-[#254630]"
                : "border-[#d9e1d8] bg-white text-[#173d29] hover:bg-[#edf5ed]"
            }`}
          >
            {isDark ? <Sun size={20} /> : <Moon size={20} />}
          </button>
        </div>

        {/* Page heading */}
        <div className={`mb-4 border-l-4 pl-4 ${isDark ? "border-[#75b984]" : "border-[#43834b]"}`}>
          <h1
            className={`text-2xl font-bold tracking-tight sm:text-3xl ${
              isDark ? "text-[#e7f1e8]" : "text-[#153b25]"
            }`}
          >
            {t("newCase.pageTitle")}
          </h1>
          <p className={`mt-1 text-xs sm:text-sm ${isDark ? "text-[#b1c4b5]" : "text-[#526354]"}`}>
            {t("newCase.pageSubtitle")}
          </p>
        </div>

        <div className="grid w-full grid-cols-1 items-stretch gap-4 xl:grid-cols-[1.25fr_0.9fr]">
          {/* Form card */}
          <section
            className={`h-full min-w-0 rounded-2xl border p-4 shadow-lg sm:p-5 ${
              isDark ? "border-[#294a34] bg-[#10251a]/95" : "border-white/80 bg-white/95"
            }`}
          >
            <div className="mb-3 flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  isDark ? "bg-[#244c32] text-[#a6d8ad]" : "bg-[#eaf3e8] text-[#21643c]"
                }`}
              >
                <Wheat size={22} />
              </div>

              <div>
                <h2 className={`text-lg font-bold ${isDark ? "text-[#e2eee4]" : "text-[#183d29]"}`}>
                  {t("newCase.fieldDetails")}
                </h2>
                <p className={`text-xs ${isDark ? "text-[#a4b9a9]" : "text-[#78847a]"}`}>
                  {t("newCase.fieldDetailsSubtitle")}
                </p>
              </div>
            </div>

            <form onSubmit={submit} className="space-y-2.5">
              {/* Case title */}
              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-[#dce9df]" : "text-[#263b2d]"
                  }`}
                >
                  {t("newCase.caseTitle")} <span className="text-red-600">*</span>
                </label>
                <input
                  name="title"
                  type="text"
                  placeholder={t("newCase.caseTitlePlaceholder")}
                  maxLength={120}
                  required
                  className={`h-10 w-full rounded-lg border px-3 text-sm outline-none transition placeholder:text-[#9aa39b] focus:ring-2 ${
                    isDark
                      ? "border-[#365b43] bg-[#142d20] text-[#e5eee6] placeholder:text-[#8da495] focus:border-[#75b984] focus:ring-[#75b984]/15"
                      : "border-[#d9e1d8] bg-white text-[#263b2d] focus:border-[#43834b] focus:ring-[#43834b]/15"
                  }`}
                />
              </div>

              {/* Location */}
              <div>
                <label
                  className={`mb-1 flex items-center gap-2 text-xs font-semibold ${
                    isDark ? "text-[#dce9df]" : "text-[#263b2d]"
                  }`}
                >
                  <MapPin size={14} className={isDark ? "text-[#91c99b]" : "text-[#43834b]"} />
                  {t("newCase.location")}
                </label>
                <input
                  name="location_label"
                  type="text"
                  placeholder={t("newCase.locationPlaceholder")}
                  maxLength={160}
                  className={`h-10 w-full rounded-lg border px-3 text-sm outline-none transition placeholder:text-[#9aa39b] focus:ring-2 ${
                    isDark
                      ? "border-[#365b43] bg-[#142d20] text-[#e5eee6] placeholder:text-[#8da495] focus:border-[#75b984] focus:ring-[#75b984]/15"
                      : "border-[#d9e1d8] bg-white text-[#263b2d] focus:border-[#43834b] focus:ring-[#43834b]/15"
                  }`}
                />
              </div>

              {/* Wheat variety */}
              <div>
                <label
                  className={`mb-1 flex items-center gap-2 text-xs font-semibold ${
                    isDark ? "text-[#dce9df]" : "text-[#263b2d]"
                  }`}
                >
                  <Sprout size={14} className={isDark ? "text-[#91c99b]" : "text-[#43834b]"} />
                  {t("newCase.wheatVariety")}
                </label>
                <select
                  name="variety"
                  defaultValue=""
                  className={`h-10 w-full rounded-lg border px-3 text-sm outline-none transition focus:ring-2 ${
                    isDark
                      ? "border-[#365b43] bg-[#142d20] text-[#e5eee6] focus:border-[#75b984] focus:ring-[#75b984]/15"
                      : "border-[#d9e1d8] bg-white text-[#45564a] focus:border-[#43834b] focus:ring-[#43834b]/15"
                  }`}
                >
                  <option value="" disabled>
                    {t("newCase.selectVariety")}
                  </option>
                  <option value="Sharbati">Sharbati</option>
                  <option value="Lokwan">Lokwan</option>
                  <option value="HD 2967">HD 2967</option>
                  <option value="HD 3086">HD 3086</option>
                  <option value="Other">{t("common.other")}</option>
                </select>
              </div>

              {/* Description */}
              <div>
                <label
                  className={`mb-1 block text-xs font-semibold ${
                    isDark ? "text-[#dce9df]" : "text-[#263b2d]"
                  }`}
                >
                  {t("newCase.description")}
                </label>
                <textarea
                  name="description"
                  placeholder={t("newCase.descriptionPlaceholder")}
                  maxLength={2000}
                  rows={2}
                  className={`h-[68px] w-full resize-y rounded-lg border px-3 py-2 text-sm outline-none transition placeholder:text-[#9aa39b] focus:ring-2 ${
                    isDark
                      ? "border-[#365b43] bg-[#142d20] text-[#e5eee6] placeholder:text-[#8da495] focus:border-[#75b984] focus:ring-[#75b984]/15"
                      : "border-[#d9e1d8] bg-white text-[#263b2d] focus:border-[#43834b] focus:ring-[#43834b]/15"
                  }`}
                />
              </div>

              {/* Buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#075b35] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#064a2c] focus:outline-none focus:ring-2 focus:ring-[#075b35]/30"
                >
                  <PlusCircle size={17} />
                  {t("newCase.createCase")}
                </button>

                <button
                  type="reset"
                  className={`h-10 rounded-lg border px-5 text-sm font-semibold transition ${
                    isDark
                      ? "border-[#46644d] bg-[#1a3825] text-[#d8e8da] hover:bg-[#254630]"
                      : "border-[#a8bca9] bg-white text-[#244b32] hover:bg-[#eff5ed]"
                  }`}
                >
                  {t("common.clear")}
                </button>
              </div>
            </form>
          </section>

          {/* Information card */}
          <section
            className={`h-full min-w-0 overflow-hidden rounded-2xl border shadow-lg ${
              isDark ? "border-[#294a34] bg-[#10251a]/95" : "border-white/80 bg-[#f8faf4]/95"
            }`}
          >
            <div
              className="h-36 bg-cover bg-center sm:h-40 xl:h-44"
              style={{
                backgroundImage: "url('/images/wheat-background.png')",
              }}
            />

            <div className="p-4 sm:p-5">
              <div className="mb-3 flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    isDark ? "bg-[#244c32] text-[#a6d8ad]" : "bg-[#eaf3e8] text-[#397c43]"
                  }`}
                >
                  <Info size={20} />
                </div>
                <h2 className={`text-lg font-bold ${isDark ? "text-[#e2eee4]" : "text-[#173d26]"}`}>
                  {t("newCase.whatIsCase")}
                </h2>
              </div>

              <p
                className={`text-xs leading-6 sm:text-sm ${
                  isDark ? "text-[#b8cbbc]" : "text-[#526354]"
                }`}
              >
                {t("newCase.caseExplanation")}
              </p>

              <div
                className={`my-3 border-t ${isDark ? "border-[#36533d]" : "border-[#dce5d9]"}`}
              />

              <div className="space-y-2.5">
                {features.map((feature) => (
                  <div key={feature} className="flex items-start gap-2.5">
                    <CheckCircle2
                      size={18}
                      className={`mt-0.5 shrink-0 ${isDark ? "text-[#91c99b]" : "text-[#438b48]"}`}
                    />
                    <p
                      className={`text-xs leading-5 sm:text-sm ${
                        isDark ? "text-[#c6d8c9]" : "text-[#34463a]"
                      }`}
                    >
                      {t(`newCase.${feature}`)}
                    </p>
                  </div>
                ))}
              </div>

              <div
                className={`mt-4 rounded-lg border p-3 ${
                  isDark ? "border-[#365b43] bg-[#193b27]" : "border-[#dce8d9] bg-[#edf5e9]"
                }`}
              >
                <p
                  className={`text-xs font-semibold ${
                    isDark ? "text-[#a9d6b0]" : "text-[#245b35]"
                  }`}
                >
                  {t("newCase.monitoringTitle")}
                </p>
                <p
                  className={`mt-1 text-xs leading-5 ${
                    isDark ? "text-[#bed0c1]" : "text-[#526354]"
                  }`}
                >
                  {t("newCase.monitoringDescription")}
                </p>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
