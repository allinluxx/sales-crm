import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [["/revenue", "Revenue"], ["/invoices", "Invoices"], ["/performance", "Performance"]] as const;

/** The three money pages, shown at the top of each. */
export function MoneyTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Money" className="inline-flex rounded-full bg-slate-500/15 p-1 text-[13px] font-semibold">
      {TABS.map(([href, name]) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined} className={cn("rounded-full px-4 py-1.5 max-sm:min-h-9", href === current ? "bg-white text-ink shadow-sm dark:bg-slate-500/40" : "text-muted hover:text-ink")}>{name}</Link>
      ))}
    </nav>
  );
}
