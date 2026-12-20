// Made-up data so the app can be clicked through before a database exists. Held in memory, lost on restart.
import type { Store } from "@/lib/store";
import { NEW_COMPANY, type Tables, type Stage } from "@/lib/types";

type Db = { [K in keyof Tables]: Tables[K][] };

function seed(): Db {
  const now = new Date().toISOString();
  const db: Db = {
    team: [{ id: "u1", name: "Alex", role: "owner" }, { id: "u2", name: "Sam", role: "member" }],
    companies: [], contacts: [], deals: [], activities: [], tasks: [], lead_runs: [], email_accounts: [], calendar_accounts: [], targets: [], invoices: [], chase_settings: [], change_requests: [], agreements: [], waiting: [], support_items: [], decisions: [], costs: [],
  };
  const rows: [string, string, Stage, string | null, number][] = [
    ["Northfield Supply", "North East", "onboarding", "u1", 500],
    ["Brightpath Education", "Yorkshire", "proposal_sent", "u2", 400],
    ["Coastal Teachers", "North West", "demo_booked", "u2", 300],
    ["Meridian Staffing", "Midlands", "replied", "u2", 350],
    ["Kestrel Supply", "London", "contacted", "u1", 250],
    ["Summit Teach", "Yorkshire", "lead", null, 250],
    ["Aspen Cover", "North East", "lead", null, 0],
  ];
  rows.forEach(([name, region, stage, owner, value], i) => {
    const id = `c${i}`;
    const won = stage === "onboarding";
    db.companies.push({ ...NEW_COMPANY, id, name, region, plan: won ? "agency" : null, monthly_fee: won ? value : 0, client_since: won ? now.slice(0, 10) : null, data_status: won ? "export_requested" : "not_started", scope: won ? "Move from their old system (made up)" : "", current_system: i === 2 ? "Old system (made up)" : "", contract_end: i === 2 ? new Date(Date.now() + 120 * 86_400_000).toISOString().slice(0, 10) : null, created_at: now });
    db.contacts.push({ id: `p${i}`, company_id: id, name: "Sample Contact", role: "Director", email: "sample@example.com", phone: "", cares: i === 2 ? "Compliance and ease of use" : "", decides: i % 2 === 0, signs: i === 0, also_called: "", created_at: now });
    db.deals.push({ id: `d${i}`, company_id: id, stage, source: i === 6 ? "ad" : "manual", owner_id: owner, monthly_value: value, lost_reason: "", signed_by: won ? owner : null, signed_at: won ? now.slice(0, 10) : null, created_at: now });
  });
  const from = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();
  db.tasks.push({ id: "t2", company_id: "c1", owner_id: "u2", title: "Send the price breakdown", due: from(3).slice(0, 10), done: false, urgency: "high", created_at: now });
  db.tasks.push({ id: "t3", company_id: "c2", owner_id: "u2", title: "Run the demo", due: from(2).slice(0, 10), done: false, urgency: "normal", created_at: now });
  db.tasks.push({ id: "t4", company_id: null, owner_id: "u1", title: "Tidy the lead list", due: from(5).slice(0, 10), done: false, urgency: "low", created_at: now });
  db.tasks.push({ id: "t5", company_id: "c3", owner_id: "u1", title: "Send the contract before they sign elsewhere", due: from(4).slice(0, 10), done: false, urgency: "urgent", created_at: now });
  db.activities.push({ id: "a1", company_id: "c1", user_id: "u2", kind: "call", note: "Asked for a price breakdown (made up)", link: "", external_id: null, created_at: from(-12) });
  db.tasks.push({ id: "t1", company_id: "c0", owner_id: "u1", title: "Chase Northfield for their data export", due: now.slice(0, 10), done: false, urgency: "urgent", created_at: now });
  db.invoices.push({ id: "i1", company_id: "c0", month: from(-35).slice(0, 7), amount: 500, due: from(-6).slice(0, 10), paid_on: null, reminded_on: null, chased_on: null, removed: false, created_at: now });
  db.change_requests.push({ id: "r1", company_id: "c0", title: "Booking restrictions per agency (made up)", raised_by: "Jordan", from_meeting: "Demo, 10 Dec", status: "building", extra: false, link: "", created_at: now });
  db.change_requests.push({ id: "r2", company_id: "c0", title: "Move registration forms into onboarding (made up)", raised_by: "Priya", from_meeting: "Demo, 10 Dec", status: "raised", extra: true, link: "", created_at: now });
  db.agreements.push({ id: "g1", company_id: "c0", version: "1", status: "signed", licence_fee: 1200, covers: "Northfield Supply", extra_company_price: 300, build_fee: 2500, monthly_fee: 500, signatory: "Sample Contact", renewal: from(300).slice(0, 10), created_at: now });
  db.waiting.push({ id: "w1", company_id: "c0", side: "them", what: "Booking restrictions list (made up)", chase_on: from(2).slice(0, 10), task_id: null, done: false, created_at: now });
  db.waiting.push({ id: "w2", company_id: "c0", side: "us", what: "Send the training dates", chase_on: null, task_id: null, done: false, created_at: now });
  db.support_items.push({ id: "s1", company_id: "c0", title: "Registration page times out (made up)", kind: "bug", sentry_link: "", scope: "fix", done: false, created_at: now });
  db.decisions.push({ id: "x1", decided_on: from(-20).slice(0, 10), text: "One licence per company", user_id: "u1", created_at: now });
  db.decisions.push({ id: "x2", decided_on: from(-9).slice(0, 10), text: "Only show a price change if it is cheaper than quoted", user_id: "u1", created_at: now });
  db.costs.push({ id: "k1", what: "Hosting (made up)", amount: 40, spent_on: from(-10).slice(0, 10), monthly: true, kind: "running", company_id: null, removed: false, created_at: now });
  db.costs.push({ id: "k2", what: "SMS sending (made up)", amount: 25, spent_on: from(-10).slice(0, 10), monthly: true, kind: "running", company_id: "c0", removed: false, created_at: now });
  db.costs.push({ id: "k3", what: "Northfield build (made up)", amount: 600, spent_on: from(-30).slice(0, 10), monthly: false, kind: "build", company_id: "c0", removed: false, created_at: now });
  return db;
}

const memory = globalThis as unknown as { demoDb?: Db };

export function demoStore(): Store {
  const db = (memory.demoDb ??= seed());
  const rows = <K extends keyof Tables>(table: K) => db[table] as Tables[K][];
  return {
    async list(table) {
      return rows(table).map((r) => ({ ...r }));
    },
    async insert(table, values) {
      const row = { id: crypto.randomUUID(), external_id: null, created_at: new Date().toISOString(), ...values } as Tables[typeof table];
      rows(table).push(row);
      return row;
    },
    async update(table, id, patch) {
      const row = rows(table).find((r) => r.id === id);
      if (!row) throw new Error("That record no longer exists");
      Object.assign(row, patch);
    },
  };
}
