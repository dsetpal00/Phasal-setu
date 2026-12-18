


import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app/page-header";
import { api, day, type Case } from "@/lib/api";

export const Route = createFileRoute("/_app/cases/")({
  component: Cases,
});

function Cases() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const q = useQuery({
    queryKey: ["cases"],
    queryFn: () =>
      api<{ items: Case[]; total: number }>("/cases?page_size=100"),
  });

  const deleteMutation = useMutation({
    mutationFn: (caseId: string) =>
      api(`/cases/${caseId}`, {
        method: "DELETE",
      }),

    onSuccess: async () => {
      toast.success(t("cases.history.deleteSuccess"));
      await queryClient.invalidateQueries({ queryKey: ["cases"] });
      await queryClient.invalidateQueries();
    },

    onError: (error: Error) => {
      toast.error(error.message || t("cases.history.deleteError"));
    },
  });

  function handleDelete(caseId: string) {
    deleteMutation.mutate(caseId);
  }

  const totalCases = q.data?.total ?? 0;
  const activeCases =
    q.data?.items.filter((c) => c.status === "active").length ?? 0;
  const archivedCases =
    q.data?.items.filter((c) => c.status !== "active").length ?? 0;

  const summaryCards = [
    {
      label: t("cases.history.totalCases"),
      value: totalCases,
      description: t("cases.history.allRegistered"),
    },
    {
      label: t("cases.history.activeCases"),
      value: activeCases,
      description: t("cases.history.currentlyMonitored"),
    },
    {
      label: t("cases.history.archivedCases"),
      value: archivedCases,
      description: t("cases.history.previouslyMonitored"),
    },
  ];

  return (
    <div className="min-h-screen space-y-7 p-4 sm:p-6 lg:p-8">
      <PageHeader
        title={t("cases.history.title")}
        description={t("cases.history.subtitle")}
        actions={
          <Button
            asChild
            className="bg-[#075b35] text-white hover:bg-[#064a2c]"
          >
            <Link to="/cases/new">
              + {t("cases.history.newCase")}
            </Link>
          </Button>
        }
      />

      {/* Summary cards */}
      {q.data && (
        <div className="grid gap-5 sm:grid-cols-3">
          {summaryCards.map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-[#dce8dc] bg-white/95 p-6 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md dark:border-[#294b35] dark:bg-[#14271c]/95"
            >
              <p className="text-sm font-medium text-muted-foreground">
                {card.label}
              </p>

              <h2 className="mt-2 text-3xl font-bold text-[#075b35] dark:text-[#8bd5a0]">
                {card.value}
              </h2>

              <p className="mt-1 text-sm text-muted-foreground">
                {card.description}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Loading */}
      {q.isPending && (
        <div className="rounded-2xl border border-[#dce8dc] bg-white/90 p-6 text-sm text-[#244b32] dark:border-[#294b35] dark:bg-[#14271c]/95 dark:text-[#c5dfcc]">
          {t("cases.history.loading")}
        </div>
      )}

      {/* Error */}
      {q.error && (
        <div className="rounded-2xl border border-red-200 bg-red-50/95 p-5 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/60 dark:text-red-300">
          {q.error.message}
        </div>
      )}

      {/* Empty state */}
      {q.data?.total === 0 && (
        <div className="rounded-2xl border border-[#dce8dc] bg-white/95 p-10 text-center shadow-sm backdrop-blur-sm dark:border-[#294b35] dark:bg-[#14271c]/95">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#eaf4e9] text-[#075b35] dark:bg-[#203c2a] dark:text-[#8bd5a0]">
            <Trash2 className="size-6" />
          </div>

          <h2 className="mt-5 text-xl font-semibold text-[#173d26] dark:text-[#e0f0e3]">
            {t("cases.history.noCases")}
          </h2>

          <p className="mt-2 text-muted-foreground">
            {t("cases.history.noCasesDescription")}
          </p>

          <Button
            asChild
            className="mt-5 bg-[#075b35] text-white hover:bg-[#064a2c]"
          >
            <Link to="/cases/new">
              {t("cases.history.createNewCase")}
            </Link>
          </Button>
        </div>
      )}

      {/* Case list */}
      {q.data && q.data.items.length > 0 && (
        <section>
          <div className="mb-5">
            <h2 className="text-xl font-bold text-[#173d26] dark:text-[#e0f0e3]">
              {t("cases.history.yourFieldCases")}
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              {t("cases.history.casesFound", {
                count: q.data.total,
              })}
            </p>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {q.data.items.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl border border-[#dce8dc] bg-white/95 p-6 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-lg dark:border-[#294b35] dark:bg-[#14271c]/95"
              >
                {/* Case header */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#397c58] dark:text-[#8bd5a0]">
                      {c.case_code}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("cases.history.fieldMonitoringCase")}
                    </p>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                      c.status === "active"
                        ? "bg-[#e5f4e8] text-[#17643b] dark:bg-[#214b31] dark:text-[#a6e5b6]"
                        : "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    {c.status === "active"
                      ? t("cases.history.active")
                      : t("cases.history.archived")}
                  </span>
                </div>

                {/* Case information */}
                <h3 className="mt-6 break-words text-xl font-bold text-[#173d26] dark:text-[#e0f0e3]">
                  {c.title}
                </h3>

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                  <span>
                    <span className="font-medium text-[#397c58] dark:text-[#8bd5a0]">
                      {t("cases.history.location")}:
                    </span>{" "}
                    {c.location_label || t("cases.history.notSpecified")}
                  </span>

                  <span>
                    <span className="font-medium text-[#397c58] dark:text-[#8bd5a0]">
                      {t("cases.history.created")}:
                    </span>{" "}
                    {day(c.created_at)}
                  </span>
                </div>

                <div className="my-5 border-t border-[#e5ece4] dark:border-[#34523c]" />

                {/* Card actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Link
                    to="/cases/$caseId"
                    params={{ caseId: c.id }}
                    className="inline-flex items-center gap-2 font-semibold text-[#075b35] transition hover:text-[#043e25] dark:text-[#8bd5a0] dark:hover:text-[#b0edbf]"
                  >
                    {t("cases.history.viewDetails")}
                    <span aria-hidden="true">↗</span>
                  </Link>

                  <Button
                    type="button"
                    variant="outline"
                    disabled={deleteMutation.isPending}
                    onClick={() => handleDelete(c.id)}
                    className="border-red-200 text-red-600 hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-red-900/70 dark:text-red-400 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                  >
                    <Trash2 className="mr-2 size-4" />
                    {t("cases.history.delete")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
