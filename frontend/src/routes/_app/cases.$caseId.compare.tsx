import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight, Images } from "lucide-react";

import { AuthImage, api, day, label, pct, type Case, type Visit } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { diseaseTranslationKey } from "@/lib/diseases";

export const Route = createFileRoute("/_app/cases/$caseId/compare")({
  component: Compare,
});

function Compare() {
  const { t } = useTranslation();
  const { caseId } = Route.useParams();
  const caseQuery = useQuery({
    queryKey: ["case", caseId],
    queryFn: () => api<Case>(`/cases/${caseId}`),
  });
  const visitsQuery = useQuery({
    queryKey: ["visits", caseId],
    queryFn: () => api<Visit[]>(`/cases/${caseId}/visits`),
  });

  const back = (
    <Link
      to="/cases/$caseId"
      params={{ caseId }}
      className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      {caseQuery.data?.title ?? t("common.back")}
    </Link>
  );

  if (caseQuery.isPending || visitsQuery.isPending) {
    return (
      <div>
        {back}
        <Panel className="py-12 text-center text-muted-foreground">{t("comparison.loading")}</Panel>
      </div>
    );
  }

  if (caseQuery.error || visitsQuery.error || !caseQuery.data) {
    return (
      <div>
        {back}
        <Panel className="space-y-4 py-8 text-center">
          <p className="text-destructive">
            {(caseQuery.error ?? (visitsQuery.error as Error))?.message ??
              t("comparison.loadError")}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              void caseQuery.refetch();
              void visitsQuery.refetch();
            }}
          >
            {t("comparison.retry")}
          </Button>
        </Panel>
      </div>
    );
  }

  const ordered = [...(visitsQuery.data ?? [])].sort((a, b) => a.visit_number - b.visit_number);
  const latest = ordered.at(-1);
  const previous = ordered.at(-2);

  if (!latest || !previous) {
    return (
      <div>
        {back}
        <Panel className="py-12 text-center">
          <p className="text-muted-foreground">{t("comparison.minimumVisits")}</p>
          <Button asChild className="mt-4">
            <Link to="/cases/$caseId/visit" params={{ caseId }}>
              {t("comparison.addVisit")}
            </Link>
          </Button>
        </Panel>
      </div>
    );
  }

  const comparison = latest.comparison;
  const previousClass = comparison?.previous_class ?? previous.assessment?.assessed_class;
  const currentClass = comparison?.current_class ?? latest.assessment?.assessed_class;

  return (
    <div>
      {back}
      <PageHeader
        title={t("comparison.title")}
        description={t("comparison.description", { id: caseQuery.data.case_code })}
      />

      <Panel className="mb-6 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr]">
        <div>
          <p className="text-xs text-muted-foreground">{t("comparison.previous")}</p>
          <p className="font-semibold">
            {previousClass
              ? t(`diseases.${diseaseTranslationKey(previousClass)}`, {
                  defaultValue: label(previousClass),
                })
              : t("comparison.noAssessment")}
          </p>
        </div>
        <ArrowRight className="hidden text-muted-foreground sm:block" />
        <div>
          <p className="text-xs text-muted-foreground">{t("comparison.latest")}</p>
          <p className="font-semibold">
            {currentClass
              ? t(`diseases.${diseaseTranslationKey(currentClass)}`, {
                  defaultValue: label(currentClass),
                })
              : t("comparison.noAssessment")}
          </p>
        </div>
        {comparison && (
          <p className="text-sm sm:col-span-3">
            {t("comparison.categoryConsistency", {
              status: label(comparison.prediction_consistency),
            })}
          </p>
        )}
      </Panel>

      <div className="grid gap-6 md:grid-cols-2">
        <VisitPanel visit={previous} title={t("comparison.previousVisit")} />
        <VisitPanel visit={latest} title={t("comparison.latestVisit")} highlight />
      </div>
    </div>
  );
}

function VisitPanel({
  visit,
  title,
  highlight = false,
}: {
  visit: Visit;
  title: string;
  highlight?: boolean;
}) {
  const { t } = useTranslation();
  const images = visit.images ?? [];

  return (
    <Panel className={highlight ? "border-primary/50" : ""}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">
          {title} · {t("caseDetail.visit")} {visit.visit_number}
        </h2>
        <span className="text-sm text-muted-foreground">{day(visit.observed_at)}</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {images.map((image, index) => (
          <AuthImage
            key={image.id}
            id={image.id}
            alt={t("comparison.leafImage", { number: index + 1 })}
            className="aspect-square w-full rounded-xl object-cover"
          />
        ))}
        {images.length === 0 && (
          <div className="col-span-2 rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            <Images className="mx-auto mb-2 size-6" />
            {t("comparison.noImages")}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-medium">
          {visit.assessment?.assessed_class
            ? t(`diseases.${diseaseTranslationKey(visit.assessment.assessed_class)}`, {
                defaultValue: label(visit.assessment.assessed_class),
              })
            : t("comparison.noAssessment")}
        </span>
        <span className="font-bold">{pct(visit.assessment?.aggregated_class_probability)}</span>
      </div>
    </Panel>
  );
}
