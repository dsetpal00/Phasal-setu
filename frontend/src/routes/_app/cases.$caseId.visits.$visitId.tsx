import { useState } from "react";
import { useTranslation } from "react-i18next";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Images,
  Leaf,
  Plus,
  TrendingUp,
  Upload,
  X,
} from "lucide-react";

import {
  AuthImage,
  api,
  post,
  createInspection,
  getInspections,
  uploadInspectionImages,
  day,
  label,
  pct,
  type Visit,
  type Inspection,
} from "@/lib/api";
import { diseaseTranslationKey } from "@/lib/diseases";

export const Route = createFileRoute("/_app/cases/$caseId/visits/$visitId")({
  component: Result,
});

interface Advice {
  items: {
    title: string;
    summary: string;
    management_guidance: string;
    limitations: string;
  }[];
}

function Result() {
  const { t } = useTranslation();
  const { caseId, visitId } = Route.useParams();
  const queryClient = useQueryClient();

  const [inspectionDate, setInspectionDate] = useState("");
  const [inspectionNotes, setInspectionNotes] = useState("");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createError, setCreateError] = useState("");

  const {
    data: visit,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["visit", visitId],
    queryFn: () => api<Visit>(`/visits/${visitId}`),
  });

  const {
    data: visitHistory = [],
    isLoading: visitHistoryLoading,
    error: visitHistoryError,
  } = useQuery({
    queryKey: ["visits", caseId],
    queryFn: () => api<Visit[]>(`/cases/${caseId}/visits`),
  });

  const {
    data: inspections = [],
    isLoading: inspectionsLoading,
    error: inspectionsError,
  } = useQuery({
    queryKey: ["inspections", visitId],
    queryFn: () => getInspections(visitId),
    enabled: !!visit,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createInspection(visitId, {
        inspection_date: inspectionDate,
        notes: inspectionNotes.trim() || null,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["inspections", visitId],
      });

      setInspectionDate("");
      setInspectionNotes("");
      setShowCreateForm(false);
      setCreateError("");
    },
    onError: (err: Error) => {
      setCreateError(err.message);
    },
  });

  // Manual ML analysis: uploads do not trigger this automatically.
  const analyzeMutation = useMutation({
    mutationFn: () => post(`/visits/${visitId}/analyze`),

    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["visit", visitId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["visits", caseId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["inspections", visitId],
        }),
      ]);
    },
  });

  const sortedVisits = [...visitHistory].sort((a, b) => a.visit_number - b.visit_number);

  const currentIndex = sortedVisits.findIndex((item) => item.id === visitId);

  const previousVisit = currentIndex > 0 ? sortedVisits[currentIndex - 1] : null;

  const nextVisit =
    currentIndex >= 0 && currentIndex < sortedVisits.length - 1
      ? sortedVisits[currentIndex + 1]
      : null;

  const diseaseClass = visit?.assessment?.assessed_class;

  const {
    data: adviceData,
    isLoading: adviceLoading,
    error: adviceError,
  } = useQuery({
    queryKey: ["advice", diseaseClass],
    enabled: !!diseaseClass,
    queryFn: () => api<Advice>(`/advisories?disease_class=${encodeURIComponent(diseaseClass!)}`),
  });

  const totalImages = inspections.reduce(
    (total, inspection) => total + (inspection.image_count ?? inspection.images?.length ?? 0),
    0,
  );

  if (isLoading) {
    return (
      <div className="min-h-screen bg-transparent p-6">
        <div className="mx-auto max-w-7xl rounded-2xl border border-[#dce7d5] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-4 border-[#dce7d5] border-t-[#075b35]" />
          <p className="text-sm text-gray-600">{t("visitDetail.loading")}</p>
        </div>
      </div>
    );
  }

  if (error || !visit) {
    return (
      <div className="min-h-screen bg-transparent p-6">
        <div className="mx-auto max-w-7xl rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">{t("visitDetail.unableToLoad")}</h2>
          <p className="mt-2 text-sm text-gray-600">
            {(error as Error)?.message ?? t("visitDetail.notFound")}
          </p>
          <Link
            to="/cases/$caseId"
            params={{ caseId }}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#075b35] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#064a2c]"
          >
            <ArrowLeft size={16} />
            {t("visitDetail.backToCase")}
          </Link>
        </div>
      </div>
    );
  }

  const assessment = visit.assessment;
  const advisory = adviceData?.items?.[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-transparent">
      <main className="relative mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <Link
          to="/cases/$caseId"
          params={{ caseId }}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#397c43] transition hover:text-[#075b35]"
        >
          <ArrowLeft size={17} />
          {t("visitDetail.backToCase2")}
        </Link>

        {/* Header */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#dce7d5] bg-white/90 p-5 shadow-sm sm:flex-row sm:items-center sm:p-6">
          <div>
            <div className="mb-2 flex items-center gap-2 text-sm font-medium text-[#43814a]">
              <Leaf size={17} />
              PhasalSetu / {t("visitDetail.visitDetails")}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#183d28] sm:text-3xl">
              {t("visitDetail.visit")} {visit.visit_number}
            </h1>

            <p className="mt-2 max-w-2xl text-sm text-gray-600">{t("visitDetail.monitorWheat")}</p>
          </div>

          <span
            className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold ${
              visit.status === "analyzed"
                ? "bg-green-100 text-green-800"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            {visit.status === "analyzed" ? <CheckCircle2 size={15} /> : <Clock3 size={15} />}
            {visit.status === "analyzed"
              ? t("visitDetail.assessmentCompleted")
              : t("visitDetail.analysisPending")}
          </span>
        </section>

        {/* Visit information */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoCard
            icon={<CalendarDays size={20} />}
            title={t("visitDetail.visitDate")}
            value={day(visit.observed_at)}
          />

          <InfoCard
            icon={<Images size={20} />}
            title={t("visitDetail.totalPhotographs")}
            value={`${totalImages} ${t("visitDetail.images")}`}
          />

          <InfoCard
            icon={<TrendingUp size={20} />}
            title={t("visitDetail.visitNumber")}
            value={`${t("visitDetail.visit")} ${visit.visit_number}`}
          />
        </section>

        {visit.notes && (
          <section className="rounded-2xl border border-[#dce7d5] bg-white p-5 shadow-sm">
            <h2 className="font-semibold text-[#183d28]">{t("visitDetail.fieldVisitNotes")}</h2>
            <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-gray-600">
              {visit.notes}
            </p>
          </section>
        )}

        {/* Inspection section */}
        <section className="rounded-2xl border border-[#dce7d5] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <Images className="text-[#397c43]" size={22} />
                <h2 className="text-lg font-bold text-[#183d28]">
                  {t("visitDetail.visitInspections")}
                </h2>
              </div>
              <p className="mt-1 text-sm text-gray-500">{t("visitDetail.recordMonitor")}</p>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowCreateForm((current) => !current);
                setCreateError("");
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#075b35] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#064a2c]"
            >
              {showCreateForm ? <X size={17} /> : <Plus size={17} />}
              {showCreateForm ? t("visitDetail.cancel") : t("visitDetail.addInspection")}
            </button>
          </div>

          {showCreateForm && (
            <div className="mb-6 rounded-xl border border-[#dce7d5] bg-[#f8faf6] p-5">
              <h3 className="font-semibold text-[#244b32]">
                {t("visitDetail.createNewInspection")}
              </h3>

              <form
                className="mt-4 grid gap-4 sm:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault();

                  if (!inspectionDate) {
                    setCreateError(t("visitDetail.selectDate"));
                    return;
                  }

                  createMutation.mutate();
                }}
              >
                <div>
                  <label
                    htmlFor="inspection-date"
                    className="mb-2 block text-sm font-medium text-[#244b32]"
                  >
                    {t("visitDetail.inspectionDate")}
                  </label>

                  <input
                    id="inspection-date"
                    type="date"
                    required
                    value={inspectionDate}
                    onChange={(event) => setInspectionDate(event.target.value)}
                    className="w-full rounded-lg border border-[#cbdcc5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#43814a] focus:ring-2 focus:ring-[#43814a]/15"
                  />
                </div>

                <div>
                  <label
                    htmlFor="inspection-notes"
                    className="mb-2 block text-sm font-medium text-[#244b32]"
                  >
                    {t("visitDetail.notesOptional")}
                  </label>

                  <input
                    id="inspection-notes"
                    type="text"
                    maxLength={2000}
                    value={inspectionNotes}
                    onChange={(event) => setInspectionNotes(event.target.value)}
                    placeholder={t("visitDetail.enterObservations")}
                    className="w-full rounded-lg border border-[#cbdcc5] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#43814a] focus:ring-2 focus:ring-[#43814a]/15"
                  />
                </div>

                {createError && <p className="text-sm text-red-600 sm:col-span-2">{createError}</p>}

                <div className="flex justify-end sm:col-span-2">
                  <button
                    type="submit"
                    disabled={createMutation.isPending}
                    className="rounded-lg bg-[#075b35] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064a2c] disabled:opacity-60"
                  >
                    {createMutation.isPending
                      ? t("visitDetail.creating")
                      : t("visitDetail.createInspection")}
                  </button>
                </div>
              </form>
            </div>
          )}

          {inspectionsLoading && (
            <p className="py-8 text-center text-sm text-gray-500">
              {t("visitDetail.loadingInspections")}
            </p>
          )}

          {inspectionsError && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {t("visitDetail.unableInspections")}: {(inspectionsError as Error).message}
            </div>
          )}

          {!inspectionsLoading &&
            !inspectionsError &&
            (inspections.length > 0 ? (
              <div className="space-y-5">
                {[...inspections]
                  .sort((a, b) => b.inspection_date.localeCompare(a.inspection_date))
                  .map((inspection) => (
                    <InspectionCard
                      key={inspection.id}
                      inspection={inspection}
                      visitNumber={visit.visit_number}
                    />
                  ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#cbdcc5] bg-[#f8faf6] px-5 py-12 text-center">
                <CalendarDays size={36} className="mx-auto text-[#83a583]" />
                <h3 className="mt-3 font-semibold text-[#244b32]">
                  {t("visitDetail.noInspectionsYet")}
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  {t("visitDetail.createFirstInspection")}
                </p>
              </div>
            ))}
        </section>

        {/* MANUAL ANALYZE BUTTON */}
        <section className="rounded-2xl border border-[#cbdcc5] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="flex items-center gap-2">
                <TrendingUp size={21} className="text-[#397c43]" />
                <h2 className="text-lg font-bold text-[#183d28]">
                  {t("visitDetail.diseaseAnalysis")}
                </h2>
              </div>

              <p className="mt-2 max-w-xl text-sm leading-6 text-gray-600">
                {t("visitDetail.runMLAnalysis")}
              </p>
            </div>

            <button
              type="button"
              disabled={analyzeMutation.isPending || totalImages === 0 || visit.status !== "open"}
              onClick={() => {
                if (window.confirm(t("visitDetail.areYouSure"))) {
                  analyzeMutation.mutate();
                }
              }}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#075b35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#064a2c] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <TrendingUp size={18} />
              {analyzeMutation.isPending
                ? t("visitDetail.analyzing")
                : visit.status === "analyzed"
                  ? t("visitDetail.alreadyAnalyzed")
                  : t("visitDetail.analyzeVisit")}
            </button>
          </div>

          {totalImages === 0 && (
            <p className="mt-3 text-xs text-amber-700">{t("visitDetail.uploadBeforeAnalysis")}</p>
          )}

          {visit.status === "analyzed" && (
            <p className="mt-3 text-xs text-green-700">{t("visitDetail.alreadyAnalyzedNote")}</p>
          )}

          {analyzeMutation.isError && (
            <p className="mt-3 text-sm text-red-600">
              {t("visitDetail.analysisFailed")} {(analyzeMutation.error as Error).message}
            </p>
          )}

          {analyzeMutation.isSuccess && (
            <p className="mt-3 text-sm text-green-700">{t("visitDetail.analysisSuccess")}</p>
          )}
        </section>

        {/* Disease assessment */}
        {assessment?.assessed_class ? (
          <section className="rounded-2xl border border-[#dce7d5] bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-2">
              <Leaf className="text-[#397c43]" size={21} />
              <h2 className="text-lg font-bold text-[#183d28]">
                {t("visitDetail.diseaseAssessment")}
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-[#f3f8ef] p-5">
                <p className="text-sm text-gray-500">{t("visitDetail.detectedDisease")}</p>
                <p className="mt-2 text-xl font-bold capitalize text-[#245b35]">
                  {t(`diseases.${diseaseTranslationKey(assessment.assessed_class)}`, {
                    defaultValue: label(assessment.assessed_class),
                  })}
                </p>
              </div>

              <div className="rounded-xl bg-[#f3f8ef] p-5">
                <p className="text-sm text-gray-500">{t("visitDetail.modelConfidence")}</p>
                <p className="mt-2 text-xl font-bold text-[#245b35]">
                  {pct(assessment.aggregated_class_probability)}
                </p>
              </div>
            </div>

            {assessment.evidence_notes && (
              <div className="mt-4 rounded-xl border border-[#e1e9dc] p-4">
                <h3 className="font-semibold text-[#244b32]">{t("visitDetail.evidenceNotes")}</h3>
                <p className="mt-2 text-sm leading-7 text-gray-600">{assessment.evidence_notes}</p>
              </div>
            )}
          </section>
        ) : (
          <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
            <h2 className="font-bold text-amber-900">{t("visitDetail.diseaseAnalysisPending")}</h2>
            <p className="mt-2 text-sm leading-6 text-amber-800">
              {t("visitDetail.classificationPending")}
            </p>
          </section>
        )}

        {/* Advisory */}
        {assessment?.assessed_class && advisory && (
          <section className="rounded-2xl border border-[#dce7d5] bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-lg font-bold text-[#183d28]">
              {t("visitDetail.diseaseManagement")}
            </h2>

            <div className="mt-4 space-y-4">
              <div>
                <h3 className="font-semibold text-[#397c43]">{advisory.title}</h3>
                <p className="mt-2 text-sm leading-7 text-gray-600">{advisory.summary}</p>
              </div>

              <div className="rounded-xl bg-[#f3f8ef] p-4">
                <h3 className="font-semibold text-[#244b32]">
                  {t("visitDetail.managementGuidance")}
                </h3>
                <p className="mt-2 text-sm leading-7 text-gray-600">
                  {advisory.management_guidance}
                </p>
              </div>

              {advisory.limitations && (
                <p className="text-xs leading-6 text-gray-500">
                  {t("visitDetail.limitations")} {advisory.limitations}
                </p>
              )}
            </div>
          </section>
        )}

        {assessment?.assessed_class && adviceLoading && (
          <p className="text-sm text-muted-foreground">{t("visitDetail.loadingAdvisory")}</p>
        )}
        {assessment?.assessed_class && adviceError && (
          <p className="text-sm text-red-600">
            {t("visitDetail.advisoryError")}: {adviceError.message}
          </p>
        )}

        {/* Visit history */}
        <section className="rounded-2xl border border-[#dce7d5] bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-center gap-2">
            <TrendingUp className="text-[#397c43]" size={21} />
            <h2 className="text-lg font-bold text-[#183d28]">{t("visitDetail.visitHistory")}</h2>
          </div>

          {visitHistoryLoading ? (
            <p className="text-sm text-gray-500">{t("visitDetail.loadingVisitHistory")}</p>
          ) : visitHistoryError ? (
            <p className="text-sm text-red-600">
              {t("visitDetail.visitHistoryError")}: {visitHistoryError.message}
            </p>
          ) : sortedVisits.length > 0 ? (
            <div className="space-y-3">
              {sortedVisits.map((item) => {
                const isCurrent = item.id === visitId;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${
                      isCurrent ? "border-[#76a879] bg-[#f2f8ef]" : "border-[#e1e9dc] bg-white"
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-[#244b32]">
                          {t("visitDetail.visit")} {item.visit_number}
                        </p>

                        {isCurrent && (
                          <span className="rounded-full bg-[#dcefd8] px-2.5 py-1 text-xs font-semibold text-[#27613a]">
                            {t("visitDetail.currentVisit")}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-sm text-gray-500">{day(item.observed_at)}</p>

                      <p className="mt-1 text-xs text-gray-500">
                        {item.image_count} {t("visitDetail.photographs")}
                      </p>
                    </div>

                    {!isCurrent && (
                      <Link
                        to="/cases/$caseId/visits/$visitId"
                        params={{
                          caseId,
                          visitId: item.id,
                        }}
                        className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#397c43] px-3 py-2 text-sm font-medium text-[#397c43] transition hover:bg-[#edf5e9]"
                      >
                        {t("visitDetail.viewVisit")}
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-gray-500">{t("visitDetail.noVisitHistory")}</p>
          )}
        </section>

        {/* Previous and Next */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row">
          {previousVisit ? (
            <Link
              to="/cases/$caseId/visits/$visitId"
              params={{
                caseId,
                visitId: previousVisit.id,
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#cbdcc5] bg-white px-4 py-3 text-sm font-medium text-[#397c43] hover:bg-[#edf5e9]"
            >
              <ArrowLeft size={16} />
              {t("visitDetail.previousVisit")}
            </Link>
          ) : (
            <span />
          )}

          {nextVisit && (
            <Link
              to="/cases/$caseId/visits/$visitId"
              params={{
                caseId,
                visitId: nextVisit.id,
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#075b35] px-4 py-3 text-sm font-medium text-white hover:bg-[#064a2c]"
            >
              {t("visitDetail.nextVisit")}
              <TrendingUp size={16} />
            </Link>
          )}
        </div>
      </main>
    </div>
  );
}

// ---------------- INSPECTION CARD ----------------

function InspectionCard({
  inspection,
  visitNumber,
}: {
  inspection: Inspection;
  visitNumber: number;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");

  const images = inspection.images ?? [];
  const imageCount = inspection.image_count ?? images.length;
  const remaining = Math.max(0, 4 - imageCount);

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) => uploadInspectionImages(inspection.id, files),

    onSuccess: async () => {
      setUploadError("");
      setUploadSuccess(t("visitDetail.uploadSuccess"));

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["inspections", inspection.visit_id],
        }),
        queryClient.invalidateQueries({
          queryKey: ["visit", inspection.visit_id],
        }),
      ]);
    },

    onError: (error: Error) => {
      setUploadSuccess("");
      setUploadError(error.message);
    },
  });

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";

    if (files.length === 0) return;

    if (files.length > remaining) {
      setUploadError(t("visitDetail.tooManyFiles", { remaining }));
      return;
    }

    const invalidFile = files.find((file) => !["image/jpeg", "image/png"].includes(file.type));

    if (invalidFile) {
      setUploadError(t("visitDetail.onlyJpegPng"));
      return;
    }

    setUploadError("");
    setUploadSuccess("");
    uploadMutation.mutate(files);
  }

  return (
    <article className="overflow-hidden rounded-xl border border-[#dce7d5] bg-white">
      <div className="flex flex-col justify-between gap-3 border-b border-[#e5ecdf] bg-[#f8faf6] p-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays size={18} className="text-[#397c43]" />
            <h3 className="font-bold text-[#244b32]">{t("visitDetail.inspection")}</h3>
          </div>

          <p className="mt-1 text-sm font-medium text-[#397c43]">
            {day(inspection.inspection_date)}
          </p>

          {inspection.notes && <p className="mt-2 text-sm text-gray-600">{inspection.notes}</p>}
        </div>

        <span className="w-fit rounded-full bg-[#edf5e9] px-3 py-1.5 text-xs font-semibold text-[#397c43]">
          {imageCount} / 4 {t("visitDetail.images")}
        </span>
      </div>

      <div className="p-4">
        {images.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((image, index) => (
              <div
                key={image.id}
                className="overflow-hidden rounded-xl border border-[#e1e9dc] bg-[#f8faf6]"
              >
                <AuthImage
                  id={image.id}
                  alt={t("visitDetail.leafImageNumber", { number: index + 1 })}
                  className="h-52 w-full object-cover"
                />

                <div className="border-t border-[#e1e9dc] px-4 py-3">
                  <p className="text-sm font-medium text-[#244b32]">
                    {t("visitDetail.leafImageNumber", { number: index + 1 })}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">Visit {visitNumber}</p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[#cbdcc5] bg-[#f8faf6] px-5 py-10 text-center">
            <Images size={32} className="mx-auto text-[#83a583]" />
            <h4 className="mt-3 font-semibold text-[#244b32]">
              {t("visitDetail.noPhotographsYet")}
            </h4>
            <p className="mt-1 text-sm text-gray-500">{t("visitDetail.uploadPhotographs")}</p>
          </div>
        )}

        {remaining > 0 && (
          <div className="mt-5">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#075b35] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#064a2c]">
              <Upload size={17} />
              {uploadMutation.isPending
                ? t("visitDetail.uploading")
                : t("visitDetail.uploadImages")}

              <input
                type="file"
                accept="image/jpeg,image/png"
                multiple
                disabled={uploadMutation.isPending}
                onChange={handleFileChange}
                className="hidden"
              />
            </label>

            <p className="mt-2 text-xs text-gray-500">
              {t("visitDetail.jpegPngOnly", { remaining })}
            </p>
          </div>
        )}

        {remaining === 0 && (
          <p className="mt-4 rounded-lg bg-[#edf5e9] p-3 text-sm font-medium text-[#397c43]">
            {t("visitDetail.maxImagesReached")}
          </p>
        )}

        {uploadMutation.isPending && (
          <p className="mt-3 text-sm text-gray-500">{t("visitDetail.uploadingWait")}</p>
        )}

        {uploadError && <p className="mt-3 text-sm text-red-600">{uploadError}</p>}

        {uploadSuccess && <p className="mt-3 text-sm text-green-700">{uploadSuccess}</p>}
      </div>
    </article>
  );
}

// ---------------- INFORMATION CARD ----------------

function InfoCard({ icon, title, value }: { icon: React.ReactNode; title: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#dce7d5] bg-white p-5 shadow-sm">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-[#edf5e9] p-3 text-[#397c43]">{icon}</div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-500">{title}</p>
          <p className="mt-1 truncate font-semibold text-[#244b32]">{value}</p>
        </div>
      </div>
    </div>
  );
}
