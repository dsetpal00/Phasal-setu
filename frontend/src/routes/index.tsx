import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Camera,
  FolderPlus,
  GitCompare,
  History,
  LineChart,
  ScanSearch,
  ShieldCheck,
  BookOpen,
  Leaf,
  Moon,
  Sun,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Logo } from "@/components/app/logo";
import { LanguageSwitcher } from "@/components/app/language-switcher";
import { useTheme } from "@/components/app/theme-provider";
import { DISEASES, DISEASE_ORDER } from "@/lib/diseases";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "PhasalSetu — AI wheat disease monitoring for farmers" },
      {
        name: "description",
        content:
          "Photograph wheat leaves on every field visit. PhasalSetu detects rust and Septoria and tracks how disease changes over time.",
      },
      {
        property: "og:title",
        content: "PhasalSetu — AI wheat disease monitoring",
      },
      {
        property: "og:description",
        content: "Multi-image, multi-visit wheat leaf disease monitoring for farmers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { t } = useTranslation();
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  const features = [
    {
      Icon: Camera,
      title: t("landing.features.multiImage.title"),
      text: t("landing.features.multiImage.text"),
    },
    {
      Icon: History,
      title: t("landing.features.tracking.title"),
      text: t("landing.features.tracking.text"),
    },
    {
      Icon: GitCompare,
      title: t("landing.features.comparison.title"),
      text: t("landing.features.comparison.text"),
    },
    {
      Icon: BookOpen,
      title: t("landing.features.guidance.title"),
      text: t("landing.features.guidance.text"),
    },
  ];

  const steps = [
    {
      Icon: FolderPlus,
      title: t("landing.steps.create.title"),
      text: t("landing.steps.create.text"),
    },
    {
      Icon: Camera,
      title: t("landing.steps.upload.title"),
      text: t("landing.steps.upload.text"),
    },
    {
      Icon: ScanSearch,
      title: t("landing.steps.assess.title"),
      text: t("landing.steps.assess.text"),
    },
    {
      Icon: LineChart,
      title: t("landing.steps.compare.title"),
      text: t("landing.steps.compare.text"),
    },
  ];

  return (
    <main
      className={`relative min-h-screen overflow-hidden transition-colors duration-300 ${
        isDark ? "bg-[#09160e]" : "bg-[#f3f8ed]"
      }`}
    >
      {/* WHEAT FIELD BACKGROUND */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/images/wheat-background.png')",
        }}
      />

      {/* THEME OVERLAY */}
      <div
        className={`pointer-events-none fixed inset-0 z-0 transition-colors duration-300 ${
          isDark
            ? "bg-gradient-to-b from-[#07130b]/90 via-[#0b1b10]/85 to-[#09160e]/95"
            : "bg-gradient-to-b from-[#f8f8ed]/85 via-[#f2f7e9]/65 to-[#edf6e8]/80"
        }`}
      />

      <div className="relative z-10">
        {/* HEADER */}
        <header
          className={`sticky top-0 z-50 border-b backdrop-blur-xl transition-colors duration-300 ${
            isDark ? "border-[#294333]/80 bg-[#0b1b10]/90" : "border-white/50 bg-[#f8faf3]/85"
          }`}
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-4">
            <Logo />

            <nav
              className={`hidden items-center gap-8 text-sm font-medium md:flex ${
                isDark ? "text-[#c4d8c8]" : "text-[#36543b]"
              }`}
            >
              <a href="#" className="text-[#27844e] dark:text-[#8bd5a0]">
                {t("landing.nav.home")}
              </a>
              <a
                href="#features"
                className="transition hover:text-[#27844e] dark:hover:text-[#8bd5a0]"
              >
                {t("landing.nav.features")}
              </a>
              <a
                href="#how-it-works"
                className="transition hover:text-[#27844e] dark:hover:text-[#8bd5a0]"
              >
                {t("landing.nav.howItWorks")}
              </a>
              <a
                href="#diseases"
                className="transition hover:text-[#27844e] dark:hover:text-[#8bd5a0]"
              >
                {t("landing.nav.diseases")}
              </a>
            </nav>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <LanguageSwitcher />

              {/* LIGHT / DARK MODE TOGGLE */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={t(isDark ? "common.switchToLightMode" : "common.switchToDarkMode")}
                title={t(isDark ? "common.switchToLightMode" : "common.switchToDarkMode")}
                className={`inline-flex size-9 items-center justify-center rounded-xl border shadow-sm transition-all duration-200 hover:scale-105 sm:size-10 ${
                  isDark
                    ? "border-[#42644b] bg-[#183322] text-[#f4d77b] hover:bg-[#25452f]"
                    : "border-[#cbdccb] bg-white text-[#176b3a] hover:bg-[#edf6eb]"
                }`}
              >
                {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
              </button>

              <Button asChild variant="outline" size="sm">
                <Link to="/login">{t("landing.nav.login")}</Link>
              </Button>

              <Button asChild size="sm">
                <Link to="/signup">
                  {t("landing.nav.getStarted")}
                  <ArrowRight className="ml-1 size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </header>

        {/* HERO SECTION */}
        <section className="relative overflow-hidden">
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 lg:grid-cols-2 lg:py-20">
            <div>
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold ${
                  isDark
                    ? "border-[#426b4d] bg-[#173321]/90 text-[#a9e2b4]"
                    : "border-[#c9e2c9] bg-[#e0f0dc]/90 text-[#075b35]"
                }`}
              >
                <ShieldCheck className="size-4" />
                {t("landing.hero.badge")}
              </span>

              <h1
                className={`mt-7 font-display text-5xl font-semibold leading-[1.08] tracking-tight sm:text-6xl lg:text-[68px] ${
                  isDark ? "text-[#e5f1e5]" : "text-[#102c1e]"
                }`}
              >
                {t("landing.hero.titleFirst")}{" "}
                <span className="text-[#27844e] dark:text-[#83d49b]">
                  {t("landing.hero.titleSecond")}
                </span>
                <br />
                {t("landing.hero.titleLast")}
              </h1>

              <p
                className={`mt-6 max-w-xl text-lg leading-8 ${
                  isDark ? "text-[#c0d1c3]" : "text-[#52655a]"
                }`}
              >
                {t("landing.hero.description")}
              </p>

              <div className="mt-8 flex flex-wrap gap-4">
                <Button
                  asChild
                  size="lg"
                  className="h-14 rounded-xl bg-[#176b3a] px-8 text-white hover:bg-[#10552d] dark:bg-[#287c46] dark:hover:bg-[#329354]"
                >
                  <Link to="/signup">
                    {t("landing.nav.getStarted")}
                    <ArrowRight className="ml-2 size-5" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className={`h-14 rounded-xl px-8 ${
                    isDark
                      ? "border-[#52765b] bg-[#14271c]/90 text-[#d7ebda] hover:bg-[#203b29]"
                      : "border-[#8eae98] bg-white/80 text-[#075b35] hover:bg-white"
                  }`}
                >
                  <a href="#features">{t("landing.hero.learnMore")}</a>
                </Button>
              </div>

              <div
                className={`mt-8 flex flex-wrap items-center gap-5 text-sm ${
                  isDark ? "text-[#c0d1c3]" : "text-[#52655a]"
                }`}
              >
                <span className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-[#27844e] dark:text-[#83d49b]" />
                  {t("landing.hero.benefitDetection")}
                </span>
                <span className="flex items-center gap-2">
                  <History className="size-4 text-[#27844e] dark:text-[#83d49b]" />
                  {t("landing.hero.benefitTracking")}
                </span>
              </div>
            </div>

            {/* HERO IMAGE */}
            <div className="relative">
              <div
                className={`group relative overflow-hidden rounded-[32px] border-[5px] shadow-[0_25px_70px_rgba(20,65,35,0.20)] ${
                  isDark ? "border-[#294b35]" : "border-white"
                }`}
              >
                <img
                  src="/images/yellow-rust.png"
                  alt={t("landing.hero.imageAlt")}
                  fetchPriority="high"
                  className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-105"
                />

                <div className="absolute inset-0 bg-gradient-to-t from-[#082e19]/65 via-transparent to-transparent" />

                <div className="absolute right-6 top-6 grid size-16 place-items-center rounded-2xl border border-white/50 bg-white/20 text-white shadow-lg backdrop-blur-md">
                  <ScanSearch className="size-9" />
                </div>

                <div className="absolute bottom-6 left-6 right-6 flex items-center gap-4 rounded-2xl border border-white/30 bg-white/95 p-4 shadow-xl backdrop-blur-md dark:border-[#426b4d] dark:bg-[#14271c]/95 sm:left-auto sm:right-6 sm:w-[310px]">
                  <div className="grid size-12 shrink-0 place-items-center rounded-full bg-[#e1f2df] text-[#087447] dark:bg-[#23462e] dark:text-[#a6e5b6]">
                    <Leaf className="size-6" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#78857b] dark:text-[#a4c5a8]">
                      {t("landing.hero.assessment")}
                    </p>
                    <p className="mt-1 font-bold text-[#173c29] dark:text-[#e0f0e3]">
                      {t("landing.hero.yellowRust")}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-sm">
                      <span className="text-[#718075] dark:text-[#b0c5b3]">
                        {t("landing.hero.confidence")}
                      </span>
                      <span className="font-bold text-[#087447] dark:text-[#8bd5a0]">91%</span>
                    </div>

                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e4eee4] dark:bg-[#304a36]">
                      <div className="h-full w-[91%] rounded-full bg-[#07834d] dark:bg-[#55b878]" />
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -bottom-8 -right-5 -z-0 size-40 rounded-full bg-[#b9dbad]/30 blur-3xl dark:bg-[#327849]/20" />
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section
          id="features"
          className={`border-y py-16 backdrop-blur-[3px] transition-colors duration-300 ${
            isDark ? "border-[#294333]/70 bg-[#0c1d12]/75" : "border-white/50 bg-[#f4f8ed]/55"
          }`}
        >
          <div className="mx-auto max-w-7xl px-5">
            <h2
              className={`font-display text-3xl font-semibold ${isDark ? "text-[#e2f0e3]" : "text-[#102c1e]"}`}
            >
              {t("landing.features.heading")}
            </h2>

            <p className={`mt-3 max-w-2xl ${isDark ? "text-[#b7cabb]" : "text-[#617166]"}`}>
              {t("landing.features.description")}
            </p>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {features.map(({ Icon, title, text }) => (
                <div
                  key={title}
                  className={`rounded-3xl border p-6 shadow-[0_8px_25px_rgba(25,65,35,0.08)] transition duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    isDark
                      ? "border-[#31523b] bg-[#14271c]/95 hover:border-[#4b7958]"
                      : "border-white/80 bg-white/90 hover:border-[#c7ddc6]"
                  }`}
                >
                  <span
                    className={`grid size-14 place-items-center rounded-2xl ${
                      isDark ? "bg-[#23462e] text-[#8bd5a0]" : "bg-[#e5f3e3] text-[#087447]"
                    }`}
                  >
                    <Icon className="size-7" />
                  </span>

                  <h3
                    className={`mt-5 font-semibold ${isDark ? "text-[#e0f0e3]" : "text-[#173c29]"}`}
                  >
                    {title}
                  </h3>

                  <p
                    className={`mt-2 text-sm leading-6 ${isDark ? "text-[#b7cabb]" : "text-[#68766c]"}`}
                  >
                    {text}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section
          id="how-it-works"
          className={`relative overflow-hidden py-16 backdrop-blur-[3px] ${
            isDark ? "bg-[#102016]/80" : "bg-[#f5f9ef]/55"
          }`}
        >
          <div className="mx-auto max-w-7xl px-5">
            <h2
              className={`font-display text-3xl font-semibold ${isDark ? "text-[#e2f0e3]" : "text-[#102c1e]"}`}
            >
              {t("landing.steps.heading")}
            </h2>

            <p className={`mt-3 max-w-2xl ${isDark ? "text-[#b7cabb]" : "text-[#617166]"}`}>
              {t("landing.steps.description")}
            </p>

            <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map(({ Icon, title, text }, i) => (
                <li
                  key={title}
                  className={`rounded-3xl border p-6 shadow-[0_8px_25px_rgba(25,65,35,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-lg ${
                    isDark ? "border-[#31523b] bg-[#14271c]/95" : "border-white/80 bg-white/90"
                  }`}
                >
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-bold ${
                      isDark ? "bg-[#23462e] text-[#a8e0b2]" : "bg-[#e3f2df] text-[#075b35]"
                    }`}
                  >
                    {t("landing.steps.step")} {i + 1}
                  </span>

                  <Icon className="mt-5 size-7 text-[#27844e] dark:text-[#83d49b]" />

                  <h3
                    className={`mt-4 font-semibold ${isDark ? "text-[#e0f0e3]" : "text-[#173c29]"}`}
                  >
                    {title}
                  </h3>

                  <p
                    className={`mt-2 text-sm leading-6 ${isDark ? "text-[#b7cabb]" : "text-[#68766c]"}`}
                  >
                    {text}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* DISEASES */}
        <section
          id="diseases"
          className={`border-y py-16 transition-colors duration-300 ${
            isDark ? "border-[#294333] bg-[#0b1b10]/90" : "border-[#d7e7d5] bg-[#eaf3e8]/90"
          }`}
        >
          <div className="mx-auto max-w-7xl px-5">
            <h2
              className={`font-display text-3xl font-semibold ${isDark ? "text-[#e2f0e3]" : "text-[#123d29]"}`}
            >
              {t("landing.diseases.heading")}
            </h2>

            <p className={`mt-3 max-w-2xl ${isDark ? "text-[#b7cabb]" : "text-[#617166]"}`}>
              {t("landing.diseases.description")}
            </p>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {DISEASE_ORDER.map((id) => {
                const d = DISEASES[id];

                return (
                  <div
                    key={id}
                    className={`group overflow-hidden rounded-3xl border shadow-[0_8px_25px_rgba(25,65,35,0.07)] transition duration-300 hover:-translate-y-1 hover:shadow-lg ${
                      isDark
                        ? "border-[#31523b] bg-[#14271c] hover:border-[#4b7958]"
                        : "border-[#d7e7d5] bg-white/90"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <img
                        src={d.image}
                        alt={`${d.name} wheat leaf`}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="p-5">
                      <h3
                        className={`font-semibold ${isDark ? "text-[#e0f0e3]" : "text-[#173c29]"}`}
                      >
                        {d.name}
                      </h3>

                      <p
                        className={`mt-2 text-sm leading-6 ${isDark ? "text-[#b7cabb]" : "text-[#617166]"}`}
                      >
                        {d.short}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FINAL CALL TO ACTION */}
        <section
          className={`py-16 text-center backdrop-blur-[3px] ${
            isDark ? "bg-[#102016]/85" : "bg-[#f1f7ef]/65"
          }`}
        >
          <div className="mx-auto max-w-7xl px-5">
            <h2
              className={`font-display text-3xl font-semibold ${isDark ? "text-[#e2f0e3]" : "text-[#102c1e]"}`}
            >
              {t("landing.cta.heading")}
            </h2>

            <p className={`mx-auto mt-3 max-w-xl ${isDark ? "text-[#b7cabb]" : "text-[#617166]"}`}>
              {t("landing.cta.description")}
            </p>

            <Button
              asChild
              size="lg"
              className="mt-7 h-12 rounded-xl bg-[#176b3a] px-8 text-white hover:bg-[#10552d] dark:bg-[#287c46] dark:hover:bg-[#329354]"
            >
              <Link to="/signup">
                {t("landing.nav.getStarted")}
                <ArrowRight className="ml-2 size-5" />
              </Link>
            </Button>
          </div>
        </section>

        {/* FOOTER */}
        <footer
          className={`border-t py-8 text-center text-sm backdrop-blur-md ${
            isDark
              ? "border-[#294333] bg-[#09160e]/95 text-[#a9c0ad]"
              : "border-white/50 bg-[#f8faf6]/90 text-[#718075]"
          }`}
        >
          {t("landing.footer")}
        </footer>
      </div>
    </main>
  );
}
