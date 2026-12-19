import type { Health } from "@/lib/health";
import { cn } from "@/lib/utils";

const LOOK = {
  green: ["Good", "bg-emerald-500/15 text-emerald-800 dark:text-emerald-300"],
  amber: ["Watch", "bg-amber-500/15 text-amber-800 dark:text-amber-300"],
  red: ["At risk", "bg-red-500/15 text-red-800 dark:text-red-300"],
} as const;

/** The word carries the meaning, so it does not depend on telling the colours apart. */
export function HealthPill({ health }: { health: Health }) {
  const [word, colour] = LOOK[health.level];
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2">
      <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", colour)}>{word}</span>
      {health.reasons.length > 0 && <span className="text-xs text-muted">{health.reasons.join(", ")}</span>}
    </span>
  );
}
