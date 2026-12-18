import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { api, post, day, label, pct, type Case, type Visit } from "@/lib/api";
import { diseaseTranslationKey } from "@/lib/diseases";

export const Route = createFileRoute("/_app/cases/$caseId/")({
  component: CaseDetail,
});

function CaseDetail() {
  const { caseId } = Route.useParams();
  const qc = useQueryClient();
  const { t } = useTranslation();

  // Fetch case details.
  const caseQuery = useQuery({
    queryKey: ["case", caseId],
    queryFn: () => api<Case>(`/cases/${caseId}`),
  });

  // Fetch ALL visits belonging to this case.
  const visitsQuery = useQuery({
    queryKey: ["visits", caseId],
    queryFn: () => api<Visit[]>(`/cases/${caseId}/visits`),
    refetchOnMount: "always",
  });

  const c = caseQuery.data;

  const visits = [...(visitsQuery.data ?? [])].sort((a, b) => a.visit_number - b.visit_number);

  async function archive() {
    if (!confirm(t("caseDetail.archiveConfirm"))) return;

    try {
      await post(`/cases/${caseId}/archive`);

      await qc.invalidateQueries({
        queryKey: ["case", caseId],
      });

      await qc.invalidateQueries({
        queryKey: ["visits", caseId],
      });

      toast.success(t("caseDetail.archivedSuccess"));
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  if (caseQuery.isLoading || visitsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <p>{t("caseDetail.loading")}</p>
      </div>
    );
  }

  if (caseQuery.error || visitsQuery.error || !c) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-red-600">
          {(caseQuery.error as Error)?.message ??
            (visitsQuery.error as Error)?.message ??
            t("caseDetail.loadError")}
        </p>

        <Button
          variant="outline"
          onClick={() => {
            void caseQuery.refetch();
            void visitsQuery.refetch();
          }}
        >
          {t("caseDetail.retry")}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title={c.title}
        description={`${c.case_code} · ${c.status}`}
        actions={
          c.status === "active" ? (
            <>
              <Button asChild>
                <Link to="/cases/$caseId/visit" params={{ caseId }}>
                  {t("caseDetail.addVisit")}
                </Link>
              </Button>

              <Button variant="outline" onClick={archive}>
                {t("caseDetail.archive")}
              </Button>
            </>
          ) : null
        }
      />

      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">{t("caseDetail.visitHistory")}</h2>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="text-sm text-muted-foreground">
            {visits.length} {t("caseDetail.visits")}
          </span>
          {visits.length >= 2 && (
            <Button asChild size="sm" variant="outline">
              <Link to="/cases/$caseId/compare" params={{ caseId }}>
                {t("caseDetail.compareVisits")}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {visitsQuery.isFetching && (
        <p className="text-xs text-muted-foreground">{t("caseDetail.updatingHistory")}</p>
      )}

      {visits.length === 0 && <p>{t("caseDetail.noVisits")}</p>}

      {visits.map((v) => (
        <Link
          key={v.id}
          to="/cases/$caseId/visits/$visitId"
          params={{
            caseId,
            visitId: v.id,
          }}
          className="block"
        >
          <Panel>
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <p className="text-xs text-muted-foreground">
                  {t("caseDetail.visit")} {v.visit_number} · {day(v.observed_at)}
                </p>

                <p className="mt-1 font-semibold capitalize">
                  {v.status === "open"
                    ? t("caseDetail.awaitingAnalysis")
                    : v.assessment?.assessed_class
                      ? t(`diseases.${diseaseTranslationKey(v.assessment.assessed_class)}`, {
                          defaultValue: label(v.assessment.assessed_class),
                        })
                      : label(v.assessment?.assessed_class)}
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                  {v.comparison
                    ? label(v.comparison.prediction_consistency)
                    : t("caseDetail.noComparison")}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-sm font-medium">
                  {pct(v.assessment?.aggregated_class_probability)}
                </span>

                <span className="text-sm text-muted-foreground">
                  {v.image_count} {t("caseDetail.images")}
                </span>
              </div>
            </div>
          </Panel>
        </Link>
      ))}
    </div>
  );
}
