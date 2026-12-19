// Payment reminders and chases for late invoices. Everything that decides or sends lives here.
import { fileMail, isAddress } from "@/lib/mail";
import { mailbox } from "@/lib/mailbox";
import type { Store } from "@/lib/store";
import type { ChaseSettings, Invoice, Member } from "@/lib/types";
import { live } from "@/lib/invoices";
import { day, money } from "@/lib/utils";

// Plain and polite, with no dashes in the copy. Both can be changed on the Invoices page.
export const DEFAULTS: ChaseSettings = {
  id: "main",
  auto: false,
  remind_after: 3,
  chase_after: 10,
  reminder_subject: "Payment reminder: invoice for {month}",
  reminder_body: "Hi {name},\n\nA quick reminder that our invoice for {month} ({amount}) was due on {due} and we have not seen the payment yet. If it is already on its way, please ignore this.\n\nThanks,\n{sender}\nour company",
  chase_subject: "Overdue: invoice for {month}",
  chase_body: "Hi {name},\n\nWe are following up on our invoice for {month} ({amount}), which was due on {due} and is now {days} days overdue. Could you let us know when we can expect payment, or reply if there is a problem we can help with?\n\nThanks,\n{sender}\nour company",
};

export async function settings(store: Store): Promise<ChaseSettings> {
  return (await store.list("chase_settings"))[0] ?? DEFAULTS;
}

const daysBetween = (from: string, to: string) => Math.floor((Date.parse(to) - Date.parse(from)) / 86_400_000);

export type Step = { invoice: Invoice; kind: "reminder" | "chase" };

/** What is due to go out today. At most one email per invoice, and never for one that is paid. */
export function plan(invoices: Invoice[], rules: Pick<ChaseSettings, "remind_after" | "chase_after">, today: string): Step[] {
  const steps: Step[] = [];
  for (const invoice of live(invoices)) {
    if (invoice.paid_on || invoice.due >= today) continue;
    const late = daysBetween(invoice.due, today);
    if (!invoice.reminded_on) {
      if (late >= rules.remind_after) steps.push({ invoice, kind: "reminder" });
    } else if (!invoice.chased_on && late >= rules.chase_after && daysBetween(invoice.reminded_on, today) >= 3) {
      steps.push({ invoice, kind: "chase" });
    }
  }
  return steps;
}

export const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (whole, key: string) => values[key] ?? whole);

/** Sends one email to the client's first contact with an address, from `sender`'s Gmail, and records it. */
export async function send(store: Store, sender: Member, { invoice, kind }: Step, rules: ChaseSettings, today: string) {
  const [companies, contacts] = await Promise.all([store.list("companies"), store.list("contacts")]);
  const company = companies.find((c) => c.id === invoice.company_id);
  if (!company) throw new Error("That client no longer exists");
  if (company.do_not_contact) throw new Error(`Do not contact ${company.name}`);
  if (invoice.paid_on || invoice.removed) throw new Error("That invoice is already paid or removed");
  const contact = contacts.find((c) => c.company_id === company.id && isAddress(c.email));
  if (!contact) throw new Error(`${company.name} has no contact with an email address`);
  const box = await mailbox(sender);
  if (!box) throw new Error(`${sender.name} has not connected Gmail`);

  const values = {
    name: contact.name.split(" ")[0], client: company.name, month: new Date(`${invoice.month}-01T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }),
    amount: money(Number(invoice.amount)), due: day(invoice.due), days: String(daysBetween(invoice.due, today)), sender: sender.name,
  };
  const subject = fill(kind === "reminder" ? rules.reminder_subject : rules.chase_subject, values);
  const body = fill(kind === "reminder" ? rules.reminder_body : rules.chase_body, values);
  const sent = await box.send(contact.email, subject, body);
  await store.update("invoices", invoice.id, kind === "reminder" ? { reminded_on: today } : { chased_on: today });
  await fileMail(store, sender, box.email, [sent]);
  if (kind === "chase") {
    // Email may not be enough, so a phone call goes in the diary.
    const owner = (await store.list("deals")).find((d) => d.company_id === company.id)?.owner_id ?? sender.id;
    const due = new Date(Date.parse(today) + 2 * 86_400_000).toISOString().slice(0, 10);
    await store.insert("tasks", { title: `Phone ${company.name} about the overdue invoice`, company_id: company.id, owner_id: owner, due, done: false });
  }
  return { to: contact.email, company: company.name };
}

/** Who an automatic email comes from: the client's owner if they have Gmail connected, otherwise an owner who has. */
export async function senderFor(store: Store, companyId: string): Promise<Member | null> {
  const [team, deals] = await Promise.all([store.list("team"), store.list("deals")]);
  const ownerId = deals.find((d) => d.company_id === companyId)?.owner_id;
  const order = [...team.filter((m) => m.id === ownerId), ...team.filter((m) => m.role === "owner" && m.id !== ownerId)];
  for (const member of order) if (await mailbox(member)) return member;
  return null;
}

/** The automatic run. One failing client is reported and does not stop the others. */
export async function run(store: Store, today: string) {
  const rules = await settings(store);
  const sent: string[] = [];
  const problems: string[] = [];
  for (const step of plan(await store.list("invoices"), rules, today)) {
    const sender = await senderFor(store, step.invoice.company_id);
    try {
      if (!sender) throw new Error("nobody with Gmail connected can send it");
      const result = await send(store, sender, step, rules, today);
      sent.push(`${step.kind} to ${result.company}`);
    } catch (error) {
      problems.push(`${step.kind} for invoice ${step.invoice.id}: ${(error as Error).message}`);
    }
  }
  return { sent, problems };
}
