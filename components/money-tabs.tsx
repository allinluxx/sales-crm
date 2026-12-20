import Link from "next/link";
import { session } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS = [["/revenue", "Revenue"], ["/invoices", "Invoices"], ["/performance", "Performance"], ["/costs", "Costs"]] as const;

/** The money pages, shown at the top of each. Costs are the owner's only. */
export async function MoneyTabs({ current }: { current: (typeof TABS)[number][0] }) {
  const { me } = await session();
  return (
    <nav aria-label="Money" className="inline-flex rounded-full bg-slate-500/15 p-1 text-[13px] font-semibold">
      {TABS.filter(([href]) => href !== "/costs" || me.role === "owner").map(([href, name]) => (
        <Link key={href} href={href} aria-current={href === current ? "page" : undefined} className={cn("rounded-full px-4 py-1.5 max-sm:min-h-9", href === current ? "bg-white text-ink shadow-sm dark:bg-slate-500/40" : "text-muted hover:text-ink")}>{name}</Link>
      ))}
    </nav>
  );
}
