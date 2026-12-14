import { useSyncExternalStore } from "react";
import { SEED_CASES } from "./mock-data";
import type { Farmer, MonitoringCase, Visit } from "./types";

/**
 * Local prototype store (browser storage). Swap these functions for
 * API calls when the backend/database is connected.
 */
interface State {
  farmer: Farmer | null;
  cases: MonitoringCase[];
}

const KEY = "phasalsetu:v1";
const listeners = new Set<() => void>();
let state: State = { farmer: null, cases: SEED_CASES };
let loaded = false;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) state = JSON.parse(raw) as State;
  } catch {
    /* ignore */
  }
}

function set(next: State) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full – keep in memory */
  }
  listeners.forEach((l) => l());
}

export function getState(): State {
  load();
  return state;
}

export function useStore<T>(select: (s: State) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => select(getState()),
    () => select({ farmer: null, cases: SEED_CASES }),
  );
}

export const actions = {
  signIn(farmer: Farmer) {
    set({ ...getState(), farmer });
  },
  signOut() {
    set({ ...getState(), farmer: null });
  },
  updateFarmer(farmer: Farmer) {
    set({ ...getState(), farmer });
  },
  createCase(input: Omit<MonitoringCase, "id" | "createdAt" | "visits">): MonitoringCase {
    const s = getState();
    const max = s.cases.reduce((m, c) => Math.max(m, Number(c.id.split("-")[1]) || 0), 1023);
    const c: MonitoringCase = { ...input, id: `PS-${max + 1}`, createdAt: new Date().toISOString(), visits: [] };
    set({ ...s, cases: [c, ...s.cases] });
    return c;
  },
  addVisit(caseId: string, visit: Omit<Visit, "id">): Visit {
    const s = getState();
    const v: Visit = { ...visit, id: `v${Date.now()}` };
    set({ ...s, cases: s.cases.map((c) => (c.id === caseId ? { ...c, visits: [...c.visits, v] } : c)) });
    return v;
  },
  deleteCase(caseId: string) {
    const s = getState();
    set({ ...s, cases: s.cases.filter((c) => c.id !== caseId) });
  },
  resetDemo() {
    set({ farmer: getState().farmer, cases: SEED_CASES });
  },
};
