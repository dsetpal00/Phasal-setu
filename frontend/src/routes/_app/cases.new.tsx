import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader, Panel } from "@/components/app/page-header";
import { post, type Case } from "@/lib/api";

export const Route = createFileRoute("/_app/cases/new")({ component: NewCase });

const FIELDS = [["title", "Case title *", 120], ["location_label", "Village / District", 160], ["variety", "Wheat variety", 80], ["description", "Description", 2000]] as const;

function NewCase() {
  const navigate = useNavigate();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const c = await post<Case>("/cases", Object.fromEntries(new FormData(e.currentTarget)));
      void navigate({ to: "/cases/$caseId/visit", params: { caseId: c.id } });
    } catch (err) { toast.error((err as Error).message); }
  }
  return (
    <div className="max-w-2xl">
      <PageHeader title="Create new case" />
      <Panel>
        <form onSubmit={submit} className="space-y-4">
          {FIELDS.map(([name, text, max]) => <Input key={name} name={name} placeholder={text} aria-label={text} maxLength={max} required={name === "title"} />)}
          <Button type="submit">Create case</Button>
        </form>
      </Panel>
    </div>
  );
}
