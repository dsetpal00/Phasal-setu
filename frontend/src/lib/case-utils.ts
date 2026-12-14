import { sortVisits, visitStatuses } from "./trend";
import type { MonitoringCase, TrendStatus, Visit } from "./types";
import { useStore } from "./store";

export function latestVisit(c: MonitoringCase): Visit | undefined {
  return sortVisits(c.visits).at(-1);
}

export function caseTrend(c: MonitoringCase): TrendStatus | undefined {
  return visitStatuses(c.visits).at(-1)?.status;
}

export function useCase(id: string) {
  return useStore((s) => s.cases.find((c) => c.id === id));
}

export function formatDate(d: string) {
  return new Date(d.length === 10 ? `${d}T00:00:00` : d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}
