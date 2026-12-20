import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { addContact, logActivity, saveCares, saveRoles, setDoNotContact } from "@/app/actions";
import { Agreements, Changes, SupportLog, WaitingOn } from "@/components/client-work";
import { Badge } from "@/components/ui/badge";
import { CallNotes } from "@/components/call-notes";
import { DealTimeline, Onboarding } from "@/components/client-journey";
import { ClientRecord } from "@/components/client-record";
import { HealthPill } from "@/components/health-pill";
import { health } from "@/lib/health";
import { InviteForm } from "@/components/invite-form";
import { EmailForm } from "@/components/email-form";
import { Problem } from "@/components/flash";
import { ClaimButton, StageForm, TaskForm } from "@/components/forms";
import { Fold, PageTitle } from "@/components/page";
import { TaskList } from "@/components/task-list";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/confirm-button";
import { session } from "@/lib/store";
import { CHECKLIST } from "@/lib/client-journey";
import { KINDS, WON, label } from "@/lib/types";
import { day, today } from "@/lib/utils";

/** "reply" is filed by the email check, so it is not something to pick by hand. */
const LOGGABLE = KINDS.filter((k) => k !== "reply" && k !== "decision");

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store, me } = await session();
  const [companies, contacts, deals, activities, tasks, team, invoices, changes, agreements, waiting, support] = await Promise.all([
    store.list("companies"), store.list("contacts"), store.list("deals"), store.list("activities"), store.list("tasks"), store.list("team"), store.list("invoices"),
    store.list("change_requests"), store.list("agreements"), store.list("waiting"), store.list("support_items"),
  ]);
  const company = companies.find((c) => c.id === id);
  if (!company) notFound();
  const deal = deals.find((d) => d.company_id === id);
  const person = (userId: string | null | undefined) => team.find((m) => m.id === userId)?.name;
  const people = contacts.filter((c) => c.company_id === id);
  const emailable = company.do_not_contact ? [] : people.filter((c) => c.email);
  const timeline = activities.filter((a) => a.company_id === id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const isClient = Boolean(company.client_since || (deal && WON.includes(deal.stage)));

  return (
    <>
      <PageTitle
        title={company.name}
        sub={[company.region, deal && `Owner: ${person(deal.owner_id) ?? "nobody yet"}`, deal?.signed_by && `Closed by ${person(deal.signed_by)}`].filter(Boolean).join(" · ")}
      >
        {deal && !deal.owner_id && <ClaimButton deal={deal} />}
      </PageTitle>
      {company.do_not_contact && <Problem message="Do not contact this company." />}
      {isClient && <p className="text-sm">Client health: <HealthPill health={health(company, activities, invoices, today())} /></p>}

      <div className="grid items-start gap-6 lg:grid-cols-3">
        {/* Who to ring and where the deal is. First on a phone, to the side on a desktop. */}
        <div className="space-y-4 lg:order-2">
          <section className="card space-y-3">
            <h2 className="text-sm font-semibold">Contacts</h2>
            {people.map((c) => (
              <div key={c.id} className="text-sm">
                <p><b>{c.name}</b>{c.role && <span className="text-muted"> · {c.role}</span>} {c.decides && <Badge variant="blue">Decides</Badge>} {c.signs && <Badge variant="green">Signs</Badge>}</p>
                {c.also_called && <p className="text-[13px] text-muted">Also called: {c.also_called}</p>}
                {!company.do_not_contact && (
                  <p className="flex flex-wrap gap-x-4 font-medium text-brand-800">
                    {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="py-1">{c.phone}</a>}
                    {c.email && <a href={`mailto:${c.email}`} className="break-all py-1">{c.email}</a>}
                  </p>
                )}
                <details>
                  <summary className="cursor-pointer py-1 text-[13px] text-muted">
                    {c.cares ? <>Cares about: <span className="text-ink">{c.cares}</span></> : "Add what they care about"}
                  </summary>
                  <form key={c.cares} action={saveCares} className="flex gap-2 py-1">
                    <input type="hidden" name="company" value={id} />
                    <input type="hidden" name="contact" value={c.id} />
                    <input name="cares" defaultValue={c.cares} placeholder="Compliance, price, ease of use" aria-label={`What ${c.name} cares about`} className="field min-w-0 flex-1" />
                    <Button variant="secondary">Save</Button>
                  </form>
                </details>
                <details>
                  <summary className="cursor-pointer py-1 text-[13px] text-muted">Roles and other names</summary>
                  <form key={`${c.decides}${c.signs}${c.also_called}`} action={saveRoles} className="space-y-2 py-1">
                    <input type="hidden" name="company" value={id} />
                    <input type="hidden" name="contact" value={c.id} />
                    <label className="flex min-h-9 items-center gap-2"><input type="checkbox" name="decides" defaultChecked={c.decides} className="size-4" /> Makes the decision</label>
                    <label className="flex min-h-9 items-center gap-2"><input type="checkbox" name="signs" defaultChecked={c.signs} className="size-4" /> Signs the agreement</label>
                    <input name="also_called" defaultValue={c.also_called} placeholder="Other spellings, such as Alex, Alexa, Lex" aria-label={`Other names for ${c.name}`} className="field w-full" />
                    <Button variant="secondary">Save</Button>
                  </form>
                </details>
              </div>
            ))}
            {people.length === 0 && <p className="text-sm text-muted">No contacts yet.</p>}
            <details>
              <summary className="cursor-pointer py-1 text-sm font-medium text-brand-800">Add a contact</summary>
              <form action={addContact} className="space-y-2 pt-2">
                <input type="hidden" name="company" value={id} />
                <input name="name" required placeholder="Name" aria-label="Name" className="field w-full" />
                <input name="role" placeholder="Role" aria-label="Role" className="field w-full" />
                <input name="cares" placeholder="What they care about" aria-label="What they care about" className="field w-full" />
                <input name="email" type="email" placeholder="Email" aria-label="Email" className="field w-full" />
                <input name="phone" type="tel" placeholder="Phone" aria-label="Phone" className="field w-full" />
                <Button variant="secondary">Add contact</Button>
              </form>
            </details>
          </section>
          {deal && (
            <section className="card space-y-2">
              <h2 className="text-sm font-semibold">Stage</h2>
              <StageForm key={deal.stage} deal={deal} />
            </section>
          )}
          {!isClient && <DealTimeline company={company} />}
          {Object.keys(company.details).length > 0 && (
            <Fold title="What we know">
              <dl className="space-y-2 text-sm">
                {Object.entries(company.details).map(([name, value]) => (
                  <div key={name}>
                    <dt className="text-[13px] text-muted">{name}</dt>
                    <dd className="break-words">{value}</dd>
                  </div>
                ))}
              </dl>
            </Fold>
          )}
        </div>

        {/* What happened, and what happens next. */}
        <div className="space-y-4 lg:order-1 lg:col-span-2">
          <section className="card space-y-3">
            <h2 className="text-sm font-semibold">What happened?</h2>
            <form action={logActivity} className="space-y-3">
              <input type="hidden" name="company" value={id} />
              <fieldset className="flex flex-wrap gap-2">
                <legend className="sr-only">Type</legend>
                {LOGGABLE.map((k) => (
                  <label key={k} className="flex min-h-9 cursor-pointer items-center rounded-full border border-line px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-light has-[:checked]:font-semibold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand max-sm:min-h-11">
                    <input type="radio" name="kind" value={k} defaultChecked={k === "call"} className="sr-only" />
                    {label(k)}
                  </label>
                ))}
              </fieldset>
              <textarea name="note" required rows={2} placeholder="A line or two is enough" aria-label="Note" className="field w-full" />
              <details>
                <summary className="cursor-pointer text-sm font-medium text-brand-800">Meeting details: who was there, what was decided, recording</summary>
                <div className="space-y-2 pt-2">
                  <input name="who" placeholder="Who was there" aria-label="Who was there" className="field w-full" />
                  <input name="decided" placeholder="What was decided" aria-label="What was decided" className="field w-full" />
                  <input name="link" type="url" placeholder="Link to the recording" aria-label="Link to the recording" className="field w-full" />
                </div>
              </details>
              <Button>Log it</Button>
            </form>
          </section>

          <section className="card space-y-3">
            <h2 className="text-sm font-semibold">Next step</h2>
            <TaskForm company={id} team={team} me={me} />
          </section>
          <TaskList
            // The onboarding steps have their own list further down.
            tasks={tasks.filter((t) => t.company_id === id && !t.done && !(isClient && CHECKLIST.includes(t.title)))} team={team} empty="No next step set. Add one so this does not go cold." />

          <Fold title="Tasks from call notes"><CallNotes company={id} team={team} me={me.id} /></Fold>

          {!company.do_not_contact && (
            <Fold title="Book a meeting">
              <InviteForm token={randomUUID().replaceAll("-", "")} company={id} title={`${company.name}`} guests={emailable[0]?.email ?? ""} known={emailable} />
            </Fold>
          )}

          {emailable.length > 0 && <Fold title="Send an email"><EmailForm company={id} contacts={emailable} /></Fold>}

          {isClient && <Onboarding company={company} tasks={tasks} />}
          {isClient && <Changes company={id} items={changes.filter((c) => c.company_id === id)} />}
          {isClient && <Agreements company={id} items={agreements.filter((a) => a.company_id === id)} />}
          <WaitingOn company={id} items={waiting.filter((w) => w.company_id === id)} />
          {isClient && <SupportLog company={id} items={support.filter((s) => s.company_id === id)} />}
          {isClient && <ClientRecord company={company} />}

          <h2 className="heading">History</h2>
          <ul className="card space-y-3">
            {timeline.map((a) => (
              <li key={a.id} className="border-l-2 border-brand pl-3 text-sm">
                <b>{label(a.kind)}</b> <span className="whitespace-pre-line break-words">
                  {a.note.split(/(https:\/\/meet\.google\.com\/[a-z-]+)/).map((part, i) => (i % 2 ? <a key={i} href={part} target="_blank" rel="noreferrer" className="font-medium text-brand-800">{part}</a> : part))}
                </span>
                {a.link && <p className="text-[13px]"><a href={a.link} target="_blank" rel="noreferrer" className="font-medium text-brand-800">Recording</a></p>}
                <p className="text-[13px] text-faint">{person(a.user_id)} · {day(a.created_at)}</p>
              </li>
            ))}
            {timeline.length === 0 && <li className="text-sm text-muted">Nothing logged yet.</li>}
          </ul>

          <form action={setDoNotContact} className="pt-4">
            <input type="hidden" name="company" value={id} />
            <input type="hidden" name="value" value={String(!company.do_not_contact)} />
            {company.do_not_contact ? (
              <Button variant="secondary">Allow contact again</Button>
            ) : (
              <ConfirmButton question={`Stop all contact with ${company.name}?`}>Mark as do not contact</ConfirmButton>
            )}
          </form>
        </div>
      </div>
    </>
  );
}
