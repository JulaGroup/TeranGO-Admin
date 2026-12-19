import { cn } from "@/lib/utils";

type Tone = "success" | "warning" | "danger" | "neutral" | "info" | "accent";

const toneClass: Record<Tone, string> = {
  success:
    "bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-400",
  warning:
    "bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-400",
  danger: "bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-400",
  neutral: "bg-muted text-muted-foreground ring-border",
  info: "bg-blue-500/10 text-blue-700 ring-blue-500/25 dark:text-blue-400",
  accent: "bg-primary/10 text-primary ring-primary/25",
};

const dotClass: Record<Tone, string> = {
  success: "bg-emerald-500",
  warning: "bg-amber-500",
  danger: "bg-red-500",
  neutral: "bg-muted-foreground/50",
  info: "bg-blue-500",
  accent: "bg-primary",
};

/**
 * Canonical status → label + tone map shared by every page, so a "suspended"
 * driver and a "suspended" vendor look identical. Extend here, not per-page.
 */
const STATUS_TONES: Record<string, { label: string; tone: Tone }> = {
  // positive
  approved: { label: "Approved", tone: "success" },
  active: { label: "Active", tone: "success" },
  available: { label: "Available", tone: "success" },
  online: { label: "Online", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  delivered: { label: "Delivered", tone: "success" },
  paid: { label: "Paid", tone: "success" },
  verified: { label: "Verified", tone: "success" },
  // in-progress / caution
  pending: { label: "Pending", tone: "warning" },
  processing: { label: "Processing", tone: "warning" },
  busy: { label: "Busy", tone: "warning" },
  in_transit: { label: "In transit", tone: "warning" },
  waiting_list: { label: "Waitlist", tone: "warning" },
  // negative
  suspended: { label: "Suspended", tone: "danger" },
  rejected: { label: "Rejected", tone: "danger" },
  failed: { label: "Failed", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "danger" },
  disabled: { label: "Disabled", tone: "danger" },
  // muted
  offline: { label: "Offline", tone: "neutral" },
  inactive: { label: "Inactive", tone: "neutral" },
  draft: { label: "Draft", tone: "neutral" },
};

type StatusBadgeProps = {
  status: string;
  /** Override the displayed text (tone is still derived from `status`). */
  label?: string;
  /** Force a tone instead of deriving it from `status`. */
  tone?: Tone;
  dot?: boolean;
  className?: string;
};

export function StatusBadge({
  status,
  label,
  tone,
  dot = true,
  className,
}: StatusBadgeProps) {
  const key = (status || "").toLowerCase().replace(/[\s-]+/g, "_");
  const cfg = STATUS_TONES[key] ?? { label: status || "—", tone: "neutral" as Tone };
  const resolvedTone = tone ?? cfg.tone;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        toneClass[resolvedTone],
        className,
      )}
    >
      {dot && (
        <span className={cn("h-1.5 w-1.5 rounded-full", dotClass[resolvedTone])} />
      )}
      {label ?? cfg.label}
    </span>
  );
}
