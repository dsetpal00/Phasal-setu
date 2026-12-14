import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { ImageUploader, type PickedImage } from "@/components/app/image-uploader";
import { api, post, uploadAndAnalyze, AuthImage, day, label, pct, type Visit } from "@/lib/api";

export const Route = createFileRoute("/_app/cases/$caseId/visits/$visitId")({ component: Result });

interface Advice { items: { title: string; summary: string; management_guidance: string; limitations: string }[] }

function Result() {
  const { caseId, visitId } = Route.useParams();
  const qc = useQueryClient();
  const [files, setFiles] = useState<PickedImage[]>([]);
  const [busy, setBusy] = useState(false);
  const { data: v, error } = useQuery({ queryKey: ["visit", visitId], queryFn: () => api<Visit>(`/visits/${visitId}`) });
  const cls = v?.assessment?.assessed_class;
  const advice = useQuery({ queryKey: ["advice", cls], enabled: !!cls, queryFn: () => api<Advice>(`/advisories?disease_class=${cls}`) });
  if (!v) return <p>{error?.message ?? "Loading…"}</p>;
  const a = advice.data?.items[0];

  async function analyze() {
    setBusy(true);
    try {
      if (files.length) await uploadAndAnalyze(visitId, files.map((f) => f.file));
      else await post(`/visits/${visitId}/analyze`);
      setFiles([]);
    } catch (err) { toast.error((err as Error).message); }
    await qc.invalidateQueries();
    setBusy(false);
  }

  return (
    <div className="space-y-4">
      <Link to="/cases/$caseId" params={{ caseId }} className="text-sm text-primary">← Back to case</Link>
      <PageHeader title={`Visit ${v.visit_number}`} description={day(v.observed_at)} />
      {v.assessment && (
        <Panel>
          <h2 className="font-display text-2xl font-semibold capitalize">{label(cls)}</h2>
          <p>Model probability: {pct(v.assessment.aggregated_class_probability)} (not disease severity)</p>
          <p className="text-sm text-muted-foreground">{v.assessment.evidence_notes}</p>
          {v.comparison && <p className="mt-2 capitalize">Since last visit: {label(v.comparison.prediction_consistency)} ({label(v.comparison.previous_class)} → {label(v.comparison.current_class)})</p>}
        </Panel>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{v.images?.map((i) => <AuthImage key={i.id} id={i.id} className="aspect-square rounded-xl object-cover" />)}</div>
      {v.status === "open" && (
        <Panel className="space-y-3">
          <ImageUploader value={files} onChange={setFiles} />
          <Button onClick={analyze} disabled={busy || (!files.length && !v.image_count)}>{busy ? "Analysing…" : "Analyse visit"}</Button>
        </Panel>
      )}
      {a && <Panel className="space-y-2 text-sm"><h3 className="font-semibold">{a.title}</h3><p>{a.summary}</p><p>{a.management_guidance}</p><p className="text-muted-foreground">{a.limitations}</p></Panel>}
    </div>
  );
}
