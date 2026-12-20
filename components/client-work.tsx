import { addAgreement, addChange, addSupport, addWaiting, finishSupport, resolveWaiting, setAgreementStatus, setChangeScope, setChangeStatus, setSupportScope, supportToChange } from "@/app/actions";
import { AutoSelect } from "@/components/auto-select";
import { Fold } from "@/components/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AGREEMENT_STATUSES, CHANGE_STATUSES, label, type Agreement, type ChangeRequest, type Support, type Waiting } from "@/lib/types";
import { day, money, today } from "@/lib/utils";

const options = (list: readonly string[]) => list.map((v) => [v, label(v)] as const);
const Hidden = ({ company }: { company: string }) => <input type="hidden" name="company" value={company} />;
const Url = ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href} target="_blank" rel="noreferrer" className="font-medium text-brand-800">{children}</a>;

/** What they asked for after signing, and whether it is in the agreement or extra. */
export function Changes({ company, items }: { company: string; items: ChangeRequest[] }) {
  const open = items.filter((i) => !["shipped", "declined"].includes(i.status)).length;
  return (
    <Fold open={items.length > 0} title={`Scope and changes (${open} open)`}>
      <ul className="divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="space-y-1 py-2 text-sm">
            <p className="font-medium">{i.title} {i.extra ? <Badge variant="amber">Extra</Badge> : <Badge>In the agreement</Badge>}</p>
            <p className="text-[13px] text-muted">{[i.raised_by && `Raised by ${i.raised_by}`, i.from_meeting && `from ${i.from_meeting}`, day(i.created_at)].filter(Boolean).join(" · ")}{i.link && <> · <Url href={i.link}>Branch or PR</Url></>}</p>
            <div className="flex flex-wrap gap-2">
              <AutoSelect action={setChangeStatus} fields={{ id: i.id }} name="status" value={i.status} label="Status" options={options(CHANGE_STATUSES)} />
              <AutoSelect action={setChangeScope} fields={{ id: i.id }} name="scope" value={i.extra ? "extra" : "agreement"} label="In the agreement or extra" options={[["agreement", "In the agreement"], ["extra", "Extra"]]} />
            </div>
          </li>
        ))}
        {items.length === 0 && <li className="py-2 text-sm text-muted">Nothing asked for yet.</li>}
      </ul>
      <form action={addChange} className="grid gap-2 text-sm sm:grid-cols-2">
        <Hidden company={company} />
        <input name="title" required placeholder="What they asked for" aria-label="What they asked for" className="field sm:col-span-2" />
        <input name="raised_by" placeholder="Who raised it" aria-label="Who raised it" className="field" />
        <input name="from_meeting" placeholder="Which meeting" aria-label="Which meeting" className="field" />
        <select name="extra" aria-label="In the agreement or extra" className="field"><option value="agreement">In the agreement</option><option value="extra">Extra</option></select>
        <input name="link" type="url" placeholder="Link to the branch or PR" aria-label="Link to the branch or PR" className="field" />
        <div><Button variant="secondary">Add</Button></div>
      </form>
    </Fold>
  );
}

/** The newest agreement on top. Fees are visible to the whole team. */
export function Agreements({ company, items }: { company: string; items: Agreement[] }) {
  const list = [...items].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const [now] = list;
  return (
    <Fold open={Boolean(now)} title={now ? `Agreement, version ${now.version}: ${label(now.status)}` : "Agreement"}>
      {list.map((a) => (
        <div key={a.id} className="space-y-1 border-b border-line pb-3 text-sm last:border-0">
          <p className="font-medium">Version {a.version}{a.renewal && <span className="font-normal text-muted"> · renews {day(a.renewal)}{a.renewal < today() ? " (past)" : ""}</span>}</p>
          <p>Licence {money(Number(a.licence_fee))}{a.covers && <> covering {a.covers}</>}. Each extra company {money(Number(a.extra_company_price))}.</p>
          <p>Build {money(Number(a.build_fee))}, then {money(Number(a.monthly_fee))} a month to maintain.{a.signatory && <> Signatory: {a.signatory}.</>}</p>
          <AutoSelect action={setAgreementStatus} fields={{ id: a.id }} name="status" value={a.status} label="Agreement status" options={options(AGREEMENT_STATUSES)} />
        </div>
      ))}
      <details>
        <summary className="cursor-pointer py-1 text-sm font-medium text-brand-800">{now ? "Add a new version" : "Add the agreement"}</summary>
        <form action={addAgreement} className="grid gap-2 pt-2 text-sm sm:grid-cols-3">
          <Hidden company={company} />
          <label className="space-y-1">Version<input name="version" defaultValue={now ? String(Number(now.version) + 1 || "") : "1"} className="field w-full" /></label>
          <label className="space-y-1">Status<select name="status" className="field w-full">{AGREEMENT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></label>
          <label className="space-y-1">Renewal date<input name="renewal" type="date" defaultValue={now?.renewal ?? ""} className="field w-full" /></label>
          <label className="space-y-1">Licence fee (£)<input name="licence_fee" type="number" min="0" step="0.01" defaultValue={now?.licence_fee ?? ""} className="field w-full" /></label>
          <label className="space-y-1 sm:col-span-2">Companies it covers<input name="covers" defaultValue={now?.covers ?? ""} className="field w-full" /></label>
          <label className="space-y-1">Price per extra company (£)<input name="extra_company_price" type="number" min="0" step="0.01" defaultValue={now?.extra_company_price ?? ""} className="field w-full" /></label>
          <label className="space-y-1">Build fee (£)<input name="build_fee" type="number" min="0" step="0.01" defaultValue={now?.build_fee ?? ""} className="field w-full" /></label>
          <label className="space-y-1">Monthly maintenance (£)<input name="monthly_fee" type="number" min="0" step="0.01" defaultValue={now?.monthly_fee ?? ""} className="field w-full" /></label>
          <label className="space-y-1 sm:col-span-3">Signatory<input name="signatory" defaultValue={now?.signatory ?? ""} className="field w-full" /></label>
          <div><Button variant="secondary">Save</Button></div>
        </form>
      </details>
    </Fold>
  );
}

function WaitingList({ title, items }: { title: string; items: Waiting[] }) {
  return (
    <div className="space-y-1">
      <h3 className="text-[13px] font-semibold text-muted">{title}</h3>
      <ul className="divide-y divide-line">
        {items.map((w) => (
          <li key={w.id} className="flex items-center gap-3 py-1.5 text-sm">
            <span className="min-w-0 flex-1">{w.what}{w.chase_on && <span className={w.chase_on < today() ? "text-red-700" : "text-muted"}> · chase {day(w.chase_on)}</span>}</span>
            <form action={resolveWaiting}><input type="hidden" name="id" value={w.id} /><Button variant="quiet">Got it</Button></form>
          </li>
        ))}
        {items.length === 0 && <li className="py-1.5 text-sm text-muted">Nothing.</li>}
      </ul>
    </div>
  );
}

export function WaitingOn({ company, items }: { company: string; items: Waiting[] }) {
  const open = items.filter((w) => !w.done);
  return (
    <Fold open={open.length > 0} title={`Waiting on (${open.length})`}>
      <div className="grid gap-4 sm:grid-cols-2">
        <WaitingList title="Waiting on them" items={open.filter((w) => w.side === "them")} />
        <WaitingList title="Waiting on us" items={open.filter((w) => w.side === "us")} />
      </div>
      <form action={addWaiting} className="flex flex-wrap gap-2 text-sm">
        <Hidden company={company} />
        <select name="side" aria-label="Waiting on" className="field"><option value="them">Them</option><option value="us">Us</option></select>
        <input name="what" required placeholder="What for" aria-label="What for" className="field min-w-48 flex-1" />
        <input name="chase_on" type="date" aria-label="Chase on" className="field" />
        <Button variant="secondary">Add</Button>
      </form>
      <p className="text-[13px] text-muted">A chase date on something we wait for from them puts a task on Today for that day.</p>
    </Fold>
  );
}

export function SupportLog({ company, items }: { company: string; items: Support[] }) {
  const open = items.filter((i) => !i.done);
  return (
    <Fold open={open.length > 0} title={`Support (${open.length} open)`}>
      <ul className="divide-y divide-line">
        {open.map((i) => (
          <li key={i.id} className="space-y-1 py-2 text-sm">
            <p className="font-medium">{i.title} <Badge variant={i.kind === "bug" ? "red" : "blue"}>{label(i.kind)}</Badge></p>
            <div className="flex flex-wrap items-center gap-2">
              <AutoSelect action={setSupportScope} fields={{ id: i.id }} name="scope" value={i.scope} label="Fix or new scope" options={[["fix", "Fix"], ["new_scope", "New scope"]]} />
              {i.sentry_link && <Url href={i.sentry_link}>Sentry</Url>}
              {i.scope === "new_scope" && <form action={supportToChange}><input type="hidden" name="id" value={i.id} /><Button variant="quiet">Make it a change request</Button></form>}
              <form action={finishSupport}><input type="hidden" name="id" value={i.id} /><Button variant="quiet">Done</Button></form>
            </div>
          </li>
        ))}
        {open.length === 0 && <li className="py-2 text-sm text-muted">Nothing open.</li>}
      </ul>
      <form action={addSupport} className="grid gap-2 text-sm sm:grid-cols-2">
        <Hidden company={company} />
        <input name="title" required placeholder="What is wrong, or what they want" aria-label="What is wrong" className="field sm:col-span-2" />
        <select name="kind" aria-label="Bug or request" className="field"><option value="bug">Bug</option><option value="request">Request</option></select>
        <select name="scope" aria-label="Fix or new scope" className="field"><option value="fix">Fix</option><option value="new_scope">New scope</option></select>
        <input name="sentry_link" type="url" placeholder="Link to Sentry" aria-label="Link to Sentry" className="field sm:col-span-2" />
        <div><Button variant="secondary">Add</Button></div>
      </form>
    </Fold>
  );
}
