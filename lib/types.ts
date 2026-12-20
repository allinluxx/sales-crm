export const STAGES = ["lead", "contacted", "replied", "demo_booked", "proposal_sent", "signed", "onboarding", "live", "lost"] as const;
export const SOURCES = ["manual", "ad", "booking_link", "referral", "generator"] as const;
export const KINDS = ["call", "email", "reply", "demo", "meeting", "check_in", "complaint", "praise", "note", "decision"] as const;
export const PLANS = ["compliance", "agency", "master_vendor"] as const;
export const DATA_STATUSES = ["not_started", "export_requested", "received", "imported", "checked"] as const;
export const WON: readonly Stage[] = ["signed", "onboarding", "live"];

export type Stage = (typeof STAGES)[number];
export const label = (v: string) => (v[0].toUpperCase() + v.slice(1)).replaceAll("_", " ");

export type Member = { id: string; name: string; role: "owner" | "member" };
export type Company = {
  id: string; name: string; region: string; plan: (typeof PLANS)[number] | null;
  monthly_fee: number; client_since: string | null; do_not_contact: boolean; created_at: string;
  company_number: string | null; website: string; details: Record<string, string>;
  go_live: string | null; data_status: (typeof DATA_STATUSES)[number]; scope: string; blockers: string;
  current_system: string; contract_end: string | null;
  /** A link to the password manager entry, never a password. */
  logins_link: string;
};
export const NEW_COMPANY = {
  region: "", website: "", details: {}, plan: null, monthly_fee: 0, client_since: null, go_live: null,
  data_status: "not_started", scope: "", blockers: "", do_not_contact: false, company_number: null,
  current_system: "", contract_end: null, logins_link: "",
} satisfies Partial<Company>;
export type Contact = { id: string; company_id: string; name: string; role: string; email: string; phone: string; cares: string; decides: boolean; signs: boolean; also_called: string; created_at: string };
export type Deal = {
  id: string; company_id: string; stage: Stage; source: (typeof SOURCES)[number]; owner_id: string | null;
  monthly_value: number; lost_reason: string; signed_by: string | null; signed_at: string | null; created_at: string;
};
export type Activity = { id: string; company_id: string; user_id: string; kind: (typeof KINDS)[number]; note: string; link: string; external_id: string | null; created_at: string };
export type Task = { id: string; company_id: string | null; owner_id: string; title: string; due: string; done: boolean; urgency: "urgent" | "high" | "normal" | "low"; created_at: string };

export const SEGMENTS = { agency: "Supply agencies", msp: "Master vendors", trust: "Academy trusts" } as const;
export type LeadRun = {
  id: string; requested_by: string; wanted: number; max_checked: number; segment: keyof typeof SEGMENTS;
  status: "queued" | "running" | "done" | "stopped" | "failed"; stage: string; checked: number; found: number;
  message: string; stop_requested: boolean; created_at: string;
};
export const isOpen = (run: LeadRun) => run.status === "queued" || run.status === "running";

export type EmailAccount = { id: string; email: string; secret: string; created_at: string };

/** One row per person. An empty string means that one is not connected. */
export type CalendarAccount = { id: string; google_email: string; google_secret: string; cal_secret: string; created_at: string };

export const METRICS = { mrr: "MRR", arr: "ARR", clients: "Paying clients" } as const;
/** Removed targets are hidden, not deleted: nothing is deleted from the app. */
export type Target = { id: string; metric: keyof typeof METRICS; amount: number; due: string; removed: boolean; created_at: string };

/** `month` is "2026-12". One invoice per client per month. */
export type Invoice = { id: string; company_id: string; month: string; amount: number; due: string; paid_on: string | null; reminded_on: string | null; chased_on: string | null; removed: boolean; created_at: string };

/** One row, id "main". `auto` switches on the daily run. Days are counted from the due date. */
export type ChaseSettings = { id: string; auto: boolean; remind_after: number; chase_after: number; reminder_subject: string; reminder_body: string; chase_subject: string; chase_body: string };

export const CHANGE_STATUSES = ["raised", "agreed", "building", "shipped", "parked", "declined"] as const;
/** Something a client asked for after signing. `extra` is true when it is not in the agreement. */
export type ChangeRequest = { id: string; company_id: string; title: string; raised_by: string; from_meeting: string; status: (typeof CHANGE_STATUSES)[number]; extra: boolean; link: string; created_at: string };

export const AGREEMENT_STATUSES = ["drafted", "sent", "signed"] as const;
export type Agreement = {
  id: string; company_id: string; version: string; status: (typeof AGREEMENT_STATUSES)[number]; licence_fee: number; covers: string;
  extra_company_price: number; build_fee: number; monthly_fee: number; signatory: string; renewal: string | null; created_at: string;
};

/** `side` is who we are waiting on. A "them" item with a chase date also puts a task in the diary. */
export type Waiting = { id: string; company_id: string; side: "them" | "us"; what: string; chase_on: string | null; task_id: string | null; done: boolean; created_at: string };

export type Support = { id: string; company_id: string; title: string; kind: "bug" | "request"; sentry_link: string; scope: "fix" | "new_scope"; done: boolean; created_at: string };

/** One line per standing decision, so it is not asked again. */
export type Decision = { id: string; decided_on: string; text: string; user_id: string; created_at: string };

/** What it costs us. Only the owner can see these. No company means it is overhead. */
export type Cost = { id: string; what: string; amount: number; spent_on: string; monthly: boolean; kind: "build" | "running"; company_id: string | null; removed: boolean; created_at: string };

export type Tables = {
  team: Member; companies: Company; contacts: Contact; deals: Deal; activities: Activity; tasks: Task; lead_runs: LeadRun; email_accounts: EmailAccount; calendar_accounts: CalendarAccount; targets: Target; invoices: Invoice; chase_settings: ChaseSettings; change_requests: ChangeRequest; agreements: Agreement; waiting: Waiting; support_items: Support; decisions: Decision; costs: Cost;
};
