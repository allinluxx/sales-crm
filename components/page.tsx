import { cn } from "@/lib/utils";

/** Title on the left, the page's main actions on the right, as on the dashboard. */
export function PageTitle({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-ink">{title}</h1>
        {sub && <p className="mt-0.5 text-sm text-muted">{sub}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      <p className="text-[13px] text-muted">{label}</p>
    </div>
  );
}

/** Lower ranked things stay one press away instead of filling the page. */
export function Fold({ title, open, className, children }: { title: string; open?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <details open={open} className={cn("card group p-0", className)}>
      <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-semibold text-ink">{title}</summary>
      <div className="space-y-3 border-t border-line p-4">{children}</div>
    </details>
  );
}
