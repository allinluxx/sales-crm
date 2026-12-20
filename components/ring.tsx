import { cn } from "@/lib/utils";

/**
 * One goal as a ring: it closes as the goal gets nearer. The figure in the middle is real text.
 * No arc is drawn at nothing, because a rounded end would show as a dot, and it stops at full.
 */
export function Ring({ percent, centre, small, label, late }: { percent: number; centre: string; small: string; label: string; late?: boolean }) {
  const shown = Math.min(100, Math.max(0, percent));
  return (
    <div role="img" aria-label={label} className="relative size-28 shrink-0">
      <svg viewBox="0 0 36 36" className="size-full -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.2" className="stroke-slate-500/20" />
        {shown > 0 && <circle cx="18" cy="18" r="15.9155" fill="none" strokeWidth="3.2" strokeLinecap="round" pathLength="100" strokeDasharray={`${shown} 100`} className={cn(late ? "stroke-red-600" : "stroke-brand")} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
        <b className="text-base tabular-nums">{centre}</b>
        <span className="text-xs text-muted">{small}</span>
      </div>
    </div>
  );
}
