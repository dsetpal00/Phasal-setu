import type { TrendStatus, Visit } from "./types";

/** Confidence rise (in points) for the same disease that counts as progression. */
export const PROGRESSION_THRESHOLD = 10;

export function sortVisits(visits: Visit[]): Visit[] {
  return [...visits].sort((a, b) => a.date.localeCompare(b.date));
}

/** Status of a visit compared with the one before it. */
export function compareVisits(prev: Visit | undefined, curr: Visit): TrendStatus {
  if (!prev) return "Baseline";
  const p = prev.prediction;
  const c = curr.prediction;
  if (p.disease === c.disease) {
    if (c.disease !== "healthy" && c.confidence - p.confidence >= PROGRESSION_THRESHOLD) {
      return "Progressing";
    }
    return "Stable";
  }
  if (p.disease === "healthy") return "Progressing";
  return "Changed";
}

export function visitStatuses(visits: Visit[]): { visit: Visit; status: TrendStatus }[] {
  const sorted = sortVisits(visits);
  return sorted.map((visit, i) => ({ visit, status: compareVisits(sorted[i - 1], visit) }));
}
