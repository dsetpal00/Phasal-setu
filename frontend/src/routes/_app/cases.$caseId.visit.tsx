import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { PageHeader, Panel } from "@/components/app/page-header";
import { VisitForm } from "@/components/app/visit-form";
import { MissingCase } from "@/components/app/missing-case";
import { useCase } from "@/lib/case-utils";

export const Route = createFileRoute("/_app/cases/$caseId/visit")({
  head: () => ({
    meta: [
      { title: "Upload leaf images — PhasalSetu" },
      { name: "description", content: "Upload 1–4 wheat leaf images for a new field visit." },
      { property: "og:title", content: "Upload leaf images — PhasalSetu" },
      { property: "og:description", content: "Upload 1–4 wheat leaf images for a new field visit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewVisit,
});

function NewVisit() {
  const { caseId } = Route.useParams();
  const c = useCase(caseId);
  if (!c) return <MissingCase />;
  return (
    <div className="max-w-3xl">
      <Link to="/cases/$caseId" params={{ caseId }} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> {c.name}</Link>
      <PageHeader title={`Visit ${c.visits.length + 1}: upload leaf images`} description="Photograph 1–4 leaves from different parts of the field in daylight, filling the frame with the leaf." />
      <Panel><VisitForm caseId={caseId} /></Panel>
    </div>
  );
}
