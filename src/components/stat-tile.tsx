import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

type Accent =
  | "primary"
  | "amber"
  | "blue"
  | "orange"
  | "emerald"
  | "red"
  | "violet"
  | "muted";

const ACCENTS: Record<Accent, string> = {
  primary: "text-primary",
  amber: "text-amber-500",
  blue: "text-blue-500",
  orange: "text-orange-500",
  emerald: "text-emerald-500",
  red: "text-red-500",
  violet: "text-violet-500",
  muted: "text-muted-foreground",
};

export interface StatTileProps {
  label: string;
  value: ReactNode;
  hint?: string;
  icon?: LucideIcon;
  accent?: Accent;
  className?: string;
}

/**
 * Compact KPI tile. Deliberately minimal: tight padding, a single colored
 * icon as the only accent, and a 2-up friendly footprint so a row of these
 * stays readable on mobile instead of becoming a tall stack of giant cards.
 */
export function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  accent = "primary",
  className,
}: StatTileProps) {
  return (
    <Card className={cn("gap-0 p-3 shadow-sm sm:p-4", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </p>
        {Icon && (
          <Icon className={cn("h-4 w-4 shrink-0", ACCENTS[accent])} />
        )}
      </div>
      <div className="mt-1.5 text-xl font-bold tracking-tight sm:text-2xl">
        {value}
      </div>
      {hint && (
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
          {hint}
        </p>
      )}
    </Card>
  );
}
