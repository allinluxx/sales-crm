import { redirect } from "next/navigation";
import { addCost, removeCost } from "@/app/actions";
import { MoneyTabs } from "@/components/money-tabs";
import { PageTitle, Stat } from "@/components/page";
import { Button } from "@/components/ui/button";
import { business, perClient } from "@/lib/costs";
import { payingClients } from "@/lib/revenue";
import { session } from "@/lib/store";
import { day, money, today } from "@/lib/utils";

export default async function Costs() {
  const { store, me } = await session();
  if (me.role !== "owner") redirect("/revenue");
  const [companies, deals, costs, agreements] = await Promise.all([store.list("companies"), store.list("deals"), store.list("costs"), store.list("agreements")]);
  const now = business(companies, deals, costs);
  const clients = payingClients(companies, deals);
  const name = (id: string | null) => companies.find((c) => c.id === id)?.name ?? "Overhead";
  const shown = costs.filter((c) => !c.removed).sort((a, b) => b.spent_on.localeCompare(a.spent_on));

  return (
    <>
      <PageTitle title="Costs" sub="What the business spends. Only you can see this page." />
      <MoneyTabs current="/costs" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Coming in each month" value={money(now.mrr)} />
        <Stat label="Going out each month" value={money(now.monthly)} />
        <Stat label="Left each month" value={money(now.profit)} />
      </div>

      <section className="card space-y-3">
        <h2 className="text-sm font-semibold">Each client</h2>
        <div className="overflow-x-auto"><table className="grid-table">
          <thead><tr><th>Client</th><th>Pays a month</th><th>Costs a month</th><th>Left</th><th>Build fee</th><th>Build cost</th></tr></thead>
          <tbody>
            {clients.map((c) => {
              const r = perClient(c, costs, agreements);
              return (
                <tr key={c.id}>
                  <td className="font-medium">{c.name}</td><td>{money(r.fee)}</td><td>{money(r.monthly)}</td>
                  <td className={r.margin < 0 ? "text-red-700" : ""}>{money(r.margin)}</td><td>{money(r.buildFee)}</td><td>{money(r.buildCost)}</td>
                </tr>
              );
            })}
            {clients.length === 0 && <tr><td colSpan={6} className="text-muted">No paying clients yet.</td></tr>}
          </tbody>
        </table></div>
        <p className="text-[13px] text-muted">Monthly costs with no client, {money(now.overhead)} a month, are overhead and are not shared out between clients.</p>
      </section>

      <form action={addCost} className="card flex flex-wrap items-end gap-2 text-sm">
        <label className="min-w-48 flex-1 space-y-1">What<input name="what" required placeholder="Hosting, SMS, a build" className="field w-full" /></label>
        <label className="space-y-1">Amount (£)<input name="amount" type="number" min="0" step="0.01" required className="field block w-28" /></label>
        <label className="space-y-1">Date<input name="spent_on" type="date" defaultValue={today()} className="field block" /></label>
        <label className="space-y-1">Kind<select name="kind" className="field block"><option value="running">Running</option><option value="build">Build</option></select></label>
        <label className="space-y-1">Client<select name="company" className="field block"><option value="">Overhead</option>{companies.filter((c) => c.client_since).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="flex min-h-9 items-center gap-2"><input type="checkbox" name="monthly" className="size-4" /> Every month</label>
        <Button variant="secondary">Add cost</Button>
      </form>

      <div className="overflow-x-auto"><table className="grid-table">
        <thead><tr><th>What</th><th>Client</th><th>Amount</th><th>Date</th><th></th></tr></thead>
        <tbody>
          {shown.map((c) => (
            <tr key={c.id}>
              <td>{c.what}</td><td>{name(c.company_id)}</td><td>{money(Number(c.amount))}{c.monthly && " a month"}</td><td>{day(c.spent_on)}</td>
              <td><form action={removeCost}><input type="hidden" name="id" value={c.id} /><Button variant="quiet">Remove</Button></form></td>
            </tr>
          ))}
          {shown.length === 0 && <tr><td colSpan={5} className="text-muted">No costs recorded.</td></tr>}
        </tbody>
      </table></div>
    </>
  );
}
