import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { PageHeader, Panel } from "@/components/app/page-header";
import { VisitForm } from "@/components/app/visit-form";
import { api, type Case } from "@/lib/api";

export const Route = createFileRoute("/_app/cases/$caseId/visit")({
  head: () => ({ meta: [{ title: "Upload leaf images — PhasalSetu" }] }),
  component: NewVisit,
});

function NewVisit() {
  const { caseId } = Route.useParams();
  const { data: c, error } = useQuery({ queryKey: ["case", caseId], queryFn: () => api<Case>(`/cases/${caseId}`) });
  if (error) return <p className="text-destructive">{error.message}</p>;
  if (!c) return <p>Loading…</p>;
  return (
    <div className="max-w-3xl">
      <Link to="/cases/$caseId" params={{ caseId }} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {c.title}</Link>
      <PageHeader title="New visit: upload leaf images" description="Photograph leaves in daylight, filling the frame with the leaf. JPG or PNG, up to 8 MB each." />
      <Panel><VisitForm caseId={caseId} /></Panel>
    </div>
  );
}
