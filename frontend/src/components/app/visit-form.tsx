
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ImageUploader,
  type PickedImage,
} from "./image-uploader";

import { post, uploadImages } from "@/lib/api";

export function VisitForm({
  caseId,
}: {
  caseId: string;
}) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [images, setImages] = useState<PickedImage[]>([]);
  const [date, setDate] = useState(
    () => new Date().toLocaleDateString("en-CA")
  );
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (busy) return;

    if (!images.length) {
      toast.error(t("visitForm.addImageError"));
      return;
    }

    if (!date) {
      toast.error("Please select a visit date.");
      return;
    }

    setBusy(true);

    let visitId: string;

    // STEP 1: Create and save the visit.
    try {
      const visit = await post<{ id: string }>(
        `/cases/${caseId}/visits`,
        {
          observed_at: new Date(
            `${date}T12:00:00`
          ).toISOString(),
          notes: notes.trim() || null,
        }
      );

      if (!visit?.id) {
        throw new Error(
          "The server did not return a visit ID."
        );
      }

      visitId = visit.id;
    } catch (err) {
      console.error("Visit creation failed:", err);

      toast.error(
        `Could not save visit: ${(err as Error).message}`
      );

      setBusy(false);
      return;
    }

    // STEP 2: Upload images without running ML analysis.
    let imagesUploaded = false;

    try {
      await uploadImages(
        visitId,
        images.map((image) => image.file)
      );

      imagesUploaded = true;

      toast.success("Visit and images saved successfully.");
    } catch (err) {
      console.error("Image upload failed:", err);

      toast.error(
        `Visit was saved, but image upload failed: ${
          (err as Error).message
        }`
      );
    }

    // STEP 3: Refresh case history and visit information.
    await qc.invalidateQueries();

    // STEP 4: Navigate to the newly created visit.
    setBusy(false);

    if (!imagesUploaded) {
      toast.info(
        "You can open this saved visit and retry uploading its images."
      );
    }

    void navigate({
      to: "/cases/$caseId/visits/$visitId",
      params: {
        caseId,
        visitId,
      },
    });
  }

  return (
    <form
      onSubmit={submit}
      className="w-full space-y-4"
    >
      {/* Wheat leaf image uploader */}
      <div className="w-full">
        <ImageUploader
          value={images}
          onChange={setImages}
        />
      </div>

      {/* Visit date and notes */}
      <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <label
            htmlFor="visit-date"
            className="text-sm font-medium text-[#36543b] dark:text-[#d3e6d5]"
          >
            {t("visitForm.visitDate")}
          </label>

          <Input
            id="visit-date"
            type="date"
            value={date}
            required
            max={new Date().toLocaleDateString("en-CA")}
            onChange={(e) => setDate(e.target.value)}
            className="h-11 w-full"
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor="visit-notes"
            className="text-sm font-medium text-[#36543b] dark:text-[#d3e6d5]"
          >
            {t("visitForm.notes")}
          </label>

          <Textarea
            id="visit-notes"
            placeholder={t("visitForm.notesPlaceholder")}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-11 w-full"
          />
        </div>
      </div>

      {/* Save visit button */}
      <Button
        type="submit"
        disabled={busy || images.length === 0}
        className="h-12 w-full rounded-xl bg-[#176b3a] font-semibold text-white hover:bg-[#10552d] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-[#287c46] dark:hover:bg-[#329354]"
      >
        {busy ? "Saving visit..." : "Save Visit"}
      </Button>
    </form>
  );
}
