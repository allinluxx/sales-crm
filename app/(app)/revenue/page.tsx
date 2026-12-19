import { MoneyTabs } from "@/components/money-tabs";
import { addTarget, removeTarget } from "@/app/actions";
import { Fold, PageTitle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { history, progress, revenue } from "@/lib/revenue";
import { session } from "@/lib/store";
import { METRICS } from "@/lib/types";
import { cn, day, money, today } from "@/lib/utils";

const monthName = (month: string, style: "short" | "long" = "short") =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: style, year: style === "long" ? "numeric" : undefined, timeZone: "UTC" });

export default async function Revenue() {
  const { store, me } = await session();
  const [companies, deals, targets] = await Promise.all([store.list("companies"), store.list("deals"), store.list("targets")]);
  const now = revenue(companies, deals);
  const months = history(now.clients, today());
  const most = Math.max(1, ...months.map((m) => m.mrr));
  const owner = me.role === "owner";
  const shown = targets.filter((t) => !t.removed).sort((a, b) => a.due.localeCompare(b.due));
  const amount = (metric: keyof typeof METRICS, n: number) => (metric === "clients" ? `${n} ${n === 1 ? "client" : "clients"}` : money(n));

  return (
    <>
      <PageTitle title="Revenue" sub="Worked out from each client's monthly fee." />
      <MoneyTabs current="/revenue" />
      <dl className="grid gap-4 sm:grid-cols-3">
        {([["MRR", money(now.mrr), "a month"], ["ARR", money(now.arr), "a year, at today's MRR"], ["Paying clients", String(now.clients.length), `average ${money(Math.round(now.average))} a month`]] as const).map(([name, value, note]) => (
          <div key={name} className="card">
            <dt className="text-sm text-muted">{name}</dt>
            <dd className="text-3xl font-bold tabular-nums">{value}</dd>
            <dd className="text-[13px] text-muted">{note}</dd>
          </div>
        ))}
      </dl>

      <h2 className="heading">Targets</h2>
      {shown.length === 0 && <p className="card text-sm text-muted">{owner ? "No targets yet. Add one below." : "No targets yet."}</p>}
      {shown.map((t) => {
        const p = progress(t, now, today());
        return (
          <section key={t.id} className="card space-y-2 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-semibold">{amount(t.metric, Number(t.amount))} {t.metric !== "clients" && METRICS[t.metric]} by {day(t.due)}</h3>
              <b className="tabular-nums">{p.percent}%</b>
            </div>
            <div role="progressbar" aria-label="Progress" aria-valuenow={p.percent} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-slate-500/15">
              <div className={cn("h-full rounded-full", p.late ? "bg-red-600" : "bg-brand")} style={{ width: `${p.percent}%` }} />
            </div>
            <p>
              {p.left === 0 ? "Met." : p.late ? `Missed by ${amount(t.metric, p.left)}.` : (
                <>
                  {amount(t.metric, p.left)} to go. That is {amount(t.metric, p.perMonth)} more each month for {p.months} {p.months === 1 ? "month" : "months"}
                  {t.metric !== "clients" && p.clientsNeeded !== null && `, or ${amount("clients", p.clientsNeeded)} more at your average fee`}.
                </>
              )}
            </p>
            {owner && (
              <form action={removeTarget}>
                <input type="hidden" name="target" value={t.id} />
                <Button variant="quiet">Remove</Button>
              </form>
            )}
          </section>
        );
      })}
      {owner && (
        <form action={addTarget} className="card flex flex-wrap items-end gap-3 text-sm">
          <label className="space-y-1">Target
            <select name="metric" className="field block">
              {Object.entries(METRICS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
            </select>
          </label>
          <label className="space-y-1">How much<input name="amount" type="number" min="1" step="1" required className="field block w-36" /></label>
          <label className="space-y-1">By<input name="due" type="date" min={today()} required className="field block" /></label>
          <Button>Add target</Button>
        </form>
      )}

      <h2 className="heading">MRR, last 12 months</h2>
      <section className="card space-y-3">
        <ul className="flex h-40 items-end gap-0.5">
          {months.map((m, i) => (
            <li key={m.month} title={`${monthName(m.month, "long")}: ${money(m.mrr)}`} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              {i === months.length - 1 && <span className="text-xs font-semibold tabular-nums">{money(m.mrr)}</span>}
              <span className="w-full max-w-10 rounded-t bg-brand" style={{ height: `${(m.mrr / most) * 75}%` }} />
              <span className="text-[11px] text-muted">{monthName(m.month)}</span>
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-muted">Based on current clients and fees, so past fee changes and clients who left are not shown.</p>
        <Fold title="As a table">
          <table className="grid-table"><thead><tr><th>Month</th><th>MRR</th></tr></thead>
            <tbody>{months.map((m) => <tr key={m.month}><td>{monthName(m.month, "long")}</td><td>{money(m.mrr)}</td></tr>)}</tbody>
          </table>
        </Fold>
      </section>
    </>
  );
}
