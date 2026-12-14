import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, ExternalLink, ShieldAlert } from "lucide-react";
import { PageHeader, Panel } from "@/components/app/page-header";
import { DISEASES, DISEASE_ORDER } from "@/lib/diseases";

export const Route = createFileRoute("/_app/guide")({
  head: () => ({
    meta: [
      { title: "Disease guide — PhasalSetu" },
      { name: "description", content: "General management information for Yellow Rust, Brown Rust and Septoria in wheat." },
      { property: "og:title", content: "Disease guide — PhasalSetu" },
      { property: "og:description", content: "General management information for Yellow Rust, Brown Rust and Septoria in wheat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Guide,
});

function Guide() {
  return (
    <div>
      <PageHeader title="Disease guide" description="Recognise common wheat leaf diseases and learn general management practices." />
      <div className="mb-6 flex gap-3 rounded-2xl border bg-secondary p-4 text-sm text-secondary-foreground">
        <ShieldAlert className="size-5 shrink-0" />
        <p>This guide provides general information only and does not prescribe pesticides or dosages. Always follow advice from your local Krishi Vigyan Kendra or agriculture department.</p>
      </div>
      <div className="space-y-6">
        {DISEASE_ORDER.map((id) => {
          const d = DISEASES[id];
          return (
            <Panel key={id} className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
              <img src={d.image} alt={`${d.name} wheat leaf`} loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover md:aspect-square" />
              <div>
                <div className="flex items-center gap-2"><span className="size-3 rounded-full" style={{ background: d.colorVar }} /><h2 className="font-display text-2xl font-semibold">{d.name}</h2></div>
                <p className="text-sm italic text-muted-foreground">{d.pathogen}</p>
                <p className="mt-2">{d.short}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div><h3 className="text-sm font-semibold">Symptoms</h3><ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">{d.symptoms.map((s) => <li key={s}>{s}</li>)}</ul></div>
                  <div><h3 className="text-sm font-semibold">Favourable conditions</h3><p className="mt-1 text-sm text-muted-foreground">{d.conditions}</p></div>
                </div>
                <h3 className="mt-4 text-sm font-semibold">Management</h3>
                <ul className="mt-1 space-y-1.5 text-sm">{d.guidance.map((g) => <li key={g} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-primary" />{g}</li>)}</ul>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                  <span className="text-muted-foreground">Sources:</span>
                  {d.sources.map((s) => <a key={s.url + s.label} href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-primary hover:underline">{s.label}<ExternalLink className="size-3" /></a>)}
                </div>
              </div>
            </Panel>
          );
        })}
      </div>
    </div>
  );
}
