import { checkIn, saveClient } from "@/app/actions";
import { Fold } from "@/components/page";
import { Button } from "@/components/ui/button";
import { DATA_STATUSES, PLANS, label, type Company } from "@/lib/types";

export function monthsSince(date: string) {
  const [then, now] = [new Date(date), new Date()];
  return Math.max(0, (now.getFullYear() - then.getFullYear()) * 12 + now.getMonth() - then.getMonth() - (now.getDate() < then.getDate() ? 1 : 0));
}

export function ClientRecord({ company }: { company: Company }) {
  return (
    <Fold open title={`Client${company.client_since ? ` · ${monthsSince(company.client_since)} months with us` : ""}`}>
      {/* The key redraws the form with the saved values after a change. */}
      <form key={JSON.stringify(company)} action={saveClient} className="grid gap-3 text-sm sm:grid-cols-3">
        <input type="hidden" name="company" value={company.id} />
        <label className="space-y-1">Plan
          <select name="plan" defaultValue={company.plan ?? ""} className="field w-full">
            <option value="">Not set</option>
            {PLANS.map((p) => <option key={p} value={p}>{label(p)}</option>)}
          </select>
        </label>
        <label className="space-y-1">Monthly fee (£)<input name="fee" type="number" min="0" step="0.01" defaultValue={company.monthly_fee} className="field w-full" /></label>
        <label className="space-y-1">Client since<input name="client_since" type="date" defaultValue={company.client_since ?? ""} className="field w-full" /></label>
        <label className="space-y-1">Go-live date<input name="go_live" type="date" defaultValue={company.go_live ?? ""} className="field w-full" /></label>
        <label className="space-y-1 sm:col-span-2">Data migration
          <select name="data_status" defaultValue={company.data_status} className="field w-full">
            {DATA_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
          </select>
        </label>
        <label className="space-y-1 sm:col-span-3">Where their logins are kept (a link, never a password)<input name="logins_link" type="url" defaultValue={company.logins_link} placeholder="https://" className="field w-full" /></label>
        {company.logins_link && <p className="text-sm sm:col-span-3"><a href={company.logins_link} target="_blank" rel="noreferrer" className="font-medium text-brand-800">Open their logins</a></p>}
        <label className="space-y-1 sm:col-span-3">Scope<textarea name="scope" defaultValue={company.scope} rows={2} className="field w-full" /></label>
        <label className="space-y-1 sm:col-span-3">Blockers<textarea name="blockers" defaultValue={company.blockers} rows={2} className="field w-full" /></label>
        <div><Button size="sm">Save</Button></div>
      </form>
      <div className="flex flex-wrap gap-2">
        <form action={checkIn} className="flex flex-1 flex-wrap gap-2">
          <input type="hidden" name="company" value={company.id} />
          <input name="note" placeholder="How did the check-in go?" aria-label="Check-in note" className="field min-w-56 flex-1" />
          <Button size="sm">Log check-in</Button>
        </form>
      </div>
    </Fold>
  );
}
