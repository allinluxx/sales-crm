import Link from "next/link";
import { HealthPill } from "@/components/health-pill";
import { monthsSince } from "@/components/client-record";
import { addDecision } from "@/app/actions";
import { Fold, PageTitle, Stat } from "@/components/page";
import { Button } from "@/components/ui/button";
import { health } from "@/lib/health";
import { session } from "@/lib/store";
import { WON, label } from "@/lib/types";
import { day, money, today } from "@/lib/utils";

export default async function Clients() {
  const { store } = await session();
  const [companies, deals, tasks, activities, invoices, decisions, team] = await Promise.all([store.list("companies"), store.list("deals"), store.list("tasks"), store.list("activities"), store.list("invoices"), store.list("decisions"), store.list("team")]);
  const won = new Set(deals.filter((d) => WON.includes(d.stage)).map((d) => d.company_id));
  const rank = { red: 0, amber: 1, green: 2 };
  // Those needing attention come first.
  const clients = companies
    .filter((c) => won.has(c.id))
    .map((c) => ({ ...c, health: health(c, activities, invoices, today()) }))
    .sort((a, b) => rank[a.health.level] - rank[b.health.level] || a.name.localeCompare(b.name));
  const next = (id: string) => tasks.filter((t) => t.company_id === id && !t.done).map((t) => t.due).sort()[0];

  return (
    <>
      <PageTitle title="Clients" sub="Signed companies: onboarding, go-live and what is next" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label="Clients" value={clients.length} />
        <Stat label="Monthly fees" value={money(clients.reduce((sum, c) => sum + Number(c.monthly_fee), 0))} />
      </div>
      <div className="overflow-x-auto"><table className="grid-table">
        <thead><tr><th>Client</th><th>Health</th><th>Plan</th><th>Fee</th><th>With us</th><th>Go-live</th><th>Data</th><th>Next task</th></tr></thead>
        <tbody>
          {clients.map((c) => (
            <tr key={c.id}>
              <td>
                <Link href={`/companies/${c.id}`} className="font-medium">{c.name}</Link>
                {c.blockers && <p className="text-xs text-red-700">{c.blockers}</p>}
              </td>
              <td><HealthPill health={c.health} /></td>
              <td>{c.plan ? label(c.plan) : "Not set"}</td>
              <td>{money(Number(c.monthly_fee))}</td>
              <td>{c.client_since ? `${monthsSince(c.client_since)} months` : ""}</td>
              <td>{c.go_live ? day(c.go_live) : "Not set"}</td>
              <td>{label(c.data_status)}</td>
              <td>{next(c.id) ? day(next(c.id)) : "None"}</td>
            </tr>
          ))}
          {clients.length === 0 && <tr><td colSpan={8} className="text-muted">No clients yet.</td></tr>}
        </tbody>
      </table></div>
      <Fold title={`Decisions (${decisions.length})`}>
        <ul className="divide-y divide-line text-sm">
          {[...decisions].sort((a, b) => b.decided_on.localeCompare(a.decided_on)).map((d) => (
            <li key={d.id} className="py-2">{d.text} <span className="text-[13px] text-muted">· {day(d.decided_on)} · {team.find((m) => m.id === d.user_id)?.name}</span></li>
          ))}
          {decisions.length === 0 && <li className="py-2 text-muted">Nothing recorded yet.</li>}
        </ul>
        <form action={addDecision} className="flex flex-wrap gap-2 text-sm">
          <input name="text" required placeholder="One line, such as: one licence per company" aria-label="Decision" className="field min-w-56 flex-1" />
          <input name="decided_on" type="date" defaultValue={today()} aria-label="Date" className="field" />
          <Button variant="secondary">Record it</Button>
        </form>
      </Fold>
    </>
  );
}
