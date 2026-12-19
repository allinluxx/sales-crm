import { MoneyTabs } from "@/components/money-tabs";
import Link from "next/link";
import { addInvoice, chaseInvoice, chaseNow, raiseInvoices, removeInvoice, saveChase, setPaid } from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Fold, PageTitle, Stat } from "@/components/page";
import { Button } from "@/components/ui/button";
import { plan, settings as chaseSettings } from "@/lib/chase";
import { isAddress } from "@/lib/mail";
import { live, stateOf, total, unbilled } from "@/lib/invoices";
import { payingClients } from "@/lib/revenue";
import { session } from "@/lib/store";
import { cn, day, money, today } from "@/lib/utils";

const ORDER = { overdue: 0, due: 1, paid: 2 };
const WORDS = { overdue: "Overdue", due: "Not paid yet", paid: "Paid" };

export default async function Invoices() {
  const { store, me } = await session();
  const [companies, deals, all, contacts, rules] = await Promise.all([store.list("companies"), store.list("deals"), store.list("invoices"), store.list("contacts"), chaseSettings(store)]);
  const now = today();
  const invoices = live(all).sort((a, b) => ORDER[stateOf(a, now)] - ORDER[stateOf(b, now)] || b.due.localeCompare(a.due));
  const of = (state: keyof typeof ORDER) => invoices.filter((i) => stateOf(i, now) === state);
  const month = now.slice(0, 7);
  const toRaise = unbilled(payingClients(companies, deals), all, month);
  const name = (id: string) => companies.find((c) => c.id === id)?.name ?? "";
  const waiting = plan(all, rules, now).length;
  const emailOf = (companyId: string) => contacts.find((c) => c.company_id === companyId && isAddress(c.email))?.email;
  const clients = companies.filter((c) => c.client_since).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <PageTitle title="Invoices" sub="Who has paid and who is late. This keeps the record; it does not send invoices." />
      <MoneyTabs current="/invoices" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Overdue" value={money(total(of("overdue")))} />
        <Stat label="Waiting to be paid" value={money(total(of("due")))} />
        <Stat label="Paid this month" value={money(total(of("paid").filter((i) => i.paid_on!.startsWith(month))))} />
      </div>

      {toRaise.length > 0 && (
        <form action={raiseInvoices} className="card flex flex-wrap items-center justify-between gap-3 text-sm">
          <p>{toRaise.length} {toRaise.length === 1 ? "client has" : "clients have"} no invoice recorded this month: {toRaise.map((c) => c.name).join(", ")}.</p>
          <Button>Record at their monthly fee, due in 14 days</Button>
        </form>
      )}

      <div className="overflow-x-auto"><table className="grid-table">
        <thead><tr><th>Client</th><th>Month</th><th>Amount</th><th>Due</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
        <tbody>
          {invoices.map((i) => {
            const state = stateOf(i, now);
            return (
              <tr key={i.id}>
                <td><Link href={`/companies/${i.company_id}`} className="font-medium">{name(i.company_id)}</Link></td>
                <td>{new Date(`${i.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })}</td>
                <td>{money(Number(i.amount))}</td>
                <td>{day(i.due)}</td>
                <td className={cn(state === "overdue" && "font-semibold text-red-700")}>{WORDS[state]}{i.paid_on && ` ${day(i.paid_on)}`}
                  {!i.paid_on && (i.reminded_on || i.chased_on) && <span className="block text-xs font-normal text-muted">{[i.reminded_on && `Reminded ${day(i.reminded_on)}`, i.chased_on && `Chased ${day(i.chased_on)}`].filter(Boolean).join(" · ")}</span>}
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    {state === "overdue" && !i.chased_on && (
                      <form action={chaseInvoice}>
                        <input type="hidden" name="invoice" value={i.id} />
                        <input type="hidden" name="kind" value={i.reminded_on ? "chase" : "reminder"} />
                        {emailOf(i.company_id) ? (
                          <ConfirmButton variant="secondary" question={`Email ${emailOf(i.company_id)} a ${i.reminded_on ? "chase" : "reminder"} for the ${i.month} invoice?`}>{i.reminded_on ? "Send chase" : "Send reminder"}</ConfirmButton>
                        ) : <span className="px-2 text-xs text-muted">No contact email</span>}
                      </form>
                    )}
                    <form action={setPaid}>
                      <input type="hidden" name="invoice" value={i.id} />
                      <input type="hidden" name="paid" value={i.paid_on ? "no" : "yes"} />
                      <Button variant="quiet">{i.paid_on ? "Not paid" : "Mark paid"}</Button>
                    </form>
                    {!i.paid_on && (
                      <form action={removeInvoice}>
                        <input type="hidden" name="invoice" value={i.id} />
                        <Button variant="destructive">Remove</Button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
          {invoices.length === 0 && <tr><td colSpan={6} className="text-muted">No invoices recorded yet.</td></tr>}
        </tbody>
      </table></div>

      <section className="card space-y-2 text-sm">
        <p>
          <b>Chasing late payments:</b> {rules.auto ? "automatic" : "manual only"}. A reminder goes {rules.remind_after} days after the due date and a chase {rules.chase_after} days after, from the client's owner's Gmail, and a phone call is added to the diary after the chase.
        </p>
        {me.role === "owner" && waiting > 0 && (
          <form action={chaseNow}><ConfirmButton variant="secondary" question={`Email ${waiting} ${waiting === 1 ? "client" : "clients"} about late payments now?`}>Send the {waiting} due now</ConfirmButton></form>
        )}
        {me.role === "owner" && (
          <Fold title="Change timing and wording">
            <form action={saveChase} className="space-y-2">
              <label className="flex min-h-9 items-center gap-2"><input type="checkbox" name="auto" defaultChecked={rules.auto} className="size-4" /> Send them automatically each day</label>
              <div className="flex flex-wrap gap-3">
                <label className="space-y-1">Reminder after (days late)<input name="remind_after" type="number" min="1" max="60" defaultValue={rules.remind_after} className="field block w-28" /></label>
                <label className="space-y-1">Chase after (days late)<input name="chase_after" type="number" min="1" max="90" defaultValue={rules.chase_after} className="field block w-28" /></label>
              </div>
              <label className="block space-y-1">Reminder subject<input name="reminder_subject" defaultValue={rules.reminder_subject} className="field w-full" /></label>
              <label className="block space-y-1">Reminder message<textarea name="reminder_body" rows={6} defaultValue={rules.reminder_body} className="field w-full" /></label>
              <label className="block space-y-1">Chase subject<input name="chase_subject" defaultValue={rules.chase_subject} className="field w-full" /></label>
              <label className="block space-y-1">Chase message<textarea name="chase_body" rows={6} defaultValue={rules.chase_body} className="field w-full" /></label>
              <p className="text-muted">You can use {"{name}"}, {"{client}"}, {"{month}"}, {"{amount}"}, {"{due}"}, {"{days}"} and {"{sender}"}.</p>
              <Button>Save</Button>
            </form>
          </Fold>
        )}
      </section>

      {clients.length > 0 && (
        <form action={addInvoice} className="card flex flex-wrap items-end gap-3 text-sm">
          <label className="space-y-1">Client
            <select name="company" className="field block">{clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          </label>
          <label className="space-y-1">For month<input name="month" type="month" defaultValue={month} required className="field block" /></label>
          <label className="space-y-1">Amount (£)<input name="amount" type="number" min="0.01" step="0.01" required className="field block w-32" /></label>
          <label className="space-y-1">Due<input name="due" type="date" required className="field block" /></label>
          <Button variant="secondary">Add invoice</Button>
        </form>
      )}
    </>
  );
}
