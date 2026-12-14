import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { api, day, type Case } from "@/lib/api";

export const Route = createFileRoute("/_app/cases/")({ component: Cases });

function Cases() {
  const q = useQuery({ queryKey: ["cases"], queryFn: () => api<{ items: Case[]; total: number }>("/cases?page_size=100") });
  return (
    <div>
      <PageHeader title="Case history" actions={<Button asChild><Link to="/cases/new">New case</Link></Button>} />
      {q.isPending && <p>Loading…</p>}
      {q.error && <p className="text-destructive">{q.error.message}</p>}
      {q.data?.total === 0 && <p>No cases yet.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {q.data?.items.map((c) => (
          <Link key={c.id} to="/cases/$caseId" params={{ caseId: c.id }}>
            <Panel><p className="text-xs text-primary">{c.case_code} · {c.status}</p><h2 className="font-semibold">{c.title}</h2><p className="text-sm text-muted-foreground">{c.location_label} · {day(c.created_at)}</p></Panel>
          </Link>
        ))}
      </div>
    </div>
  );
}
