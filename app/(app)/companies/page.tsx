import { buttonClass } from "@/components/ui/button-class";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { Problem } from "@/components/flash";
import { PageTitle } from "@/components/page";
import { meetings } from "@/lib/calendars";
import { nextAndTouch, onboardingSteps } from "@/lib/client-journey";
import { session } from "@/lib/store";
import { Board, type Row, type Todo, type View } from "./board";

export default async function Companies({ searchParams }: { searchParams: Promise<{ q?: string; view?: string }> }) {
  const { store, me } = await session();
  const { q: asked, view } = await searchParams;
  // A link can ask for a view; otherwise it is the one picked last time.
  const wanted = view ?? (await cookies()).get("board_view")?.value;
  const q = asked?.trim().toLowerCase() ?? "";
  const [companies, deals, team, tasks, activities, contacts, diary] = await Promise.all([
    store.list("companies"), store.list("deals"), store.list("team"), store.list("tasks"), store.list("activities"), store.list("contacts"), meetings(me),
  ]);
  const shown = companies.filter((c) => c.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
  // Searching a company's full name goes straight to it.
  const exact = q && shown.find((c) => c.name.toLowerCase() === q);
  if (exact) redirect(`/companies/${exact.id}`);

  const open = tasks.filter((t) => !t.done).sort((a, b) => a.due.localeCompare(b.due));
  const { next, touched } = nextAndTouch(tasks, activities);
  const dealOf = new Map(deals.map((d) => [d.company_id, d]));
  const rows: Row[] = shown.map((c) => {
    const deal = dealOf.get(c.id);
    const task = next.get(c.id);
    const steps = deal?.stage === "onboarding" ? onboardingSteps(tasks, c.id) : [];
    return {
      id: c.id, company: c.name, region: c.region, dealId: deal?.id ?? null, stage: deal?.stage ?? null, ownerId: deal?.owner_id ?? null,
      value: Number(deal?.monthly_value ?? 0), onboarding: steps.length ? `Onboarding ${steps.filter((t) => t.done).length} of ${steps.length}` : "", next: task ? { title: task.title, due: task.due } : null,
      lastTouch: touched.get(c.id) ?? null, doNotContact: c.do_not_contact,
    };
  });
  const ids = new Set(shown.map((c) => c.id));
  const todos: Todo[] = open
    .filter((t) => !q || (t.company_id && ids.has(t.company_id)))
    .map((t) => ({ id: t.id, companyId: t.company_id, title: t.title, due: t.due, who: team.find((m) => m.id === t.owner_id)?.name ?? "" }));

  // A meeting with a known contact opens that company.
  const companyOf = new Map(contacts.filter((c) => c.email).map((c) => [c.email.toLowerCase(), c.company_id]));
  const booked = diary.meetings.map((m) => ({ ...m, companyId: m.emails.map((e) => companyOf.get(e)).find(Boolean) ?? null }));

  const blocked = new Set(companies.filter((c) => c.do_not_contact).map((c) => c.id));
  const known = contacts.filter((c) => c.email && !blocked.has(c.company_id)).map((c) => ({ email: c.email, name: c.name }));

  return (
    <>
      <PageTitle title="Board" sub="Every company by stage. Drag a card to move it, or click a name to open it.">
        <Link href="/leads" className={buttonClass()}>Add a company</Link>
      </PageTitle>
      {q && <p className="text-sm text-muted">Showing names containing “{q}”. <Link href="/companies" className="font-medium text-brand-800">Show all</Link></p>}
      {diary.problems.map((p) => <Problem key={p} message={p} />)}
      <Board meetings={booked} known={known} token={randomUUID().replaceAll("-", "")} rows={rows} todos={todos} team={team} me={me.id} start={wanted === "table" || wanted === "calendar" ? wanted : "cards"} />
    </>
  );
}
