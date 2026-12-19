import { cn } from "@/lib/utils";

type BadgeVariant = "default" | "blue" | "green" | "amber" | "red" | "slate";

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

// See-through tints, so they sit well on light and on black.
const variantClasses: Record<BadgeVariant, string> = {
  default: "bg-slate-500/12 text-muted",
  blue: "bg-brand-light text-brand-800",
  green: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300",
  amber: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  red: "bg-red-500/15 text-red-700 dark:text-red-300",
  slate: "bg-slate-500/12 text-muted",
};

export function Badge({ children, variant = "default", className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}
