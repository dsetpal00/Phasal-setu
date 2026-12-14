import { describe, expect, it } from "vitest";
import { compareVisits } from "@/lib/trend";
import type { DiseaseId, Visit } from "@/lib/types";

const v = (disease: DiseaseId, confidence: number): Visit => ({
  id: "x", date: "2026-01-01", images: [], prediction: { disease, confidence, source: "demo" },
});

describe("visit trend status", () => {
  it("first visit is a baseline", () => expect(compareVisits(undefined, v("healthy", 90))).toBe("Baseline"));
  it("same disease, similar confidence is stable", () => expect(compareVisits(v("septoria", 80), v("septoria", 84))).toBe("Stable"));
  it("same disease, confidence up 10+ is progressing", () => expect(compareVisits(v("yellow_rust", 78), v("yellow_rust", 91))).toBe("Progressing"));
  it("healthy to diseased is progressing", () => expect(compareVisits(v("healthy", 94), v("brown_rust", 80))).toBe("Progressing"));
  it("one disease to another is changed", () => expect(compareVisits(v("septoria", 82), v("brown_rust", 86))).toBe("Changed"));
});
