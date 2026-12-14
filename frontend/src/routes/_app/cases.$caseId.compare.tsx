import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { DiseaseBadge, StatusBadge } from "@/components/app/badges";
import { MissingCase } from "@/components/app/missing-case";
import { formatDate, useCase } from "@/lib/case-utils";
import { DISEASES } from "@/lib/diseases";
import { compareVisits, sortVisits } from "@/lib/trend";
import type { Visit } from "@/lib/types";

export const Route = createFileRoute("/_app/cases/$caseId/compare")({
  head: () => ({
    meta: [
      { title: "Compare visits — PhasalSetu" },
      { name: "description", content: "Side-by-side comparison of the previous and latest wheat leaf visits." },
      { property: "og:title", content: "Compare visits — PhasalSetu" },
      { property: "og:description", content: "Side-by-side comparison of the previous and latest wheat leaf visits." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Compare,
});

function Compare() {
  const { caseId } = Route.useParams();
  const c = useCase(caseId);
  if (!c) return <MissingCase />;
  const sorted = sortVisits(c.visits);
  const curr = sorted.at(-1);
  const prev = sorted.at(-2);
  const back = <Link to="/cases/$caseId" params={{ caseId }} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {c.name}</Link>;
  if (!curr || !prev) {
    return (
      <div>{back}<Panel className="py-12 text-center"><p className="text-muted-foreground">At least two visits are needed to compare.</p>
        <Button asChild className="mt-4"><Link to="/cases/$caseId/visit" params={{ caseId }}>Add a visit</Link></Button></Panel></div>
    );
  }
  const status = compareVisits(prev, curr);
  const delta = curr.prediction.confidence - prev.prediction.confidence;

  return (
    <div>
      {back}
      <PageHeader title="Compare observations" description={`${c.id} · Previous vs latest visit`} />
      <Panel className="mb-6 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr_auto]">
        <div><p className="text-xs text-muted-foreground">Previous</p><DiseaseBadge disease={prev.prediction.disease} /></div>
        <ArrowRight className="hidden text-muted-foreground sm:block" />
        <div><p className="text-xs text-muted-foreground">Latest</p><DiseaseBadge disease={curr.prediction.disease} /></div>
        <div className="sm:text-right"><p className="text-xs text-muted-foreground">Status</p><StatusBadge status={status} /></div>
        <p className="text-sm sm:col-span-4">
          {prev.prediction.disease === curr.prediction.disease
            ? `Same category on both visits. Confidence ${delta >= 0 ? "rose" : "fell"} by ${Math.abs(delta)} points.`
            : `Prediction changed from ${DISEASES[prev.prediction.disease].name} to ${DISEASES[curr.prediction.disease].name}.`}
        </p>
      </Panel>
      <div className="grid gap-6 md:grid-cols-2">
        <Side title="Previous visit" v={prev} />
        <Side title="Latest visit" v={curr} highlight />
      </div>
    </div>
  );
}

function Side({ title, v, highlight }: { title: string; v: Visit; highlight?: boolean }) {
  return (
    <Panel className={highlight ? "border-primary/50" : ""}>
      <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{title}</h2><span className="text-sm text-muted-foreground">{formatDate(v.date)}</span></div>
      <div className="grid grid-cols-2 gap-2">{v.images.map((src, i) => <img key={i} src={src} alt={`${title} leaf ${i + 1}`} className="aspect-square w-full rounded-xl object-cover" />)}</div>
      <div className="mt-4 flex items-center justify-between"><DiseaseBadge disease={v.prediction.disease} /><span className="font-bold">{v.prediction.confidence}%</span></div>
    </Panel>
  );
}
