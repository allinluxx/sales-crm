import { MoneyTabs } from "@/components/money-tabs";
import { addTarget, removeTarget } from "@/app/actions";
import { Ring } from "@/components/ring";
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
  // The top of the chart is a round figure above the highest month: 1, 2, 2.5 or 5 times a power of ten.
  const high = Math.max(1, ...months.map((m) => m.mrr));
  const step = 10 ** Math.floor(Math.log10(high));
  const top = ([1, 2, 2.5, 5, 10].map((k) => k * step).find((v) => v >= high) ?? high);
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
          <section key={t.id} className="card flex items-center gap-4 text-sm">
            <Ring
              percent={p.percent} late={p.late}
              centre={p.left === 0 ? "Met" : p.late ? "Missed" : amount(t.metric, p.left)}
              small={p.left === 0 || p.late ? `${p.percent}%` : "to go"}
              label={`${amount(t.metric, Number(t.amount))} target: ${p.percent} percent reached${p.left > 0 ? `, ${amount(t.metric, p.left)} to go` : ", met"}`}
            />
            <div className="min-w-0 flex-1 space-y-2">
              <h3 className="text-base font-semibold">{amount(t.metric, Number(t.amount))} {t.metric !== "clients" && METRICS[t.metric]} by {day(t.due)}</h3>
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
            </div>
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
        <p className="sr-only">{`MRR went from ${money(months[0].mrr)} in ${monthName(months[0].month, "long")} to ${money(months[months.length - 1].mrr)} in ${monthName(months[months.length - 1].month, "long")}. Each month can be reached with the tab key, and the same figures are in the table below.`}</p>
        <div className="grid grid-cols-[auto_1fr] gap-x-2">
          {/* Three light guide lines at round values: nothing, half, and the top. */}
          <div aria-hidden className="relative h-36 w-14 text-right text-xs text-muted tabular-nums">
            {[0, 50, 100].map((pct) => <span key={pct} className="absolute right-0 translate-y-1/2" style={{ bottom: `${pct}%` }}>{money(Math.round(top * (pct / 100)))}</span>)}
          </div>
          <div className="relative h-36">
            {[0, 50, 100].map((pct) => <span key={pct} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ bottom: `${pct}%` }} />)}
            <ul className="absolute inset-0 flex items-end gap-0.5">
              {months.map((m, i) => (
                <li
                  key={m.month} tabIndex={0} aria-label={`${monthName(m.month, "long")}: ${money(m.mrr)}`}
                  className="group relative flex h-full flex-1 items-end justify-center rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span className="w-full max-w-10 rounded-t bg-brand" style={{ height: `${(m.mrr / top) * 100}%` }} />
                  <span className={cn("pointer-events-none absolute z-10 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-xs font-semibold tabular-nums text-white group-hover:opacity-100 group-focus-visible:opacity-100", i === months.length - 1 ? "opacity-100" : "opacity-0")} style={{ bottom: `calc(${(m.mrr / top) * 100}% + 4px)` }}>{money(m.mrr)}</span>
                </li>
              ))}
            </ul>
          </div>
          <span aria-hidden />
          <ol aria-hidden className="flex gap-0.5 pt-1 text-xs text-muted">
            {months.map((m) => <li key={m.month} className="flex-1 text-center">{monthName(m.month).slice(0, 3)}</li>)}
          </ol>
        </div>
        {months.filter((m) => m.mrr > 0).length <= 1 && <p className="text-[13px] text-muted">Only the latest month has figures so far. Earlier months fill in as clients start.</p>}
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
