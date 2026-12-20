// Recurring revenue, worked out from client records: the monthly fee and the date each client started.
import { WON, type Company, type Deal, type Target } from "@/lib/types";
import { day, money } from "@/lib/utils";

/** A client whose deal has since been marked lost has left, and is not counted. */
export function payingClients(companies: Company[], deals: Deal[]) {
  const left = new Set(deals.filter((d) => d.stage === "lost").map((d) => d.company_id));
  const back = new Set(deals.filter((d) => WON.includes(d.stage)).map((d) => d.company_id));
  return companies.filter((c) => c.client_since && Number(c.monthly_fee) > 0 && (back.has(c.id) || !left.has(c.id)));
}

export function revenue(companies: Company[], deals: Deal[]) {
  const clients = payingClients(companies, deals);
  const mrr = clients.reduce((sum, c) => sum + Number(c.monthly_fee), 0);
  return { clients, mrr, arr: mrr * 12, average: clients.length ? mrr / clients.length : 0 };
}

/** MRR at the end of each of the last `months` months, from today's clients and fees. */
export function history(clients: Company[], today: string, months = 12) {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: months }, (_, i) => {
    const at = new Date(Date.UTC(year, month - months + i + 1, 0)).toISOString().slice(0, 10);
    return { month: at.slice(0, 7), mrr: clients.filter((c) => c.client_since! <= at).reduce((sum, c) => sum + Number(c.monthly_fee), 0) };
  });
}

export function progress(target: Target, now: ReturnType<typeof revenue>, today: string) {
  const current = { mrr: now.mrr, arr: now.arr, clients: now.clients.length }[target.metric];
  const left = Math.max(0, Number(target.amount) - current);
  const months = Math.max(1, Math.ceil((Date.parse(target.due) - Date.parse(today)) / (30.44 * 86_400_000)));
  // How many more clients paying the average fee would close the gap.
  const perClient = { mrr: now.average, arr: now.average * 12, clients: 1 }[target.metric];
  return {
    current,
    left,
    percent: Math.min(100, Math.floor((current / Number(target.amount)) * 100)),
    perMonth: Math.ceil(left / months),
    months,
    clientsNeeded: perClient ? Math.ceil(left / perClient) : null,
    late: left > 0 && target.due < today,
  };
}

/** What the monthly figure is set against: the nearest MRR target not yet met, else last month, else a nudge. */
export function monthlyNote(now: ReturnType<typeof revenue>, targets: Target[], today: string) {
  const goal = targets.filter((t) => !t.removed && t.metric === "mrr" && Number(t.amount) > now.mrr).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (goal) return `${money(now.mrr)} of ${money(Number(goal.amount))} target by ${day(goal.due)}`;
  const last = history(now.clients, today, 2)[0].mrr;
  if (last > 0) return now.mrr === last ? `Same as last month, ${money(last)}` : `${now.mrr > last ? "Up" : "Down"} ${money(Math.abs(now.mrr - last))} on last month`;
  return "No target set yet";
}
