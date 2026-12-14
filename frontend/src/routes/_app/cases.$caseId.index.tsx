import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { api, post, day, label, pct, type Case, type Visit } from "@/lib/api";

export const Route = createFileRoute("/_app/cases/$caseId/")({ component: CaseDetail });

function CaseDetail() {
  const { caseId } = Route.useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["history", caseId], queryFn: () => api<{ case: Case; visits: Visit[] }>(`/cases/${caseId}/history`) });
  if (!q.data) return <p>{q.error?.message ?? "Loading…"}</p>;
  const { case: c, visits } = q.data;

  async function archive() {
    if (!confirm("Archive this case? No new visits can be added.")) return;
    try { await post(`/cases/${caseId}/archive`); await qc.invalidateQueries(); }
    catch (err) { toast.error((err as Error).message); }
  }

  return (
    <div className="space-y-4">
      <PageHeader title={c.title} description={`${c.case_code} · ${c.status}`}
        actions={c.status === "active" ? <><Button asChild><Link to="/cases/$caseId/visit" params={{ caseId }}>Add visit</Link></Button><Button variant="outline" onClick={archive}>Archive</Button></> : null} />
      {visits.length === 0 && <p>No visits yet.</p>}
      {visits.map((v) => (
        <Link key={v.id} to="/cases/$caseId/visits/$visitId" params={{ caseId, visitId: v.id }} className="block">
          <Panel>
            <p className="text-xs text-muted-foreground">Visit {v.visit_number} · {day(v.observed_at)}</p>
            <p className="font-semibold capitalize">{v.status === "open" ? "Awaiting analysis" : label(v.assessment?.assessed_class)} · {pct(v.assessment?.aggregated_class_probability)}</p>
            <p className="text-sm">{v.comparison ? label(v.comparison.prediction_consistency) : "No comparison"}</p>
          </Panel>
        </Link>
      ))}
    </div>
  );
}
