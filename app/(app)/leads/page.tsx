import { buttonClass } from "@/components/ui/button-class";
import Link from "next/link";
import { addLead } from "@/app/actions";
import { ClaimButton } from "@/components/forms";
import { Fold, PageTitle } from "@/components/page";
import { Button } from "@/components/ui/button";
import { session } from "@/lib/store";
import { SOURCES, label } from "@/lib/types";
import { day } from "@/lib/utils";

const INPUTS = [["company", "Company"], ["region", "Region"], ["contact", "Contact name"], ["role", "Their role"], ["email", "Email"], ["phone", "Phone"]];

export default async function Leads() {
  const { store } = await session();
  const [deals, companies] = await Promise.all([store.list("deals"), store.list("companies")]);
  const unclaimed = deals.filter((d) => !d.owner_id && d.stage !== "lost");
  return (
    <>
      <PageTitle title="Leads" sub="New leads nobody has taken yet. Claim one to work it.">
        <Link href="/generate" className={buttonClass()}>Find new leads</Link>
      </PageTitle>
      <div className="overflow-x-auto"><table className="grid-table">
        <thead><tr><th>Company</th><th>Source</th><th>Added</th><th></th></tr></thead>
        <tbody>
          {unclaimed.map((d) => (
            <tr key={d.id}>
              <td><Link href={`/companies/${d.company_id}`} className="font-medium">{companies.find((c) => c.id === d.company_id)?.name}</Link></td>
              <td>{label(d.source)}</td>
              <td>{day(d.created_at)}</td>
              <td><ClaimButton deal={d} /></td>
            </tr>
          ))}
          {unclaimed.length === 0 && <tr><td colSpan={4} className="text-muted">Every lead has an owner.</td></tr>}
        </tbody>
      </table></div>
      <Fold title="Add a lead by hand">
      <form action={addLead} className="grid gap-3 sm:grid-cols-2">
        {INPUTS.map(([name, text]) => <input key={name} name={name} required={name === "company"} placeholder={name === "company" ? "Company (required)" : text} aria-label={text} className="field" />)}
        <input name="value" type="number" min="0" placeholder="Likely monthly value (£)" aria-label="Likely monthly value" className="field" />
        <select name="source" aria-label="Source" className="field">
          {SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <div><Button>Add lead</Button></div>
      </form>
      </Fold>
    </>
  );
}
