// What sending and receiving an email does inside the CRM.
import type { Mail } from "@/lib/gmail";
import type { Store } from "@/lib/store";
import type { Member, Stage } from "@/lib/types";

const addressesIn = (header: string) => (header.match(/[^\s<>,;"']+@[^\s<>,;"']+/g) ?? []).map((a) => a.toLowerCase());
// Only ordinary addresses go into a Gmail search, so a stored value cannot widen it.
export const isAddress = (a: string) => /^[\w.+'-]+@[\w-]+(\.[\w-]+)+$/.test(a);

async function advance(store: Store, companyId: string, from: Stage[], to: Stage, owner?: string) {
  const deal = (await store.list("deals")).find((d) => d.company_id === companyId);
  if (deal && from.includes(deal.stage)) await store.update("deals", deal.id, { stage: to, owner_id: deal.owner_id ?? owner ?? null });
}

/** Lists emails on the company they belong to, once each. Returns how many were new. */
export async function fileMail(store: Store, me: Member, mailbox: string, mails: Mail[]) {
  const [contacts, activities] = await Promise.all([store.list("contacts"), store.list("activities")]);
  const seen = new Set(activities.map((a) => a.external_id).filter(Boolean));
  let added = 0;
  for (const mail of [...mails].sort((a, b) => Date.parse(a.date) - Date.parse(b.date))) {
    if (seen.has(mail.id)) continue;
    const sent = addressesIn(mail.from).includes(mailbox.toLowerCase());
    const others = addressesIn(sent ? mail.to : mail.from);
    const contact = contacts.find((c) => others.includes(c.email.toLowerCase()));
    if (!contact) continue;
    const when = new Date(mail.date);
    await store.insert("activities", {
      company_id: contact.company_id, user_id: me.id, kind: sent ? "email" : "reply", external_id: mail.id,
      note: `${mail.subject || "(no subject)"}\n${mail.snippet}`,
      created_at: (Number.isNaN(when.getTime()) ? new Date() : when).toISOString(),
    });
    if (sent) await advance(store, contact.company_id, ["lead"], "contacted", me.id);
    else await advance(store, contact.company_id, ["lead", "contacted"], "replied");
    seen.add(mail.id);
    added += 1;
  }
  return added;
}
