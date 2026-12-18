
import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { PageHeader, Panel } from "@/components/app/page-header";
import { DiseaseBadge, StatusBadge } from "@/components/app/badges";
import { MissingCase } from "@/components/app/missing-case";
import { formatDate, useCase } from "@/lib/case-utils";
import { DISEASES } from "@/lib/diseases";
import { compareVisits, sortVisits } from "@/lib/trend";
import type { Visit } from "@/lib/types";

export const Route = createFileRoute("/_app/cases/$caseId/compare")({
  head: () => ({
    meta: [
      { title: "Compare visits — PhasalSetu" },
      {
        name: "description",
        content:
          "Side-by-side comparison of the previous and latest wheat leaf visits.",
      },
      { property: "og:title", content: "Compare visits — PhasalSetu" },
      {
        property: "og:description",
        content:
          "Side-by-side comparison of the previous and latest wheat leaf visits.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Compare,
});

function Compare() {
  const { t } = useTranslation();
  const { caseId } = Route.useParams();
  const c = useCase(caseId);

  if (!c) return <MissingCase />;

  const sorted = sortVisits(c.visits);
  const curr = sorted.at(-1);
  const prev = sorted.at(-2);

  const back = (
    <Link
      to="/cases/$caseId"
      params={{ caseId }}
      className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="size-4" />
      {c.name}
    </Link>
  );

  if (!curr || !prev) {
    return (
      <div>
        {back}

        <Panel className="py-12 text-center">
          <p className="text-muted-foreground">
            {t("comparison.minimumVisits")}
          </p>

          <Button asChild className="mt-4">
            <Link to="/cases/$caseId/visit" params={{ caseId }}>
              {t("comparison.addVisit")}
            </Link>
          </Button>
        </Panel>
      </div>
    );
  }

  const status = compareVisits(prev, curr);
  const delta =
    curr.prediction.confidence - prev.prediction.confidence;

  const previousDisease = t(
    `diseases.${prev.prediction.disease}.name`,
    { defaultValue: DISEASES[prev.prediction.disease].name }
  );

  const latestDisease = t(
    `diseases.${curr.prediction.disease}.name`,
    { defaultValue: DISEASES[curr.prediction.disease].name }
  );

  const comparisonMessage =
    prev.prediction.disease === curr.prediction.disease
      ? t("comparison.sameCategory", {
          direction:
            delta >= 0
              ? t("comparison.rose")
              : t("comparison.fell"),
          points: Math.abs(delta),
        })
      : t("comparison.diseaseChanged", {
          previous: previousDisease,
          latest: latestDisease,
        });

  return (
    <div>
      {back}

      <PageHeader
        title={t("comparison.title")}
        description={t("comparison.description", { id: c.id })}
      />

      {/* Comparison Summary */}
      <Panel className="mb-6 grid items-center gap-4 sm:grid-cols-[1fr_auto_1fr_auto]">
        <div>
          <p className="text-xs text-muted-foreground">
            {t("comparison.previous")}
          </p>
          <DiseaseBadge disease={prev.prediction.disease} />
        </div>

        <ArrowRight className="hidden text-muted-foreground sm:block" />

        <div>
          <p className="text-xs text-muted-foreground">
            {t("comparison.latest")}
          </p>
          <DiseaseBadge disease={curr.prediction.disease} />
        </div>

        <div className="sm:text-right">
          <p className="text-xs text-muted-foreground">
            {t("comparison.status")}
          </p>
          <StatusBadge status={status} />
        </div>

        <p className="text-sm sm:col-span-4">
          {comparisonMessage}
        </p>
      </Panel>

      {/* Previous and Latest Visit */}
      <div className="grid gap-6 md:grid-cols-2">
        <Side
          title={t("comparison.previousVisit")}
          v={prev}
        />

        <Side
          title={t("comparison.latestVisit")}
          v={curr}
          highlight
        />
      </div>
    </div>
  );
}

function Side({
  title,
  v,
  highlight,
}: {
  title: string;
  v: Visit;
  highlight?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <Panel className={highlight ? "border-primary/50" : ""}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">{title}</h2>

        <span className="text-sm text-muted-foreground">
          {formatDate(v.date)}
        </span>
      </div>

      {/* Visit Images */}
      <div className="grid grid-cols-2 gap-2">
        {v.images.map((src, i) => (
          <img
            key={i}
            src={src}
            alt={t("comparison.leafImage", { number: i + 1 })}
            className="aspect-square w-full rounded-xl object-cover"
          />
        ))}
      </div>

      {/* Disease and Confidence */}
      <div className="mt-4 flex items-center justify-between">
        <DiseaseBadge disease={v.prediction.disease} />

        <span className="font-bold">
          {v.prediction.confidence}%
        </span>
      </div>
    </Panel>
  );
}
