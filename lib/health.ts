// How worried to be about each client, worked out from their record so nobody has to keep it up to date.
import { live, stateOf } from "@/lib/invoices";
import type { Activity, Company, Invoice } from "@/lib/types";

export type Health = { level: "green" | "amber" | "red"; reasons: string[] };

const SPOKE = ["check_in", "call", "meeting", "demo"];

export function health(company: Company, activities: Activity[], invoices: Invoice[], today: string): Health {
  const mine = activities.filter((a) => a.company_id === company.id);
  const latest = (kinds: string[]) => mine.filter((a) => kinds.includes(a.kind)).map((a) => a.created_at).sort().at(-1);
  const daysAgo = (iso: string) => Math.floor((Date.parse(today) - Date.parse(iso.slice(0, 10))) / 86_400_000);

  const red: string[] = [];
  const amber: string[] = [];
  if (live(invoices).some((i) => i.company_id === company.id && stateOf(i, today) === "overdue")) red.push("Payment overdue");
  const complaint = latest(["complaint"]);
  if (complaint && daysAgo(complaint) <= 30) {
    const followed = latest(SPOKE);
    if (followed && followed > complaint) amber.push("Complained this month, followed up");
    else red.push("Complaint not followed up");
  }
  const spoke = latest(SPOKE) ?? company.client_since;
  if (spoke && daysAgo(spoke) > 30) amber.push(`Not spoken to for ${daysAgo(spoke)} days`);
  if (company.blockers) amber.push("Has a blocker");

  return { level: red.length ? "red" : amber.length ? "amber" : "green", reasons: [...red, ...amber] };
}
