


import { createFileRoute } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  CheckCircle2,
  ExternalLink,
  ShieldAlert,
  BookOpen,
  Leaf,
  Activity,
} from "lucide-react";

import { PageHeader } from "@/components/app/page-header";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { DISEASES, DISEASE_ORDER } from "@/lib/diseases";
import { useTheme } from "@/components/app/theme-provider";

export const Route = createFileRoute("/_app/guide")({
  head: () => ({
    meta: [
      { title: "Disease guide — PhasalSetu" },
      {
        name: "description",
        content:
          "General management information for Yellow Rust, Brown Rust and Septoria in wheat.",
      },
      { property: "og:title", content: "Disease guide — PhasalSetu" },
      {
        property: "og:description",
        content:
          "General management information for Yellow Rust, Brown Rust and Septoria in wheat.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Guide,
});

function Guide() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const isDark = theme === "dark";

  const colors = {
    section: isDark
      ? "border-[#294a34] bg-[#10251a]/95"
      : "border-[#dce8dc] bg-white/95",
    heading: isDark ? "text-[#e2eee4]" : "text-[#173d26]",
    body: isDark ? "text-[#b8cbbc]" : "text-[#526354]",
    muted: isDark ? "text-[#a4b9a9]" : "text-[#68786b]",
    subCard: isDark
      ? "border-[#36533d] bg-[#193b27]"
      : "border-[#e4ebe1] bg-[#f8faf6]",
    subHeading: isDark ? "text-[#cde2d0]" : "text-[#244b32]",
    border: isDark ? "border-[#36533d]" : "border-[#e5ece4]",
    accent: isDark ? "text-[#a6d8ad]" : "text-[#17643b]",
  };

  return (
    <div
      className={`relative isolate min-h-full w-full overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-[#091a10]" : "bg-[#edf3e9]"
      }`}
    >
      {/* Wheat background */}
      <div
        className="pointer-events-none absolute inset-0 -z-20 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/images/wheat-background.png')",
        }}
      />

      {/* Theme background overlay */}
      <div
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-[1px] transition-colors duration-300 ${
          isDark ? "bg-[#07130b]/85" : "bg-[#f1f7ef]/85"
        }`}
      />

      {/* Main content */}
      <main className="relative z-10 space-y-2 px-4 pb-5 pt-[4px] sm:px-5 sm:pb-5 sm:pt-1">

        {/* Page heading and language switcher */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <PageHeader
              title={t("guide.title")}
              description={t("guide.subtitle")}
            />
          </div>

          <div className="shrink-0">
            <LanguageSwitcher />
          </div>
        </div>

        {/* Knowledge Centre */}
        <section
          className={`-mt-5 rounded-2xl border px-4 py-2 shadow-sm sm:px-5 ${colors.section}`}
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div
                className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                  isDark
                    ? "bg-[#244c32] text-[#a6d8ad]"
                    : "bg-[#eaf3e8] text-[#075b35]"
                }`}
              >
                <BookOpen size={21} />
              </div>

              <div>
                <h2 className={`text-base font-bold sm:text-lg ${colors.heading}`}>
                  {t("guide.knowledgeCentre")}
                </h2>

                <p className={`mt-0.5 text-xs leading-5 sm:text-sm ${colors.muted}`}>
                  {t("guide.knowledgeDescription")}
                </p>
              </div>
            </div>

            <div
              className={`flex shrink-0 items-center gap-2 self-start rounded-lg px-3 py-2 sm:self-center ${
                isDark ? "bg-[#193b27]" : "bg-[#edf5e9]"
              }`}
            >
              <Leaf size={17} className={colors.accent} />

              <span
                className={`text-xs font-semibold ${
                  isDark ? "text-[#a9d6b0]" : "text-[#245b35]"
                }`}
              >
                {t("guide.wheatReference")}
              </span>
            </div>
          </div>
        </section>

        {/* Disclaimer */}
        <section
          className={`flex items-center gap-3 rounded-xl border px-4 py-2 text-xs shadow-sm sm:text-sm ${
            isDark
              ? "border-[#49613d] bg-[#283b25]/95 text-[#d1dfc9]"
              : "border-[#d4e6d2] bg-[#eaf4e8]/95 text-[#315b3d]"
          }`}
        >
          <ShieldAlert className={`size-5 shrink-0 ${colors.accent}`} />

          <p className="leading-5">
            {t("guide.disclaimer")}
          </p>
        </section>

        {/* Disease section heading */}
        <div className={`flex items-end justify-between gap-3 border-b pb-1.5 ${colors.border}`}>
          <div>
            <h2 className={`text-lg font-bold sm:text-xl ${colors.heading}`}>
              {t("guide.wheatLeafConditions")}
            </h2>

            <p className={`mt-0.5 text-xs sm:text-sm ${colors.muted}`}>
              {t("guide.conditionsDescription")}
            </p>
          </div>

          <span
            className={`shrink-0 text-xs font-semibold sm:text-sm ${
              isDark ? "text-[#a6d8ad]" : "text-[#397c58]"
            }`}
          >
            {t("guide.referenceEntries", { count: DISEASE_ORDER.length })}
          </span>
        </div>

        {/* Disease cards */}
        <div className="space-y-4">
          {DISEASE_ORDER.map((id, index) => {
            const d = DISEASES[id];
            const diseaseKey = `diseases.${id}`;

            const diseaseName = t(`${diseaseKey}.name`, {
              defaultValue: d.name,
            });

            const pathogen = t(`${diseaseKey}.pathogen`, {
              defaultValue: d.pathogen || "Wheat leaf condition",
            });

            const shortDescription = t(`${diseaseKey}.short`, {
              defaultValue: d.short,
            });

            const conditions = t(`${diseaseKey}.conditions`, {
              defaultValue: d.conditions,
            });

            return (
              <article
                key={id}
                className={`overflow-hidden rounded-2xl border shadow-sm transition duration-200 hover:shadow-md ${
                  isDark
                    ? "border-[#294a34] bg-[#10251a]/95"
                    : "border-[#dce8dc] bg-white/95"
                }`}
              >
                <div className="grid gap-0 lg:grid-cols-[240px_minmax(0,1fr)]">

                  {/* Disease image */}
                  <div
                    className={`relative min-h-[210px] overflow-hidden lg:min-h-[310px] ${
                      isDark ? "bg-[#193b27]" : "bg-[#edf5e9]"
                    }`}
                  >
                    <img
                      src={d.image}
                      alt={t("guide.diseaseImageAlt", {
                        disease: diseaseName,
                      })}
                      loading="lazy"
                      className="absolute inset-0 size-full object-cover"
                    />

                    <div
                      className={`absolute left-3 top-3 rounded-lg border px-3 py-1.5 shadow-sm ${
                        isDark
                          ? "border-[#49614d] bg-[#10251a]/95"
                          : "border-white/70 bg-white/95"
                      }`}
                    >
                      <span
                        className={`text-[10px] font-bold tracking-wide ${
                          isDark ? "text-[#a9d6b0]" : "text-[#245b35]"
                        }`}
                      >
                        {t("guide.referenceNumber", {
                          number: String(index + 1).padStart(2, "0"),
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Disease information */}
                  <div className="min-w-0 p-4 sm:p-5">

                    {/* Title and pathogen */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="size-3 shrink-0 rounded-full"
                            style={{ backgroundColor: d.colorVar }}
                          />

                          <h3 className={`text-xl font-bold ${colors.heading}`}>
                            {diseaseName}
                          </h3>
                        </div>

                        <p
                          className={`mt-0.5 pl-5 text-xs italic ${
                            isDark ? "text-[#a4b9a9]" : "text-[#78847a]"
                          }`}
                        >
                          {pathogen}
                        </p>
                      </div>

                      <span
                        className={`rounded-full border px-3 py-1 text-[10px] font-semibold ${
                          isDark
                            ? "border-[#365b43] bg-[#193b27] text-[#a9d6b0]"
                            : "border-[#dce8dc] bg-[#f2f7ef] text-[#397c58]"
                        }`}
                      >
                        {t("guide.fieldReference")}
                      </span>
                    </div>

                    {/* Description */}
                    <p
                      className={`mt-3 border-l-2 pl-3 text-sm leading-5 ${
                        isDark
                          ? "border-[#75a87c] text-[#c4d5c7]"
                          : "border-[#8eae85] text-[#45594a]"
                      }`}
                    >
                      {shortDescription}
                    </p>

                    {/* Symptoms and favourable conditions */}
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">

                      {/* Symptoms */}
                      <div className={`rounded-xl border p-3 ${colors.subCard}`}>
                        <div className="mb-2 flex items-center gap-2">
                          <Activity size={16} className={colors.accent} />

                          <h4 className={`text-sm font-bold ${colors.subHeading}`}>
                            {t("guide.symptoms")}
                          </h4>
                        </div>

                        <ul className="space-y-1.5">
                          {d.symptoms.map((s, i) => (
                            <li
                              key={`${id}-symptom-${i}`}
                              className={`flex items-start gap-2 text-xs leading-5 sm:text-sm ${colors.body}`}
                            >
                              <span
                                className={`mt-1.5 size-1.5 shrink-0 rounded-full ${
                                  isDark ? "bg-[#91c99b]" : "bg-[#71946c]"
                                }`}
                              />

                              <span>
                                {t(`${diseaseKey}.symptoms.${i}`, {
                                  defaultValue: s,
                                })}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Favourable conditions */}
                      <div className={`rounded-xl border p-3 ${colors.subCard}`}>
                        <div className="mb-2 flex items-center gap-2">
                          <Leaf size={16} className={colors.accent} />

                          <h4 className={`text-sm font-bold ${colors.subHeading}`}>
                            {t("guide.favourableConditions")}
                          </h4>
                        </div>

                        <p className={`text-xs leading-5 sm:text-sm ${colors.body}`}>
                          {conditions}
                        </p>
                      </div>
                    </div>

                    {/* Management */}
                    <div className="mt-3">
                      <div className="mb-2 flex items-center gap-2">
                        <CheckCircle2 size={17} className={colors.accent} />

                        <h4 className={`text-sm font-bold ${colors.subHeading}`}>
                          {t("guide.managementPractices")}
                        </h4>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        {d.guidance.map((g, i) => (
                          <div
                            key={`${id}-guidance-${i}`}
                            className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${
                              isDark
                                ? "border-[#36533d] bg-[#193b27]"
                                : "border-[#e5ece4] bg-white"
                            }`}
                          >
                            <CheckCircle2
                              className={`mt-0.5 size-4 shrink-0 ${
                                isDark ? "text-[#91c99b]" : "text-[#438b48]"
                              }`}
                            />

                            <p className={`text-xs leading-5 sm:text-sm ${colors.body}`}>
                              {t(`${diseaseKey}.guidance.${i}`, {
                                defaultValue: g,
                              })}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Sources */}
                    <div
                      className={`mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-3 ${colors.border}`}
                    >
                      <span
                        className={`text-[10px] font-bold tracking-wide ${
                          isDark ? "text-[#8fa594]" : "text-[#849087]"
                        }`}
                      >
                        {t("guide.sources")}:
                      </span>

                      {d.sources.map((s) => (
                        <a
                          key={s.url + s.label}
                          href={s.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-1 text-xs font-semibold transition hover:underline ${
                            isDark
                              ? "text-[#a6d8ad] hover:text-[#d0ead3]"
                              : "text-[#17643b] hover:text-[#064a2c]"
                          }`}
                        >
                          {s.label}
                          <ExternalLink size={11} />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Bottom guidance */}
        <section className={`rounded-xl border p-4 shadow-sm ${colors.section}`}>
          <div className="flex items-start gap-3">
            <div
              className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                isDark
                  ? "bg-[#244c32] text-[#a6d8ad]"
                  : "bg-[#eaf3e8] text-[#17643b]"
              }`}
            >
              <ShieldAlert size={19} />
            </div>

            <div>
              <h3 className={`text-sm font-bold ${colors.heading}`}>
                {t("guide.needHelp")}
              </h3>

              <p className={`mt-1 text-xs leading-5 sm:text-sm ${colors.muted}`}>
                {t("guide.helpDescription")}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
