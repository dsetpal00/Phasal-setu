import { DISEASE_ORDER } from "./diseases";
import type { Prediction } from "./types";

/**
 * Demo classifier. Replace with a call to the Python ML service
 * (e.g. POST /predict with the images) once it is available.
 */
export async function predictDisease(files: { name: string; size: number }[]): Promise<Prediction> {
  const seed = files.reduce((h, f) => {
    for (const ch of f.name + f.size) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return h;
  }, 7);
  await new Promise((r) => setTimeout(r, 1200));
  const disease = DISEASE_ORDER[seed % DISEASE_ORDER.length] ?? "healthy";
  const confidence = 72 + (seed % 25);
  return { disease, confidence, source: "demo" };
}

export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGES = 4;

/** Downscale an image file to a compact JPEG data URL for local storage. */
export function fileToDataUrl(file: File, max = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const context = c.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(url);
        reject(new Error("Could not process image"));
        return;
      }
      context.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Could not read image")); };
    img.src = url;
  });
}
