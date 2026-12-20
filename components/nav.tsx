"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { ClipboardList, Handshake, House, PoundSterling, Search, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";

export type Counts = { due: number; unclaimed: number };
type Item = { href: string; label: string; icon: typeof House; count?: keyof Counts; also?: string[] };

// In the order of docs/JOURNEYS.md. Pages that belong under a tab keep that tab lit.
const TABS: Item[] = [
  { href: "/", label: "Today", icon: House, count: "due" },
  { href: "/companies", label: "Board", icon: ClipboardList },
  { href: "/leads", label: "Leads", icon: UserPlus, count: "unclaimed", also: ["/generate"] },
  { href: "/clients", label: "Clients", icon: Handshake },
  { href: "/revenue", label: "Money", icon: PoundSterling, also: ["/invoices", "/performance", "/costs"] },
];

const isActive = (path: string, { href, also = [] }: Item) =>
  [href, ...also].some((h) => (h === "/" ? path === "/" : path.startsWith(h)));

function Badge({ n }: { n: number }) {
  return n ? <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white">{n}</span> : null;
}

/** Desktop menu across the top. */
export function TopNav({ counts }: { counts: Counts }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="hidden self-stretch lg:flex">
      {TABS.map((item) => {
        const active = isActive(path, item);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn("flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand", active ? "border-brand text-brand-800" : "border-transparent text-muted hover:text-ink")}
          >
            {item.label}
            {item.count && <Badge n={counts[item.count]} />}
          </Link>
        );
      })}
    </nav>
  );
}

/** On a phone the same five sit under the thumb. */
export function MobileNav({ counts }: { counts: Counts }) {
  const path = usePathname();
  return (
    <div data-chrome className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white lg:hidden">
      <nav aria-label="Main" className="flex">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = isActive(path, item);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={cn("relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium", active ? "text-brand-800" : "text-muted")}>
              <Icon size={20} />
              {item.label}
              {item.count && counts[item.count] > 0 && <span className="absolute right-1/4 top-1"><Badge n={counts[item.count]} /></span>}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Company search on every page. Ctrl K or Cmd K jumps to it. */
export function CompanySearch({ names }: { names: string[] }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);
  return (
    <form action="/companies" role="search" className="relative w-full max-w-sm">
      <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
      <input ref={ref} name="q" type="search" list="company-names" placeholder="Find a company" title="Ctrl K or Cmd K" aria-label="Find a company" className="field h-9 w-full pl-9 max-sm:h-11" />
      <datalist id="company-names">
        {names.map((n) => <option key={n} value={n} />)}
      </datalist>
    </form>
  );
}
