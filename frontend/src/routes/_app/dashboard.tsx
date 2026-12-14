import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, CalendarCheck, FolderOpen, PlusCircle, TriangleAlert } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { DiseaseBadge, StatusBadge } from "@/components/app/badges";
import { useStore } from "@/lib/store";
import { DISEASES, DISEASE_ORDER } from "@/lib/diseases";
import { caseTrend, formatDate, latestVisit } from "@/lib/case-utils";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — PhasalSetu" },
      { name: "description", content: "Overview of your wheat monitoring cases, visits and disease distribution." },
      { property: "og:title", content: "Dashboard — PhasalSetu" },
      { property: "og:description", content: "Overview of your wheat monitoring cases, visits and disease distribution." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const farmer = useStore((s) => s.farmer);
  const cases = useStore((s) => s.cases);
  const visits = cases.flatMap((c) => c.visits.map((v) => ({ c, v })));
  const diseased = cases.filter((c) => { const l = latestVisit(c); return l && l.prediction.disease !== "healthy"; }).length;
  const dist = DISEASE_ORDER.map((id) => ({ id, name: DISEASES[id].name, value: visits.filter(({ v }) => v.prediction.disease === id).length, fill: DISEASES[id].colorVar }));
  const recentActivity = [...visits].sort((a, b) => b.v.date.localeCompare(a.v.date)).slice(0, 5);
  const recentCases = [...cases].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);

  const stats = [
    { label: "Monitoring cases", value: cases.length, Icon: FolderOpen },
    { label: "Total visits", value: visits.length, Icon: CalendarCheck },
    { label: "Fields needing attention", value: diseased, Icon: TriangleAlert },
  ];

  return (
    <div>
      <PageHeader
        title={`Namaste, ${farmer?.name.split(" ")[0] ?? "Farmer"}`}
        description="Here's how your wheat fields are doing."
        actions={<Button asChild><Link to="/cases/new"><PlusCircle /> New case</Link></Button>}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(({ label, value, Icon }) => (
          <Panel key={label} className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary"><Icon className="size-5" /></span>
            <div><p className="text-3xl font-bold">{value}</p><p className="text-sm text-muted-foreground">{label}</p></div>
          </Panel>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Panel className="lg:col-span-3">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-semibold">Recent cases</h2>
            <Link to="/cases" className="text-sm font-semibold text-primary hover:underline">View all</Link>
          </div>
          {recentCases.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No cases yet. Create your first one.</p>
          ) : (
            <ul className="divide-y">
              {recentCases.map((c) => {
                const l = latestVisit(c); const t = caseTrend(c);
                return (
                  <li key={c.id}>
                    <Link to="/cases/$caseId" params={{ caseId: c.id }} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 hover:opacity-80">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{c.name}</p>
                        <p className="text-xs text-muted-foreground">{c.id} · {c.visits.length} visits · {c.location}</p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {l ? <DiseaseBadge disease={l.prediction.disease} /> : <span className="text-xs text-muted-foreground">No visits</span>}
                        {t && <StatusBadge status={t} />}
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
        <Panel className="lg:col-span-2">
          <h2 className="font-semibold">Disease distribution</h2>
          <p className="text-xs text-muted-foreground">Across all visits</p>
          <div className="h-52">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={dist} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                  {dist.map((d) => <Cell key={d.id} fill={d.fill} />)}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {dist.map((d) => (
              <li key={d.id} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: d.fill }} />{d.name}<span className="ml-auto font-semibold">{d.value}</span></li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel className="mt-6">
        <h2 className="mb-4 flex items-center gap-2 font-semibold"><Activity className="size-4 text-primary" /> Recent activity</h2>
        <ul className="space-y-3">
          {recentActivity.map(({ c, v }) => (
            <li key={c.id + v.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 text-sm">
              <Link to="/cases/$caseId/visits/$visitId" params={{ caseId: c.id, visitId: v.id }} className="min-w-0 truncate hover:underline">
                Visit recorded for <span className="font-semibold">{c.name}</span> — {DISEASES[v.prediction.disease].name} ({v.prediction.confidence}%)
              </Link>
              <span className="text-xs text-muted-foreground">{formatDate(v.date)}</span>
            </li>
          ))}
          {recentActivity.length === 0 && <li className="text-sm text-muted-foreground">No activity yet.</li>}
        </ul>
      </Panel>
    </div>
  );
}
