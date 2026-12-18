
export type DiseaseId =
  | "healthy"
  | "yellow_rust"
  | "brown_rust"
  | "septoria";

export type TrendStatus =
  | "Baseline"
  | "Stable"
  | "Changed"
  | "Progressing";

export interface Prediction {
  disease: DiseaseId;
  confidence: number; // 0-100
  /** "demo" until the real ML model is connected */
  source: "demo" | "model";
}

export interface Visit {
  id: string;
  date: string; // YYYY-MM-DD
  images: string[]; // URLs or data URLs
  prediction: Prediction;
  notes?: string;
}

export interface MonitoringCase {
  id: string;
  name: string;
  fieldName: string;
  location: string;
  variety: string;
  areaAcres: number;
  sowingDate: string;
  createdAt: string; // ISO
  visits: Visit[];
}

export interface Farmer {
  name: string;
  mobileNumber?: string;
  district?: string;
  email?: string;
  village?: string;
}
