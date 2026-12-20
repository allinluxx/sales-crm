import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { dealFlag, nextAndTouch } from "@/lib/client-journey";
import { monthlyNote, revenue } from "@/lib/revenue";
import { WON, label, type Activity, type Company, type Deal, type Target, type Task } from "@/lib/types";
import { cn, money, today } from "@/lib/utils";

/** The stages where a deal is being worked, each with its own bar pattern. */
const BARS = [
  ["contacted", "bg-slate-900"],
  ["replied", "bg-[radial-gradient(#0f172a_1.5px,transparent_1.6px)] bg-[length:7px_7px]"],
  ["demo_booked", "bg-[repeating-linear-gradient(45deg,#0f172a_0_3px,transparent_3px_7px)]"],
  ["proposal_sent", "bg-gradient-to-b from-slate-900 to-slate-900/10"],
] as const;

const TILE = "flex min-h-56 flex-col rounded-3xl p-5";

function Head({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-base font-semibold">{title}</h2>
      <Link href={href} aria-label={`Open ${title.toLowerCase()}`} className="flex size-11 items-center justify-center rounded-full bg-black/10 hover:bg-black/20"><ArrowUpRight size={18} /></Link>
    </div>
  );
}

/** The state of the business at a glance, above the day's tasks. */
export function Summary({ deals, companies, tasks, activities, targets }: { deals: Deal[]; companies: Company[]; tasks: Task[]; activities: Activity[]; targets: Target[] }) {
  const { next, touched } = nextAndTouch(tasks, activities);
  const counts = BARS.map(([stage, fill]) => ({ stage, fill, n: deals.filter((d) => d.stage === stage).length }));
  const most = Math.max(1, ...counts.map((c) => c.n));
  const slipping = deals.flatMap((d) => {
    const flag = dealFlag({ stage: d.stage, nextDue: next.get(d.company_id)?.due ?? null, lastTouch: touched.get(d.company_id) ?? null }, today());
    return flag ? [{ id: d.company_id, name: companies.find((c) => c.id === d.company_id)?.name, text: flag.text }] : [];
  });
  const worth = (list: Deal[]) => money(list.reduce((sum, d) => sum + Number(d.monthly_value), 0));
  const now = revenue(companies, deals);
  const { mrr, clients } = now;
  const open = deals.filter((d) => d.stage !== "lost" && !WON.includes(d.stage));

  return (
    <div className="grid gap-4 max-md:order-last md:grid-cols-3">
      <section className={cn(TILE, "bg-[#8EC5FF] text-[#0b2447]")}>
        <Head title="Pipeline" href="/companies?view=cards" />
        <ul aria-label="Deals in play by stage" className="mt-auto grid grid-cols-4 items-end gap-2">
          {counts.map((c) => (
            <li key={c.stage} className="flex flex-col gap-1">
              <b className="text-3xl font-bold leading-none tabular-nums">{c.n}</b>
              <span className="text-xs font-medium">{label(c.stage).split(" ")[0]}</span>
              <span aria-hidden className={cn("rounded-t-xl", c.fill)} style={{ height: `${8 + (c.n / most) * 64}px` }} />
            </li>
          ))}
        </ul>
      </section>

      <section className={cn(TILE, "bg-[#0071E3] text-white [&_a]:bg-white/15 [&_a:hover]:bg-white/25")}>
        <Head title="Needs attention" href="/companies?view=cards" />
        <b className="text-5xl font-bold tabular-nums">{slipping.length}</b>
        <ul className="mt-auto space-y-1.5 text-sm">
          {slipping.slice(0, 3).map((s) => (
            <li key={s.id}>
              <Link href={`/companies/${s.id}`} className="flex min-h-8 items-center justify-between gap-2 rounded-full bg-white/20 px-3 hover:bg-white/30 max-sm:min-h-11">
                <span className="truncate font-semibold">{s.name}</span><span className="shrink-0 text-xs">{s.text}</span>
              </Link>
            </li>
          ))}
          {slipping.length === 0 && <li>Every deal has a next step.</li>}
        </ul>
      </section>

      <section className={cn(TILE, "bg-[#0B2A5B] text-white dark:border dark:border-white/15 [&_a]:bg-white/10")}>
        <Head title="Monthly" href="/revenue" />
        <p className="mt-2 text-5xl font-bold tabular-nums text-[#8EC5FF]">{money(mrr)}</p>
        <p className="text-sm text-slate-300">MRR, from {clients.length} {clients.length === 1 ? "client" : "clients"}</p>
        <p className="mt-1 text-sm font-medium text-white">{monthlyNote(now, targets, today())}</p>
        <p className="mt-auto rounded-2xl bg-white/10 px-4 py-3 text-sm text-slate-300"><b className="block text-2xl text-white tabular-nums">{worth(open)}</b>still in play</p>
      </section>
    </div>
  );
}
