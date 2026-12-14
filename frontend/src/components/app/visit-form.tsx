import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ImageUploader, type PickedImage } from "./image-uploader";
import { post, uploadAndAnalyze } from "@/lib/api";

export function VisitForm({ caseId }: { caseId: string }) {
  const [images, setImages] = useState<PickedImage[]>([]);
  const [date, setDate] = useState(() => new Date().toLocaleDateString("en-CA"));
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const qc = useQueryClient();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!images.length) { toast.error("Add at least one leaf image"); return; }
    setBusy(true);
    let visitId = "";
    try {
      const visit = await post<{ id: string }>(`/cases/${caseId}/visits`, {
        observed_at: new Date(`${date}T12:00:00`).toISOString(), notes: notes || null,
      });
      visitId = visit.id;
      await uploadAndAnalyze(visitId, images.map((i) => i.file));
    } catch (err) {
      toast.error((err as Error).message);
    }
    await qc.invalidateQueries();
    setBusy(false);
    // the visit exists even if analysis failed, so it can be retried there
    if (visitId) void navigate({ to: "/cases/$caseId/visits/$visitId", params: { caseId, visitId } });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <ImageUploader value={images} onChange={setImages} />
      <Input type="date" aria-label="Visit date" value={date} required onChange={(e) => setDate(e.target.value)} />
      <Textarea aria-label="Notes" placeholder="Notes (optional)" maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      <Button type="submit" disabled={busy}>{busy ? "Analysing…" : "Run assessment"}</Button>
    </form>
  );
}
