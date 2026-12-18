import type { DiseaseId } from "./types";

export interface DiseaseInfo {
  id: DiseaseId;
  name: string;
  short: string;
  pathogen: string;
  colorVar: string;
  image: string;
  symptoms: string[];
  conditions: string;
  guidance: string[];
  sources: { label: string; url: string }[];
}

export const DISEASES: Record<DiseaseId, DiseaseInfo> = {
  healthy: {
    id: "healthy",
    name: "Healthy",
    short: "No visible signs of disease on the leaf.",
    pathogen: "—",
    colorVar: "var(--healthy)",
    image: "/images/healthy-wheat.png",
    symptoms: ["Uniform green colour", "No pustules, stripes or lesions", "Normal leaf texture"],
    conditions: "Keep monitoring regularly, especially during cool and humid weeks.",
    guidance: [
      "Continue regular field scouting every 7–10 days.",
      "Maintain balanced fertilisation and avoid excess nitrogen.",
      "Keep field borders free of volunteer wheat and grassy weeds.",
    ],
    sources: [
      {
        label: "ICAR – Indian Institute of Wheat & Barley Research",
        url: "https://iiwbr.icar.gov.in/",
      },
    ],
  },

  yellow_rust: {
    id: "yellow_rust",
    name: "Yellow Rust",
    short: "Yellow-orange pustules arranged in stripes along the leaf veins.",
    pathogen: "Puccinia striiformis f. sp. tritici",
    colorVar: "var(--yellow-rust)",
    image: "/images/yellow-rust.png",
    symptoms: [
      "Bright yellow powdery pustules in stripes",
      "Yellow powder rubs off on fingers",
      "Leaves may dry out early in severe cases",
    ],
    conditions: "Favoured by cool temperatures (10–15 °C), dew and high humidity.",
    guidance: [
      "Scout fields closely during cool, humid weather, starting with field edges.",
      "Grow rust-resistant varieties recommended for your region.",
      "Contact your local Krishi Vigyan Kendra or agriculture officer for approved control options.",
      "Avoid excessive nitrogen, which encourages susceptible growth.",
    ],
    sources: [
      {
        label: "ICAR-IIWBR Wheat disease advisories",
        url: "https://iiwbr.icar.gov.in/",
      },
      {
        label: "CIMMYT – Wheat rusts",
        url: "https://www.cimmyt.org/",
      },
    ],
  },

  brown_rust: {
    id: "brown_rust",
    name: "Brown Rust",
    short: "Round, scattered orange-brown pustules on the leaf surface.",
    pathogen: "Puccinia triticina",
    colorVar: "var(--brown-rust)",
    image: "/images/brown-rust.png",
    symptoms: [
      "Small round reddish-brown pustules",
      "Pustules scattered randomly, not in stripes",
      "Mostly on the upper leaf surface",
    ],
    conditions: "Favoured by moderate temperatures (15–25 °C) and leaf wetness.",
    guidance: [
      "Use resistant varieties and timely sowing as recommended locally.",
      "Remove volunteer wheat plants that carry the disease between seasons.",
      "Monitor the flag leaf closely; it matters most for yield.",
      "Consult local agriculture experts before applying any treatment.",
    ],
    sources: [
      {
        label: "ICAR-IIWBR Wheat disease advisories",
        url: "https://iiwbr.icar.gov.in/",
      },
      {
        label: "FAO – Wheat rust information",
        url: "https://www.fao.org/",
      },
    ],
  },

  septoria: {
    id: "septoria",
    name: "Septoria",
    short: "Tan to brown blotches with tiny black dots (pycnidia).",
    pathogen: "Zymoseptoria tritici",
    colorVar: "var(--septoria)",
    image: "/images/septoria.png",
    symptoms: [
      "Irregular tan or brown lesions",
      "Small black specks inside lesions",
      "Usually begins on lower leaves and moves up",
    ],
    conditions: "Spreads by rain splash during prolonged wet, mild weather.",
    guidance: [
      "Rotate crops and manage infected crop residue.",
      "Avoid very early sowing in areas with frequent Septoria.",
      "Watch upper leaves after rainy spells.",
      "Seek advice from local extension services on approved management.",
    ],
    sources: [
      {
        label: "AHDB – Septoria tritici",
        url: "https://ahdb.org.uk/",
      },
      {
        label: "CIMMYT – Wheat diseases",
        url: "https://www.cimmyt.org/",
      },
    ],
  },
};

export const DISEASE_ORDER: DiseaseId[] = ["healthy", "yellow_rust", "brown_rust", "septoria"];

export function diseaseTranslationKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}
