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
};
export const NEW_COMPANY = {
  region: "", website: "", details: {}, plan: null, monthly_fee: 0, client_since: null, go_live: null,
  data_status: "not_started", scope: "", blockers: "", do_not_contact: false, company_number: null,
  current_system: "", contract_end: null,
} satisfies Partial<Company>;
export type Contact = { id: string; company_id: string; name: string; role: string; email: string; phone: string; cares: string; created_at: string };
export type Deal = {
  id: string; company_id: string; stage: Stage; source: (typeof SOURCES)[number]; owner_id: string | null;
  monthly_value: number; lost_reason: string; signed_by: string | null; signed_at: string | null; created_at: string;
};
export type Activity = { id: string; company_id: string; user_id: string; kind: (typeof KINDS)[number]; note: string; external_id: string | null; created_at: string };
export type Task = { id: string; company_id: string | null; owner_id: string; title: string; due: string; done: boolean; created_at: string };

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

export type Tables = {
  team: Member; companies: Company; contacts: Contact; deals: Deal; activities: Activity; tasks: Task; lead_runs: LeadRun; email_accounts: EmailAccount; calendar_accounts: CalendarAccount; targets: Target; invoices: Invoice; chase_settings: ChaseSettings;
};
