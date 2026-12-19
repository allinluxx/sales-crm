// What has been billed and what has arrived. The CRM keeps the record; it does not send invoices.
import type { Company, Invoice } from "@/lib/types";

export const stateOf = (i: Invoice, today: string) => (i.paid_on ? "paid" : i.due < today ? "overdue" : "due");

export const live = (invoices: Invoice[]) => invoices.filter((i) => !i.removed);

export const total = (invoices: Invoice[]) => invoices.reduce((sum, i) => sum + Number(i.amount), 0);

/** Paying clients with no invoice yet for the month ("2026-12"). */
export const unbilled = (clients: Company[], invoices: Invoice[], month: string) => {
  const billed = new Set(live(invoices).filter((i) => i.month === month).map((i) => i.company_id));
  return clients.filter((c) => !billed.has(c.id));
};
