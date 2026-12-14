import { DISEASES } from "./diseases";
import type { MonitoringCase } from "./types";

const img = (d: keyof typeof DISEASES) => DISEASES[d].image;

export const SEED_CASES: MonitoringCase[] = [
  {
    id: "PS-1024",
    name: "North Plot – HD 2967",
    fieldName: "North Plot",
    location: "Karnal, Haryana",
    variety: "HD 2967",
    areaAcres: 2.5,
    sowingDate: "2026-11-05",
    createdAt: "2026-11-20T09:00:00Z",
    visits: [
      { id: "v1", date: "2026-11-20", images: [img("healthy")], prediction: { disease: "healthy", confidence: 94, source: "demo" } },
      { id: "v2", date: "2026-11-27", images: [img("yellow_rust"), img("healthy")], prediction: { disease: "yellow_rust", confidence: 78, source: "demo" } },
      { id: "v3", date: "2026-12-03", images: [img("yellow_rust")], prediction: { disease: "yellow_rust", confidence: 91, source: "demo" } },
    ],
  },
  {
    id: "PS-1025",
    name: "Canal Side Field",
    fieldName: "Canal Side",
    location: "Ludhiana, Punjab",
    variety: "PBW 725",
    areaAcres: 4,
    sowingDate: "2026-11-01",
    createdAt: "2026-11-18T09:00:00Z",
    visits: [
      { id: "v1", date: "2026-11-18", images: [img("septoria")], prediction: { disease: "septoria", confidence: 82, source: "demo" } },
      { id: "v2", date: "2026-11-29", images: [img("brown_rust"), img("septoria")], prediction: { disease: "brown_rust", confidence: 86, source: "demo" } },
    ],
  },
  {
    id: "PS-1026",
    name: "Home Field East",
    fieldName: "East Block",
    location: "Sehore, Madhya Pradesh",
    variety: "GW 322",
    areaAcres: 1.8,
    sowingDate: "2026-11-10",
    createdAt: "2026-11-25T09:00:00Z",
    visits: [
      { id: "v1", date: "2026-11-25", images: [img("healthy")], prediction: { disease: "healthy", confidence: 96, source: "demo" } },
      { id: "v2", date: "2026-12-02", images: [img("healthy")], prediction: { disease: "healthy", confidence: 93, source: "demo" } },
    ],
  },
];
