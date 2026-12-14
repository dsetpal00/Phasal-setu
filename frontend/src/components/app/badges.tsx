import { DISEASES } from "@/lib/diseases";
import type { DiseaseId, TrendStatus } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ArrowRight, Minus, TrendingUp, Flag, FlaskConical } from "lucide-react";

export function DiseaseBadge({ disease, className }: { disease: DiseaseId; className?: string }) {
  const d = DISEASES[disease];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-semibold", className)}>
      <span className="size-2 rounded-full" style={{ background: d.colorVar }} />
      {d.name}
    </span>
  );
}

const STATUS: Record<TrendStatus, { cls: string; Icon: typeof Minus }> = {
  Baseline: { cls: "bg-muted text-muted-foreground", Icon: Flag },
  Stable: { cls: "bg-secondary text-secondary-foreground", Icon: Minus },
  Changed: { cls: "bg-accent text-accent-foreground", Icon: ArrowRight },
  Progressing: { cls: "bg-destructive/10 text-destructive", Icon: TrendingUp },
};

export function StatusBadge({ status }: { status: TrendStatus }) {
  const { cls, Icon } = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", cls)}>
      <Icon className="size-3" /> {status}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning/15 px-2.5 py-0.5 text-xs font-semibold text-foreground">
      <FlaskConical className="size-3" /> Demo result
    </span>
  );
}
