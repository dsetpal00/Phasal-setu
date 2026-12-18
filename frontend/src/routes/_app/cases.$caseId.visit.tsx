import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Wheat, Moon, Sun } from "lucide-react";
import { api, type Case } from "@/lib/api";
import { VisitForm } from "@/components/app/visit-form";
import { useTheme } from "@/components/app/theme-provider";

export const Route = createFileRoute("/_app/cases/$caseId/visit")({
  head: () => ({ meta: [{ title: "Upload leaf images — PhasalSetu" }] }),
  component: NewVisit,
});

function NewVisit() {
  const { caseId } = Route.useParams();
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const { data: c, error } = useQuery({
    queryKey: ["case", caseId],
    queryFn: () => api<Case>(`/cases/${caseId}`),
  });

  if (error) {
    return <p className="text-destructive">{error.message}</p>;
  }

  if (!c) {
    return <p>{t("newVisit.loading")}</p>;
  }

  return (
    <div
      className={`relative isolate min-h-screen w-full overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-[#091a10]" : "bg-[#edf3e9]"
      }`}
    >
      {/* Wheat field background */}
      <div
        className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/images/wheat-background.png')",
        }}
      />

      {/* Theme overlay */}
      <div
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-[1px] transition-colors duration-300 ${
          isDark ? "bg-[#07130b]/85" : "bg-[#f1f7ef]/85"
        }`}
      />

      {/* Back navigation */}
      <Link
        to="/cases/$caseId"
        params={{ caseId }}
        className={`absolute left-5 top-3 z-20 inline-flex items-center gap-2 rounded-lg text-sm font-medium transition sm:left-7 ${
          isDark ? "text-[#b8d2bd] hover:text-[#a4d9ad]" : "text-[#315b3d] hover:text-[#075b35]"
        }`}
      >
        <ArrowLeft className="size-4" />
        {t("newVisit.backTo")} {c.title}
      </Link>

      {/* Light / Dark Mode Toggle */}
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={t(isDark ? "common.switchToLightMode" : "common.switchToDarkMode")}
        title={t(isDark ? "common.switchToLightMode" : "common.switchToDarkMode")}
        className={`absolute right-5 top-3 z-20 flex size-10 items-center justify-center rounded-full border shadow-sm transition hover:scale-105 sm:right-7 ${
          isDark
            ? "border-[#45624b] bg-[#183523] text-[#f2d58b] hover:bg-[#254630]"
            : "border-[#d9e1d8] bg-white text-[#173d29] hover:bg-[#edf5ed]"
        }`}
      >
        {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      </button>

      {/* Main content */}
      <main className="relative z-10 flex min-h-screen w-full flex-col items-center px-4 pt-10 pb-4 sm:px-6 lg:pt-10">
        <div className="w-full max-w-3xl">
          {/* Page heading */}
          <div className="mb-3 text-center">
            <div
              className={`mx-auto mb-2 flex size-10 items-center justify-center rounded-xl border shadow-sm ${
                isDark
                  ? "border-[#365b43] bg-[#193b27] text-[#a6d8ad]"
                  : "border-[#dce8dc] bg-white/90 text-[#075b35]"
              }`}
            >
              <Wheat className="size-5" />
            </div>

            <h1
              className={`text-xl font-bold tracking-tight sm:text-2xl ${
                isDark ? "text-[#e2eee4]" : "text-[#173d26]"
              }`}
            >
              {t("newVisit.title")}
            </h1>

            <p
              className={`mx-auto mt-1 max-w-xl text-sm leading-5 ${
                isDark ? "text-[#b8cbbc]" : "text-[#526354]"
              }`}
            >
              {t("newVisit.subtitle")}
            </p>
          </div>

          {/* Centered form card */}
          <section
            className={`overflow-hidden rounded-2xl border shadow-xl transition-colors duration-300 ${
              isDark
                ? "border-[#294a34] bg-[#10251a]/95 shadow-black/20"
                : "border-[#dce8dc] bg-white/95 shadow-[#173d26]/10"
            }`}
          >
            {/* Form card heading */}
            <div
              className={`border-b px-4 py-3 sm:px-5 ${
                isDark ? "border-[#36533d]" : "border-[#e5ece4]"
              }`}
            >
              <h2 className={`text-base font-bold ${isDark ? "text-[#e2eee4]" : "text-[#173d26]"}`}>
                {t("newVisit.uploadTitle")}
              </h2>

              <p
                className={`mt-1 text-xs sm:text-sm ${
                  isDark ? "text-[#b1c4b5]" : "text-[#68786b]"
                }`}
              >
                {t("newVisit.uploadDescription")}
              </p>
            </div>

            {/* Existing form component */}
            <div className="p-4 sm:p-5">
              <VisitForm caseId={caseId} />
            </div>
          </section>

          {/* Photography guidance */}
          <div
            className={`mt-3 rounded-xl border px-5 py-3 shadow-sm transition-colors duration-300 ${
              isDark ? "border-[#294a34] bg-[#10251a]/95" : "border-[#dce8dc] bg-white/85"
            }`}
          >
            <p className={`text-sm font-semibold ${isDark ? "text-[#a9d6b0]" : "text-[#245b35]"}`}>
              {t("newVisit.photographyTips")}
            </p>

            <p className={`mt-1 text-sm leading-5 ${isDark ? "text-[#b8cbbc]" : "text-[#526354]"}`}>
              {t("newVisit.photographyDescription")}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
