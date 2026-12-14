import { useEffect, useState } from "react";
import { actions } from "./store";

const BASE = import.meta.env["VITE_API_URL"] ?? "http://127.0.0.1:8000";
const KEY = "phasalsetu:token";
export const setToken = (t: string) => localStorage.setItem(KEY, t);

async function send(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const token = localStorage.getItem(KEY);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json");
  const res = await fetch(`${BASE}/api/v1${path}`, { ...init, headers });
  if (res.status === 401 && !path.startsWith("/auth/")) { localStorage.removeItem(KEY); actions.signOut(); }
  return res;
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await send(path, init);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // errors: {error:{message,details}}; a fully rejected upload: {rejected:[...]}
    const msg = data?.error?.details?.[0]?.msg ?? data?.error?.message ?? data?.rejected?.[0]?.reason;
    throw new Error(msg ?? "Request failed");
  }
  return data as T;
}
export const post = <T,>(path: string, body?: unknown) =>
  api<T>(path, { method: "POST", ...(body ? { body: JSON.stringify(body) } : {}) });

export function uploadAndAnalyze(visitId: string, files: File[]) {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  return api(`/visits/${visitId}/images`, { method: "POST", body: form }).then(() => post(`/visits/${visitId}/analyze`));
}

/** Image files are protected, so <img src> cannot load them directly. */
export function AuthImage({ id, className }: { id: string; className?: string }) {
  const [src, setSrc] = useState<string>();
  useEffect(() => {
    let url = "";
    let gone = false;
    void send(`/images/${id}/file`).then(async (r) => {
      if (!r.ok || gone) return;
      url = URL.createObjectURL(await r.blob());
      setSrc(url);
    });
    return () => { gone = true; if (url) URL.revokeObjectURL(url); };
  }, [id]);
  return <img src={src} alt="Wheat leaf" className={className} />;
}

export const label = (c: string | null | undefined) => (c ? c.replaceAll("_", " ") : "Not assessed");
export const pct = (n: number | null | undefined) => (n == null ? "—" : `${Math.round(n * 100)}%`);
export const day = (d: string) => new Date(d).toLocaleDateString("en-IN");

export interface Case { id: string; case_code: string; title: string; description: string | null; location_label: string | null; variety: string | null; status: "active" | "archived"; created_at: string }
export interface Visit {
  id: string; visit_number: number; observed_at: string; notes: string | null; status: "open" | "analyzed"; image_count: number;
  assessment: { assessed_class: string | null; aggregated_class_probability: number | null; evidence_notes: string } | null;
  comparison: { prediction_consistency: string; previous_class: string | null; current_class: string | null } | null;
  images: { id: string }[] | null;
}
