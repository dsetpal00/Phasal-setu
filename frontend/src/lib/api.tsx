

import { useEffect, useState } from "react";
import { actions } from "./store";

const BASE = import.meta.env["VITE_API_URL"] ?? "";
const KEY = "phasalsetu:token";

// ---------------- AUTHENTICATION ----------------

export const setToken = (token: string) =>
  localStorage.setItem(KEY, token);

async function send(
  path: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem(KEY);

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  if (typeof init.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${BASE}/api/v1${path}`, {
    ...init,
    headers,
  });

  if (response.status === 401 && !path.startsWith("/auth/")) {
    localStorage.removeItem(KEY);
    actions.signOut();
  }

  return response;
}

// ---------------- API HELPERS ----------------

export async function api<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const response = await send(path, init);
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.error?.details?.[0]?.msg ??
      data?.error?.message ??
      data?.rejected?.[0]?.reason;

    throw new Error(message ?? `Request failed (${response.status})`);
  }

  return data as T;
}

export const post = <T,>(
  path: string,
  body?: unknown
): Promise<T> =>
  api<T>(path, {
    method: "POST",
    ...(body !== undefined
      ? { body: JSON.stringify(body) }
      : {}),
  });

// ---------------- IMAGE TYPES ----------------

export interface Image {
  id: string;
  inspection_id?: string;
}

export interface Inspection {
  id: string;
  visit_id: string;
  inspection_date: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  image_count: number;
  images: Image[];
}

export interface InspectionCreate {
  inspection_date: string;
  notes?: string | null;
}

// ---------------- INSPECTION API ----------------

export function getInspections(
  visitId: string
): Promise<Inspection[]> {
  return api<Inspection[]>(`/visits/${visitId}/inspections`);
}

export function createInspection(
  visitId: string,
  data: InspectionCreate
): Promise<Inspection> {
  return post<Inspection>(
    `/visits/${visitId}/inspections`,
    data
  );
}

export function uploadInspectionImages(
  inspectionId: string,
  files: File[]
) {
  if (files.length === 0) {
    throw new Error("Please select at least one image.");
  }

  if (files.length > 4) {
    throw new Error("Maximum 4 images can be uploaded at a time.");
  }

  for (const file of files) {
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      throw new Error("Only JPEG and PNG images are supported.");
    }
  }

  const form = new FormData();

  files.forEach((file) => {
    form.append("files", file);
  });

  return api(`/inspections/${inspectionId}/images`, {
    method: "POST",
    body: form,
  });
}

export function getInspectionImages(
  inspectionId: string
): Promise<Image[]> {
  return api<Image[]>(`/inspections/${inspectionId}/images`);
}

// ---------------- LEGACY VISIT IMAGE API ----------------

export function uploadImages(
  visitId: string,
  files: File[]
) {
  const form = new FormData();

  files.forEach((file) => {
    form.append("files", file);
  });

  return api(`/visits/${visitId}/images`, {
    method: "POST",
    body: form,
  });
}

export function uploadAndAnalyze(
  visitId: string,
  files: File[]
) {
  return uploadImages(visitId, files).then(() =>
    post(`/visits/${visitId}/analyze`)
  );
}

// ---------------- PROTECTED IMAGE COMPONENT ----------------

export function AuthImage({
  id,
  className,
}: {
  id: string;
  className?: string;
}) {
  const [src, setSrc] = useState<string>();

  useEffect(() => {
    let url = "";
    let cancelled = false;

    void send(`/images/${id}/file`)
      .then(async (response) => {
        if (!response.ok || cancelled) return;

        const blob = await response.blob();

        if (cancelled) return;

        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch((error) => {
        console.error("Unable to load image:", error);
      });

    return () => {
      cancelled = true;

      if (url) {
        URL.revokeObjectURL(url);
      }
    };
  }, [id]);

  return (
    <img
      src={src}
      alt="Wheat leaf"
      className={className}
    />
  );
}

// ---------------- EXISTING HELPERS ----------------

export const label = (
  value: string | null | undefined
) => (value ? value.replaceAll("_", " ") : "Not assessed");

export const pct = (
  value: number | null | undefined
) =>
  value == null
    ? "—"
    : `${Math.round(value * 100)}%`;

export const day = (date: string) =>
  new Date(date).toLocaleDateString("en-IN");

// ---------------- CASE TYPE ----------------

export interface Case {
  id: string;
  case_code: string;
  title: string;
  description: string | null;
  location_label: string | null;
  variety: string | null;
  status: "active" | "archived";
  created_at: string;
}

// ---------------- VISIT TYPE ----------------

export interface Visit {
  id: string;
  visit_number: number;
  observed_at: string;
  notes: string | null;
  status: "open" | "analyzed";
  image_count: number;

  assessment: {
    assessed_class: string | null;
    aggregated_class_probability: number | null;
    evidence_notes: string;
  } | null;

  comparison: {
    prediction_consistency: string;
    previous_class: string | null;
    current_class: string | null;
  } | null;

  images: Image[] | null;
  inspections?: Inspection[];
}
