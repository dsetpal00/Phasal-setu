import { Wheat } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <span className={cn("grid size-9 place-items-center rounded-xl", light ? "bg-sidebar-primary text-sidebar-primary-foreground" : "bg-primary text-primary-foreground")}>
        <Wheat className="size-5" />
      </span>
      <span className="leading-tight">
        <span className={cn("block font-display text-lg font-semibold", light ? "text-sidebar-foreground" : "text-foreground")}>PhasalSetu</span>
        <span className={cn("block text-[11px] font-medium tracking-wide", light ? "text-sidebar-foreground/70" : "text-muted-foreground")}>WheatCare AI</span>
      </span>
    </span>
  );
}
