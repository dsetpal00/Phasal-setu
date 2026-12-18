
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Activity,
  CalendarCheck,
  FolderOpen,
  PlusCircle,
  TriangleAlert,
  TrendingUp,
  Wheat,
} from "lucide-react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app/page-header";
import { useTheme } from "@/components/app/theme-provider";
import { api, day, label, type Case, type Visit } from "@/lib/api";
import { DISEASES, DISEASE_ORDER } from "@/lib/diseases";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — PhasalSetu" },
      {
        name: "description",
        content:
          "Overview of your wheat monitoring cases and disease assessments.",
      },
    ],
  }),
  component: Dashboard,
});

type CaseHistory = {
  case: Case;
  visits: Visit[];
};

type Profile = {
  full_name: string | null;
};

function Dashboard() {
  const { t } = useTranslation();
  const { theme } = useTheme();

  // Logged-in farmer profile
  const profileQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => api<Profile>("/auth/me"),
  });

  // Fetch actual cases from backend
  const casesQuery = useQuery({
    queryKey: ["cases"],
    queryFn: () =>
      api<{ items: Case[]; total: number }>("/cases?page_size=100"),
  });

  const cases = casesQuery.data?.items ?? [];

  // Fetch visit history for each case
  const historyQueries = useQueries({
    queries: cases.map((c) => ({
      queryKey: ["history", c.id],
      queryFn: () =>
        api<CaseHistory>(`/cases/${c.id}/history`),
      enabled: Boolean(c.id),
    })),
  });

  const loadingHistory = historyQueries.some((q) => q.isPending);
  const historyError = historyQueries.some((q) => q.isError);

  const histories = historyQueries
    .map((q) => q.data)
    .filter((item): item is CaseHistory => Boolean(item));

  const visits = histories.flatMap((history) =>
    history.visits.map((visit) => ({
      caseId: history.case.id,
      caseTitle: history.case.title,
      visit,
    }))
  );

  // Latest visit for each case
  const latestForCase = cases.map((c) => {
    const history = histories.find((h) => h.case.id === c.id);

    const sortedVisits = [...(history?.visits ?? [])].sort(
      (a, b) =>
        new Date(b.observed_at).getTime() -
        new Date(a.observed_at).getTime()
    );

    return {
      case: c,
      latest: sortedVisits[0] ?? null,
    };
  });

  // Completed assessments only
  const completedVisits = visits.filter(
    ({ visit }) => Boolean(visit.assessment?.assessed_class)
  );

  const attentionCount = latestForCase.filter(({ latest }) => {
    const disease = latest?.assessment?.assessed_class?.toLowerCase();
    return Boolean(disease && disease !== "healthy");
  }).length;

  const healthyCount = completedVisits.filter(
    ({ visit }) =>
      visit.assessment?.assessed_class?.toLowerCase() === "healthy"
  ).length;

  const overallHealth =
    completedVisits.length > 0
      ? Math.round((healthyCount / completedVisits.length) * 100)
      : null;

  // Disease distribution from actual backend assessments
  const diseaseDistribution = DISEASE_ORDER.map((id) => ({
    id,
    name: t(`diseases.${id}`, {
      defaultValue: DISEASES[id].name,
    }),
    value: completedVisits.filter(
      ({ visit }) =>
        visit.assessment?.assessed_class?.toLowerCase() === id
    ).length,
    fill: DISEASES[id].colorVar,
  }));

  const recentCases = [...cases]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 4);

  const recentActivity = [...visits]
    .sort(
      (a, b) =>
        new Date(b.visit.observed_at).getTime() -
        new Date(a.visit.observed_at).getTime()
    )
    .slice(0, 5);

  const farmerName =
    profileQuery.data?.full_name?.trim() || t("dashboard.farmer");

  const stats = [
    {
      label: t("dashboard.monitoringCases"),
      value: casesQuery.data?.total ?? 0,
      Icon: FolderOpen,
      tone: "green",
    },
    {
      label: t("dashboard.totalVisits"),
      value: loadingHistory ? "…" : visits.length,
      Icon: CalendarCheck,
      tone: "blue",
    },
    {
      label: t("dashboard.fieldsAttention"),
      value: loadingHistory ? "…" : attentionCount,
      Icon: TriangleAlert,
      tone: "red",
    },
    {
      label: t("dashboard.overallHealth"),
      value: loadingHistory
        ? "…"
        : overallHealth === null
          ? "—"
          : `${overallHealth}%`,
      Icon: TrendingUp,
      tone: "purple",
    },
  ];

  const tones: Record<string, string> = {
    green: "bg-[#e7f4e8] text-[#17643b]",
    blue: "bg-[#e7f0fa] text-[#23649c]",
    red: "bg-[#fae9e7] text-[#a7352b]",
    purple: "bg-[#f0eafa] text-[#7041a0]",
  };

  return (
    <div className="relative isolate min-h-screen">
      {/* Wheat field background */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-cover bg-center bg-no-repeat"
        style={{
          backgroundImage: "url('/images/wheat-background.png')",
        }}
      />

      {/* Theme-aware background overlay */}
      <div
        className={`pointer-events-none absolute inset-0 -z-10 backdrop-blur-[1px] transition-colors duration-300 ${
          theme === "dark"
            ? "bg-[#07130b]/75"
            : "bg-[#f1f7ef]/85"
        }`}
      />

      <div className="relative z-10 p-4 sm:p-6 lg:p-8">
        {casesQuery.isPending && (
          <div className="mb-5 rounded-2xl border border-[#dce8dc] bg-white/95 p-5 text-sm text-[#244b32]">
            {t("dashboard.loadingCases")}
          </div>
        )}

        {casesQuery.isError && (
          <div className="mb-5 rounded-2xl border border-red-200 bg-white/95 p-5 text-sm text-red-700">
            {t("dashboard.loadError")}: {casesQuery.error.message}
          </div>
        )}

        {casesQuery.data && (
          <>
            {/* FIRST SCREEN: DASHBOARD OVERVIEW */}
            <section className="flex min-h-[calc(100svh-3rem)] flex-col gap-5">
              {/* Welcome header */}
              <PageHeader
                title={t("dashboard.greeting", {
                  name: farmerName,
                })}
                description={t("dashboard.subtitle")}
                actions={
                  <Button asChild className="rounded-xl px-5 shadow-sm">
                    <Link to="/cases/new">
                      <PlusCircle className="mr-2 size-4" />
                      {t("navigation.newCase")}
                    </Link>
                  </Button>
                }
              />

              {/* Four summary cards */}
              <div
                className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-4"
                aria-label={t("dashboard.monitoringSummary")}
              >
                {stats.map(({ label: title, value, Icon, tone }) => (
                  <div
                    key={title}
                    className="flex min-h-[100px] items-center gap-4 rounded-2xl border border-[#dce8dc] bg-white/95 p-4 shadow-sm transition hover:shadow-md sm:p-5"
                  >
                    <span
                      className={`grid size-12 shrink-0 place-items-center rounded-2xl ${tones[tone]}`}
                    >
                      <Icon className="size-5" />
                    </span>

                    <div className="min-w-0">
                      <p className="text-3xl font-bold tracking-tight text-[#173d26]">
                        {value}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {title}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Main panels */}
              <div className="grid min-w-0 grid-cols-1 gap-5 xl:min-h-0 xl:flex-1 xl:grid-cols-[1.2fr_0.9fr]">
                {/* Recent Cases */}
                <div className="flex min-w-0 flex-col rounded-2xl border border-[#dce8dc] bg-white/95 p-5 shadow-sm sm:p-6 xl:h-full xl:min-h-0">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold text-[#173d26]">
                        {t("dashboard.recentCases")}
                      </h2>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("dashboard.recentCasesSubtitle")}
                      </p>
                    </div>

                    <Link
                      to="/cases"
                      className="shrink-0 text-sm font-semibold text-[#075b35] hover:underline"
                    >
                      {t("common.viewAll")} →
                    </Link>
                  </div>

                  {cases.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                      <FolderOpen className="mb-3 size-9 text-[#398052]" />
                      <p className="font-semibold text-[#173d26]">
                        {t("dashboard.noCases")}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {t("dashboard.createFirstCase")}
                      </p>
                      <Button asChild className="mt-4">
                        <Link to="/cases/new">
                          {t("dashboard.createNewCase")}
                        </Link>
                      </Button>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#e5ece4]">
                      {recentCases.map((c) => {
                        const latest = latestForCase.find(
                          (item) => item.case.id === c.id
                        )?.latest;

                        const disease =
                          latest?.assessment?.assessed_class;

                        return (
                          <li key={c.id}>
                            <Link
                              to="/cases/$caseId"
                              params={{ caseId: c.id }}
                              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg py-3 transition hover:bg-[#f2f7f0]"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#173d26]">
                                  {c.title}
                                </p>
                                <p className="mt-1 truncate text-xs text-muted-foreground">
                                  {c.case_code} ·{" "}
                                  {c.location_label ||
                                    t("dashboard.locationNotSpecified")}
                                </p>
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {latest
                                    ? `${t("dashboard.latestVisit")} · ${day(latest.observed_at)}`
                                    : t("dashboard.noVisits")}
                                </p>
                              </div>

                              <div className="flex shrink-0 flex-col items-end gap-2">
                                <span
                                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                                    c.status === "active"
                                      ? "bg-[#e5f4e8] text-[#17643b]"
                                      : "bg-gray-100 text-gray-600"
                                  }`}
                                >
                                  {t(`caseStatus.${c.status}`, {
                                    defaultValue: c.status,
                                  })}
                                </span>

                                {disease ? (
                                  <span className="rounded-full border border-[#dce8dc] bg-white px-3 py-1 text-xs font-medium text-[#244b32]">
                                    {t(`diseases.${disease.toLowerCase()}`, {
                                      defaultValue: label(disease),
                                    })}
                                  </span>
                                ) : (
                                  <span className="text-xs text-muted-foreground">
                                    {t("dashboard.awaitingAssessment")}
                                  </span>
                                )}
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>

                {/* Disease Distribution */}
                <div className="flex min-w-0 flex-col rounded-2xl border border-[#dce8dc] bg-white/95 p-5 shadow-sm sm:p-6 xl:h-full xl:min-h-0">
                  <div>
                    <h2 className="text-lg font-semibold text-[#173d26]">
                      {t("dashboard.diseaseDistribution")}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      {t("dashboard.distributionSubtitle")}
                    </p>
                  </div>

                  {loadingHistory ? (
                    <div className="flex flex-1 items-center justify-center py-8 text-sm text-muted-foreground">
                      {t("dashboard.loadingAssessments")}
                    </div>
                  ) : completedVisits.length === 0 ? (
                    <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
                      <Wheat className="mb-3 size-9 text-[#398052]" />
                      <p className="font-medium text-[#173d26]">
                        {t("dashboard.noAssessments")}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("dashboard.distributionEmpty")}
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="relative mx-auto mt-2 h-[210px] w-full max-w-[280px] shrink-0">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={diseaseDistribution.filter(
                                (d) => d.value > 0
                              )}
                              dataKey="value"
                              nameKey="name"
                              cx="50%"
                              cy="50%"
                              innerRadius={58}
                              outerRadius={83}
                              paddingAngle={3}
                              stroke="none"
                            >
                              {diseaseDistribution
                                .filter((d) => d.value > 0)
                                .map((d) => (
                                  <Cell key={d.id} fill={d.fill} />
                                ))}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        </ResponsiveContainer>

                        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-3xl font-bold text-[#173d26]">
                            {completedVisits.length}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {t("dashboard.assessments")}
                          </span>
                        </div>
                      </div>

                      <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {diseaseDistribution.map((d) => (
                          <li
                            key={d.id}
                            className="flex min-w-0 items-center gap-2 text-sm"
                          >
                            <span
                              className="size-3 shrink-0 rounded-full"
                              style={{ backgroundColor: d.fill }}
                            />
                            <span className="truncate text-muted-foreground">
                              {d.name}
                            </span>
                            <span className="ml-auto font-semibold text-[#173d26]">
                              {d.value}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* SECOND SCREEN: SCROLL DOWN */}
            <section className="mt-6 grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[1.3fr_0.8fr]">
              {/* Recent Activity */}
              <div className="min-w-0 rounded-2xl border border-[#dce8dc] bg-white/95 p-5 shadow-sm sm:p-6">
                <div className="mb-3 flex items-center gap-2">
                  <Activity className="size-5 text-[#167443]" />
                  <h2 className="text-lg font-semibold text-[#173d26]">
                    {t("dashboard.recentActivity")}
                  </h2>
                </div>

                {loadingHistory ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    {t("dashboard.loadingActivity")}
                  </p>
                ) : recentActivity.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">
                    {t("dashboard.noActivity")}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#e5ece4]">
                    {recentActivity.map(
                      ({ caseId, caseTitle, visit }) => (
                        <li
                          key={`${caseId}-${visit.id}`}
                          className="flex min-w-0 items-center gap-3 py-3"
                        >
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#e8f4e9] text-[#17643b]">
                            <CalendarCheck className="size-4" />
                          </span>

                          <Link
                            to="/cases/$caseId"
                            params={{ caseId }}
                            className="min-w-0 flex-1 text-sm text-[#244b32] hover:underline"
                          >
                            <span className="block truncate">
                              {t("dashboard.visitRecorded", {
                                number: visit.visit_number,
                                caseTitle,
                              })}
                            </span>
                            <span className="mt-1 block text-xs text-muted-foreground">
                              {visit.assessment?.assessed_class
                                ? t(
                                    `diseases.${visit.assessment.assessed_class.toLowerCase()}`,
                                    {
                                      defaultValue: label(
                                        visit.assessment.assessed_class
                                      ),
                                    }
                                  )
                                : t("dashboard.awaitingAnalysis")}
                            </span>
                          </Link>

                          <span className="shrink-0 text-xs text-muted-foreground">
                            {day(visit.observed_at)}
                          </span>
                        </li>
                      )
                    )}
                  </ul>
                )}
              </div>

              {/* Quick Actions */}
              <div className="rounded-2xl border border-[#dce8dc] bg-white/95 p-5 shadow-sm sm:p-6">
                <div className="mb-3 flex items-center gap-2">
                  <PlusCircle className="size-5 text-[#167443]" />
                  <h2 className="text-lg font-semibold text-[#173d26]">
                    {t("dashboard.quickActions")}
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-1">
                  <Link
                    to="/cases/new"
                    className="flex items-center gap-4 rounded-xl border border-[#dce8dc] bg-[#edf7ed] p-4 transition hover:bg-[#e2f1e2]"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-[#17643b]">
                      <PlusCircle className="size-6" />
                    </span>
                    <span>
                      <span className="block font-semibold text-[#173d26]">
                        {t("dashboard.createNewCase")}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {t("dashboard.startMonitoring")}
                      </span>
                    </span>
                  </Link>

                  <Link
                    to="/cases"
                    className="flex items-center gap-4 rounded-xl border border-[#dce8dc] bg-[#edf3fa] p-4 transition hover:bg-[#e3edf8]"
                  >
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white text-[#23649c]">
                      <FolderOpen className="size-6" />
                    </span>
                    <span>
                      <span className="block font-semibold text-[#173d26]">
                        {t("dashboard.viewCaseHistory")}
                      </span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {t("dashboard.reviewRecords")}
                      </span>
                    </span>
                  </Link>
                </div>
              </div>
            </section>

            {historyError && (
              <p className="mt-5 rounded-xl border border-amber-200 bg-white/95 p-4 text-sm text-amber-800">
                {t("dashboard.historyWarning")}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
