import { byUrgency, onToday } from "@/lib/tasks";
// What the bell shows one person. Worked out from what is already in the CRM, so nothing extra is stored.
import { live, stateOf } from "@/lib/invoices";
import type { Meeting } from "@/lib/calendars";
import type { Activity, Company, Deal, Invoice, Task } from "@/lib/types";
import { day, money } from "@/lib/utils";

export type Note = { id: string; title: string; detail: string; href: string };

type Sources = { me: string; today: string; tomorrow: string; tasks: Task[]; deals: Deal[]; companies: Company[]; activities: Activity[]; invoices: Invoice[]; meetings: Meeting[] };

export function notifications({ me, today, tomorrow, tasks, deals, companies, activities, invoices, meetings }: Sources): Note[] {
  const name = (id: string | null) => companies.find((c) => c.id === id)?.name ?? "";
  const owner = (companyId: string) => deals.find((d) => d.company_id === companyId)?.owner_id;
  const page = (companyId: string | null) => (companyId ? `/companies/${companyId}` : "/");
  const weekAgo = new Date(Date.parse(today) - 7 * 86_400_000).toISOString();

  const soon = meetings
    .filter((m) => m.date === today || m.date === tomorrow)
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    .map((m) => ({ id: `m:${m.id}:${m.date}`, title: m.title, detail: `Meeting ${m.date === today ? "today" : "tomorrow"}${m.time && ` at ${m.time}`}`, href: "/companies?view=calendar" }));
  // Replies on other people's companies are theirs to deal with.
  const replies = activities
    .filter((a) => a.kind === "reply" && a.created_at >= weekAgo && [me, null, undefined].includes(owner(a.company_id)))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((a) => ({ id: `r:${a.id}`, title: `${name(a.company_id)} replied`, detail: day(a.created_at), href: page(a.company_id) }));
  const due = tasks
    .filter((t) => t.owner_id === me && onToday(t, today))
    .sort(byUrgency)
    .map((t) => ({ id: `t:${t.id}:${t.due}`, title: t.title, detail: [t.urgency === "urgent" ? "Urgent" : "", t.due < today ? `Overdue since ${day(t.due)}` : t.due === today ? "Due today" : `Due ${day(t.due)}`, name(t.company_id)].filter(Boolean).join(" · "), href: page(t.company_id) }));
  const leads = deals
    .filter((d) => !d.owner_id && d.stage !== "lost")
    .map((d) => ({ id: `l:${d.id}`, title: name(d.company_id), detail: "New lead with no owner", href: page(d.company_id) }));

  const late = live(invoices)
    .filter((i) => stateOf(i, today) === "overdue")
    .map((i) => ({ id: `i:${i.id}`, title: `${name(i.company_id)} payment is late`, detail: `${money(Number(i.amount))} was due ${day(i.due)}`, href: "/invoices" }));

  return [...soon, ...late, ...replies, ...due, ...leads].slice(0, 30);
}
